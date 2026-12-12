import type { Edge } from '@xyflow/react'
import type { DiagramNode } from './config'

// Temporary persistence: one localStorage entry per plan, keyed by the date
// (DD-MM-YY, local time) the plan's first node was created. Saving again on a
// plan with the same key overwrites it.

const pad = (n: number) => String(n).padStart(2, '0')

export const dateKey = (ms: number) => {
  const d = new Date(ms)
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${pad(d.getFullYear() % 100)}`
}

/** Saves the plan and returns its key, or null when there is nothing to save. */
export function savePlan(nodes: DiagramNode[], edges: Edge[]): string | null {
  if (nodes.length === 0) return null

  const firstCreated = Math.min(...nodes.map((n) => n.data.createdAt ?? Date.now()))
  const key = dateKey(firstCreated)

  // Keep only what describes the diagram, not UI state like selection/editing.
  const plan = {
    nodes: nodes.map(({ id, type, position, data }) => ({
      id,
      type,
      position,
      data: { text: data.text, createdAt: data.createdAt },
    })),
    edges: edges.map(({ id, source, sourceHandle, target, targetHandle }) => ({
      id,
      source,
      sourceHandle,
      target,
      targetHandle,
    })),
  }

  localStorage.setItem(key, JSON.stringify(plan))
  return key
}
