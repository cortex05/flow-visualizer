import type { Edge } from '@xyflow/react'
import type { DiagramNode } from './config'

// Temporary persistence: one localStorage entry per plan, keyed by the date
// (DD-MM-YY, local time) the plan's first node was created. Saving again on a
// plan with the same key overwrites it.

const KEY_PATTERN = /^(\d{2})-(\d{2})-(\d{2})$/

const pad = (n: number) => String(n).padStart(2, '0')

export const dateKey = (ms: number) => {
  const d = new Date(ms)
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${pad(d.getFullYear() % 100)}`
}

export type SavedNode = Pick<DiagramNode, 'id' | 'type' | 'position'> & { data: { text: string; createdAt?: number } }
export type SavedEdge = Pick<Edge, 'id' | 'source' | 'sourceHandle' | 'target' | 'targetHandle'>
export type SavedPlan = { nodes: SavedNode[]; edges: SavedEdge[] }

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

/** Saves the plan and returns its key, or null when there is nothing to save. */
export function savePlan(nodes: DiagramNode[], edges: Edge[]): string | null {
  if (nodes.length === 0) return null

  const firstCreated = Math.min(...nodes.map((n) => n.data.createdAt ?? Date.now()))
  const key = dateKey(firstCreated)

  localStorage.setItem(key, snapshot(nodes, edges))
  return key
}

/** Reads a saved plan, or null if the key is missing or isn't a valid plan. */
export function loadPlan(key: string): SavedPlan | null {
  try {
    const plan = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (plan && Array.isArray(plan.nodes) && Array.isArray(plan.edges)) return plan as SavedPlan
  } catch {
    // not JSON → not one of ours
  }
  return null
}

// DD-MM-YY → sortable number YYMMDD.
const sortValue = (key: string) => {
  const [, dd, mm, yy] = KEY_PATTERN.exec(key)!
  return Number(yy + mm + dd)
}

/** Keys of all saved plans, newest date first. Other localStorage entries are ignored. */
export function listPlans(): string[] {
  return Object.keys(localStorage)
    .filter((key) => KEY_PATTERN.test(key) && loadPlan(key) !== null)
    .sort((a, b) => sortValue(b) - sortValue(a))
}
