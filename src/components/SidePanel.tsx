import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { useReactFlow, type XYPosition } from '@xyflow/react'
import { EXPORT_COLOR, LOAD_COLOR, NODE_STYLES, SAVE_COLOR, type CreatableNodeType } from '../diagram/config'
import './SidePanel.css'

type PaletteItem = {
  key: string
  label: string
  color: string
  textColor?: string
  createType?: CreatableNodeType // draggable onto the canvas
  action?: PanelAction // plain button
}

// Add new panel buttons here; the panel grows to fit them.
const ITEMS: PaletteItem[] = [
  { key: 'label', label: 'Label', color: NODE_STYLES.label.color, createType: 'label' },
  { key: 'box', label: 'Box', color: NODE_STYLES.box.color, createType: 'box' },
  { key: 'lonebox', label: 'Lone Box', color: NODE_STYLES.lonebox.color, createType: 'lonebox' },
  { key: 'save', label: 'Save', color: SAVE_COLOR, action: 'save' },
  { key: 'load', label: 'Load', color: LOAD_COLOR, textColor: '#fff', action: 'load' },
  { key: 'export', label: 'Export', color: EXPORT_COLOR, action: 'export' },
]

export type PanelAction = 'save' | 'load' | 'export'

type DragInfo = {
  type: CreatableNodeType
  color: string
  width: number
  height: number
  offsetX: number // where the pointer grabbed the ghost, relative to its top-left
  offsetY: number
}

type Props = {
  onCreate: (type: CreatableNodeType, screenTopLeft: XYPosition) => void
  onAction: (action: PanelAction) => void
  flowName?: string // name of the loaded/saved flow, shown at the top
}

export function SidePanel({ onCreate, onAction, flowName }: Props) {
  const { getZoom } = useReactFlow()
  const panelRef = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<DragInfo | null>(null)
  const [pointer, setPointer] = useState<XYPosition | null>(null)

  const startDrag = (e: ReactPointerEvent<HTMLDivElement>, item: PaletteItem) => {
    if (!item.createType || e.button !== 0) return
    e.preventDefault()
    const rect = e.currentTarget.getBoundingClientRect()
    const zoom = getZoom()
    const width = NODE_STYLES[item.createType].width * zoom
    const height = NODE_STYLES[item.createType].height * zoom
    setDrag({
      type: item.createType,
      color: item.color,
      width,
      height,
      // Keep the grab point at the same relative spot on the (possibly
      // differently sized) ghost.
      offsetX: ((e.clientX - rect.left) / rect.width) * width,
      offsetY: ((e.clientY - rect.top) / rect.height) * height,
    })
    setPointer({ x: e.clientX, y: e.clientY })
  }

  useEffect(() => {
    if (!drag) return

    const move = (e: PointerEvent) => setPointer({ x: e.clientX, y: e.clientY })

    const end = (e: PointerEvent) => {
      const panel = panelRef.current?.getBoundingClientRect()
      if (panel) {
        const left = e.clientX - drag.offsetX
        const top = e.clientY - drag.offsetY
        const fullyOutside =
          left >= panel.right ||
          left + drag.width <= panel.left ||
          top >= panel.bottom ||
          top + drag.height <= panel.top
        if (fullyOutside) onCreate(drag.type, { x: left, y: top })
      }
      setDrag(null)
      setPointer(null)
    }

    const cancel = () => {
      setDrag(null)
      setPointer(null)
    }

    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', cancel)
    document.body.classList.add('is-dragging')
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', cancel)
      document.body.classList.remove('is-dragging')
    }
  }, [drag, onCreate])

  return (
    <>
      <div ref={panelRef} className="side-panel">
        {flowName && (
          <div className="flow-name" title={flowName}>
            {flowName}
          </div>
        )}
        {ITEMS.map((item) => (
          <div
            key={item.key}
            role="button"
            className={`palette-item${item.createType ? ' draggable' : ''}`}
            style={{ background: item.color, color: item.textColor }}
            onPointerDown={(e) => startDrag(e, item)}
            onClick={item.action ? () => onAction(item.action!) : undefined}
          >
            {item.label}
          </div>
        ))}
      </div>

      {/* Portal to <body>: the panel's transform would otherwise break position: fixed. */}
      {pointer &&
        drag &&
        createPortal(
          <div
            className="drag-ghost"
            style={{
              left: pointer.x - drag.offsetX,
              top: pointer.y - drag.offsetY,
              width: drag.width,
              height: drag.height,
              background: drag.color,
            }}
          />,
          document.body,
        )}
    </>
  )
}
