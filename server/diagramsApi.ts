import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Connect, Plugin } from 'vite'

// Dev/preview-server endpoints that read and write flows as JSON files in
// <project>/saved_diagrams. The browser can't touch the file system itself.
//
//   GET /api/diagrams                     → ["name", ...] (file names without .json)
//   GET /api/diagrams/:name               → the file's JSON
//   PUT /api/diagrams/:name?overwrite=0|1 → write; 409 if it exists and overwrite=0

const NAME = /^[A-Za-z_-]+$/ // also blocks path tricks like "../"

export function diagramsApi(dir = path.resolve('saved_diagrams')): Plugin {
  // Every /api/diagrams request is answered here, so there's no next().
  const handler: Connect.SimpleHandleFunction = (req, res) => {
    handle(dir, req, res).catch((err: unknown) => {
      console.error('[diagrams api]', err)
      if (!res.headersSent) send(res, 500, { error: 'Server error' })
    })
  }

  return {
    name: 'diagrams-api',
    configureServer(server) {
      server.middlewares.use('/api/diagrams', handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/diagrams', handler)
    },
  }
}

async function handle(dir: string, req: IncomingMessage, res: ServerResponse) {
  // Mounted at /api/diagrams, so req.url is "/" or "/<name>?query".
  const url = new URL(req.url ?? '/', 'http://localhost')
  const name = decodeURIComponent(url.pathname.slice(1))

  if (!name) {
    if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' })
    await mkdir(dir, { recursive: true })
    const names = (await readdir(dir))
      .filter((f) => f.toLowerCase().endsWith('.json'))
      .map((f) => f.slice(0, -'.json'.length))
      .filter((n) => NAME.test(n))
      .sort((a, b) => a.localeCompare(b))
    return send(res, 200, names)
  }

  if (!NAME.test(name)) return send(res, 400, { error: 'Invalid name' })
  const file = path.join(dir, `${name}.json`)

  if (req.method === 'GET') {
    try {
      return send(res, 200, JSON.parse(await readFile(file, 'utf8')))
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return send(res, 404, { error: 'Not found' })
      throw err
    }
  }

  if (req.method === 'PUT') {
    const body = JSON.parse(await readBody(req))
    if (typeof body?.flow_name !== 'string' || !Array.isArray(body.nodes) || !Array.isArray(body.edges)) {
      return send(res, 400, { error: 'Expected { flow_name, nodes, edges }' })
    }
    const overwrite = url.searchParams.get('overwrite') === '1'
    await mkdir(dir, { recursive: true })
    try {
      // "wx" fails if the file exists, so the "name taken" check can't race.
      await writeFile(file, JSON.stringify(body, null, 2) + '\n', { flag: overwrite ? 'w' : 'wx' })
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'EEXIST') return send(res, 409, { error: 'Name taken' })
      throw err
    }
    return send(res, 200, { ok: true })
  }

  return send(res, 405, { error: 'Method not allowed' })
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = ''
    req.setEncoding('utf8')
    req.on('data', (chunk: string) => (data += chunk))
    req.on('end', () => resolve(data))
    req.on('error', reject)
  })
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}
