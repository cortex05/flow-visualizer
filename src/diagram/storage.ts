import type { Edge } from '@xyflow/react'
import type { DiagramNode } from './config'

// Flows are saved as JSON files in <project>/saved_diagrams through the dev
// server's /api/diagrams endpoints (server/diagramsApi.ts). Needs `npm run dev`
// (or `npm run preview`) to be running.

export type SavedNode = Pick<DiagramNode, 'id' | 'type' | 'position'> & { data: { text: string; createdAt?: number } }
export type SavedEdge = Pick<Edge, 'id' | 'source' | 'sourceHandle' | 'target' | 'targetHandle'>
export type SavedPlan = { nodes: SavedNode[]; edges: SavedEdge[] }
/** File format: flow_name is exactly what the user typed. */
export type SavedFlow = SavedPlan & { flow_name: string }

// Keep only what describes the diagram, not UI state like selection/editing.
const toPlan = (nodes: DiagramNode[], edges: Edge[]): SavedPlan => ({
  nodes: nodes.map(({ id, type, position, data }) => ({
    id,
    type,
    position,
    data: { text: data.text, createdAt: data.createdAt },
  })),
  edges: edges.map(({ id, source, sourceHandle, target, targetHandle }) => ({
    id,
    source,
    sourceHandle: sourceHandle ?? null,
    target,
    targetHandle: targetHandle ?? null,
  })),
})

/**
 * A string that changes whenever the diagram's content changes (text, position,
 * nodes or arrows added/removed). Used to detect unsaved changes.
 */
export const snapshot = (nodes: DiagramNode[], edges: Edge[]) => JSON.stringify(toPlan(nodes, edges))

const API = '/api/diagrams'

async function request(url: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, init)
  if (!res.ok && res.status !== 409) throw new Error(`${init?.method ?? 'GET'} ${url} failed: ${res.status}`)
  return res
}

/** File names (without .json) in saved_diagrams, sorted. */
export async function listFlows(): Promise<string[]> {
  return (await request(API)).json()
}

/** Reads one saved flow, or null if it isn't a valid flow file. */
export async function readFlow(file: string): Promise<SavedFlow | null> {
  const flow = await (await request(`${API}/${encodeURIComponent(file)}`)).json()
  if (!flow || !Array.isArray(flow.nodes) || !Array.isArray(flow.edges)) return null
  return { ...flow, flow_name: typeof flow.flow_name === 'string' ? flow.flow_name : file }
}

/**
 * Writes saved_diagrams/<file>.json. Returns false if the file already exists
 * and `overwrite` is false (name taken).
 */
export async function writeFlow(
  file: string,
  flowName: string,
  nodes: DiagramNode[],
  edges: Edge[],
  overwrite: boolean,
): Promise<boolean> {
  const body: SavedFlow = { flow_name: flowName, ...toPlan(nodes, edges) }
  const res = await request(`${API}/${encodeURIComponent(file)}?overwrite=${overwrite ? 1 : 0}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return res.status !== 409
}
