import { getNodesBounds, type Node } from '@xyflow/react'
import { toPng } from 'html-to-image'
import { FIELD_BLACK } from './config'

// Renders the whole flow (not just what's on screen) to a PNG and downloads it.
// Only the diagram layer (.react-flow__viewport) is captured, so the side panel,
// zoom controls and minimap are never in the picture.

const PADDING = 40 // px around the flow; routed arrows run up to 20px outside nodes
const MAX_SIDE = 4000 // big flows are scaled down to keep the file sane
const PIXEL_RATIO = 2 // 2× for crisp text

export async function downloadFlowPng(nodes: Node[], fileName: string) {
  const viewport = document.querySelector<HTMLElement>('.react-flow__viewport')
  if (!viewport) throw new Error('React Flow viewport not found')

  const bounds = getNodesBounds(nodes)
  const fullWidth = bounds.width + PADDING * 2
  const fullHeight = bounds.height + PADDING * 2
  const scale = Math.min(1, MAX_SIDE / fullWidth, MAX_SIDE / fullHeight)
  const width = Math.ceil(fullWidth * scale)
  const height = Math.ceil(fullHeight * scale)

  const dataUrl = await toPng(viewport, {
    backgroundColor: FIELD_BLACK,
    width,
    height,
    pixelRatio: PIXEL_RATIO,
    style: {
      width: `${width}px`,
      height: `${height}px`,
      // Move the flow's top-left corner (minus padding) to the image's origin.
      transform: `translate(${(PADDING - bounds.x) * scale}px, ${(PADDING - bounds.y) * scale}px) scale(${scale})`,
    },
    // Leave out the connection dots on boxes; they're editing aids, not content.
    filter: (el) => !(el instanceof HTMLElement && el.classList.contains('react-flow__handle')),
  })

  const link = document.createElement('a')
  link.download = fileName
  link.href = dataUrl
  link.click()
}
