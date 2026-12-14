import type { Node } from '@xyflow/react'

// Shared look-and-feel values for the canvas, side panel and nodes.
export const FIELD_BLACK = '#000000'
export const PANEL_GRAY = '#4a4a4a'
export const EDGE_COLOR = '#d9d9d9'

export type CreatableNodeType = 'label' | 'box' | 'lonebox'

// Default node size in flow units. The drag ghost is drawn at this size
// times the current zoom, so the new node lands exactly where the ghost was.
export const NODE_STYLES: Record<CreatableNodeType, { color: string; width: number; height: number }> = {
  label: { color: '#9fd3f5', width: 160, height: 48 },
  box: { color: '#f5f2e8', width: 180, height: 64 },
  lonebox: { color: '#f5f2e8', width: 180, height: 64 }, // a box without connection points
}

export const SAVE_COLOR = '#6abf69'
export const LOAD_COLOR = '#1f3d7a'
export const EXPORT_COLOR = '#f0a04b'

export type TextData = {
  text: string
  editing?: boolean
  createdAt?: number // ms timestamp; the earliest one names the saved plan
}
export type PlainNodeType = Node<TextData, 'label' | 'lonebox'> // no handles
export type BoxNodeType = Node<TextData, 'box'>
export type DiagramNode = PlainNodeType | BoxNodeType

export const newId = () => crypto.randomUUID()
