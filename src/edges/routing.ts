// Orthogonal (grid-style) edge routing that steers around nodes.
//
// The search runs on a *sparse* grid: instead of every pixel, only the x/y lines
// that matter are used (each obstacle's inflated edges, plus the start and end
// lines and the midpoint between them). Paths therefore hug nodes at exactly
// `gap` distance. A* over that grid minimises length plus a penalty per bend,
// so routes stay tidy instead of zig-zagging.

export type Side = 'top' | 'right' | 'bottom' | 'left'
export type Point = { x: number; y: number }
export type Rect = { x: number; y: number; width: number; height: number }

const GAP = 20 // clearance kept around every node
const BEND_PENALTY = 60 // in px of path length: one bend "costs" this much

const DIRS: Point[] = [
  { x: 0, y: -1 }, // 0 up
  { x: 1, y: 0 }, // 1 right
  { x: 0, y: 1 }, // 2 down
  { x: -1, y: 0 }, // 3 left
]
const SIDE_DIR: Record<Side, number> = { top: 0, right: 1, bottom: 2, left: 3 }
const opposite = (d: number) => (d + 2) % 4

type Box = { l: number; t: number; r: number; b: number }
const inflate = (r: Rect): Box => ({ l: r.x - GAP, t: r.y - GAP, r: r.x + r.width + GAP, b: r.y + r.height + GAP })
// Strictly inside: running along an inflated edge is allowed.
const inside = (p: Point, b: Box) => p.x > b.l && p.x < b.r && p.y > b.t && p.y < b.b

const uniqSorted = (values: number[]) => [...new Set(values.map((v) => Math.round(v * 100) / 100))].sort((a, b) => a - b)

/**
 * Route from `start` (leaving through `startSide`) to `end` (entering through
 * `endSide`), avoiding `obstacles`. Returns the corner points, first = start,
 * last = end. Falls back to a simple right-angle path if no route exists.
 */
export function routeOrthogonal(start: Point, startSide: Side, end: Point, endSide: Side, obstacles: Rect[]): Point[] {
  const startDir = SIDE_DIR[startSide]
  const arriveDir = opposite(SIDE_DIR[endSide]) // direction of travel when entering the target
  // Step straight out of each handle first, so the path never begins inside its own node.
  const s = { x: start.x + DIRS[startDir].x * GAP, y: start.y + DIRS[startDir].y * GAP }
  const e = { x: end.x + DIRS[SIDE_DIR[endSide]].x * GAP, y: end.y + DIRS[SIDE_DIR[endSide]].y * GAP }

  // Obstacles that swallow the step-out points (nodes packed very tightly) are
  // ignored; otherwise there'd be no way out at all.
  const boxes = obstacles.map(inflate).filter((b) => !inside(s, b) && !inside(e, b))

  const xs = uniqSorted([s.x, e.x, (s.x + e.x) / 2, ...boxes.flatMap((b) => [b.l, b.r])])
  const ys = uniqSorted([s.y, e.y, (s.y + e.y) / 2, ...boxes.flatMap((b) => [b.t, b.b])])
  const xi = new Map(xs.map((v, i) => [v, i]))
  const yi = new Map(ys.map((v, i) => [v, i]))
  const round = (v: number) => Math.round(v * 100) / 100

  const blocked = (p: Point) => boxes.some((b) => inside(p, b))
  // Grid lines include every obstacle edge, so a segment between neighbouring
  // grid points crosses an obstacle exactly when its midpoint is inside one.
  const segmentBlocked = (a: Point, b: Point) => blocked({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

  const W = xs.length
  const H = ys.length
  const startI = xi.get(round(s.x))!
  const startJ = yi.get(round(s.y))!
  const goalI = xi.get(round(e.x))!
  const goalJ = yi.get(round(e.y))!

  // State = grid point + direction of travel (needed to count bends).
  const key = (i: number, j: number, d: number) => (j * W + i) * 4 + d
  const best = new Map<number, number>()
  const cameFrom = new Map<number, number>()
  const heap = new MinHeap()
  const h = (i: number, j: number) => Math.abs(xs[i] - e.x) + Math.abs(ys[j] - e.y)

  const startKey = key(startI, startJ, startDir)
  best.set(startKey, 0)
  heap.push(startKey, h(startI, startJ))

  let goalKey = -1
  let goalCost = Infinity

  while (heap.size > 0) {
    const [k, f] = heap.pop()
    if (f >= goalCost) break
    const d = k % 4
    const cell = (k - d) / 4
    const i = cell % W
    const j = (cell - i) / W
    const g = best.get(k)!

    if (i === goalI && j === goalJ) {
      const total = g + (d === arriveDir ? 0 : BEND_PENALTY)
      if (total < goalCost) {
        goalCost = total
        goalKey = k
      }
      continue
    }

    for (let nd = 0; nd < 4; nd++) {
      if (nd === opposite(d)) continue // no U-turns on the spot
      const ni = i + DIRS[nd].x
      const nj = j + DIRS[nd].y
      if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue
      const from = { x: xs[i], y: ys[j] }
      const to = { x: xs[ni], y: ys[nj] }
      if (blocked(to) || segmentBlocked(from, to)) continue
      const ng = g + Math.abs(to.x - from.x) + Math.abs(to.y - from.y) + (nd === d ? 0 : BEND_PENALTY)
      const nk = key(ni, nj, nd)
      if (ng < (best.get(nk) ?? Infinity)) {
        best.set(nk, ng)
        cameFrom.set(nk, k)
        heap.push(nk, ng + h(ni, nj))
      }
    }
  }

  if (goalKey === -1) return simplify([start, s, { x: s.x, y: e.y }, e, end])

  const points: Point[] = []
  for (let k: number | undefined = goalKey; k !== undefined; k = cameFrom.get(k)) {
    const cell = (k - (k % 4)) / 4
    points.push({ x: xs[cell % W], y: ys[Math.floor(cell / W)] })
  }
  points.reverse()
  return simplify([start, ...points, end])
}

/** Drop repeated points and merge straight runs into single segments. */
function simplify(points: Point[]): Point[] {
  const out: Point[] = []
  for (const p of points) {
    const last = out[out.length - 1]
    if (last && Math.abs(last.x - p.x) < 0.01 && Math.abs(last.y - p.y) < 0.01) continue
    const prev = out[out.length - 2]
    if (
      prev &&
      last &&
      ((Math.abs(prev.x - last.x) < 0.01 && Math.abs(last.x - p.x) < 0.01) ||
        (Math.abs(prev.y - last.y) < 0.01 && Math.abs(last.y - p.y) < 0.01))
    ) {
      out[out.length - 1] = p // collinear: extend the current segment
      continue
    }
    out.push(p)
  }
  return out
}

/** SVG path through `points` with rounded corners, plus the path's midpoint. */
export function toRoundedPath(points: Point[], radius = 8): { path: string; midX: number; midY: number } {
  let path = `M ${points[0].x} ${points[0].y}`
  for (let i = 1; i < points.length - 1; i++) {
    const [a, c, b] = [points[i - 1], points[i], points[i + 1]]
    const r = Math.min(radius, dist(a, c) / 2, dist(c, b) / 2)
    const before = towards(c, a, r)
    const after = towards(c, b, r)
    path += ` L ${before.x} ${before.y} Q ${c.x} ${c.y} ${after.x} ${after.y}`
  }
  const last = points[points.length - 1]
  path += ` L ${last.x} ${last.y}`

  // Midpoint by length, for the delete button.
  const total = points.slice(1).reduce((sum, p, i) => sum + dist(points[i], p), 0)
  let remaining = total / 2
  for (let i = 1; i < points.length; i++) {
    const len = dist(points[i - 1], points[i])
    if (remaining <= len) {
      const p = towards(points[i - 1], points[i], remaining)
      return { path, midX: p.x, midY: p.y }
    }
    remaining -= len
  }
  return { path, midX: last.x, midY: last.y }
}

const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
// The point `d` px from `from` towards `to`.
const towards = (from: Point, to: Point, d: number): Point => {
  const len = dist(from, to) || 1
  return { x: from.x + ((to.x - from.x) / len) * d, y: from.y + ((to.y - from.y) / len) * d }
}

/** Minimal binary heap of [key, priority]. */
class MinHeap {
  private items: [number, number][] = []
  get size() {
    return this.items.length
  }
  push(key: number, priority: number) {
    const a = this.items
    a.push([key, priority])
    let i = a.length - 1
    while (i > 0) {
      const p = (i - 1) >> 1
      if (a[p][1] <= a[i][1]) break
      ;[a[p], a[i]] = [a[i], a[p]]
      i = p
    }
  }
  pop(): [number, number] {
    const a = this.items
    const top = a[0]
    const last = a.pop()!
    if (a.length > 0) {
      a[0] = last
      let i = 0
      for (;;) {
        const l = i * 2 + 1
        const r = l + 1
        let m = i
        if (l < a.length && a[l][1] < a[m][1]) m = l
        if (r < a.length && a[r][1] < a[m][1]) m = r
        if (m === i) break
        ;[a[m], a[i]] = [a[i], a[m]]
        i = m
      }
    }
    return top
  }
}
