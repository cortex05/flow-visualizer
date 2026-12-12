import { Handle, Position, type NodeProps, useReactFlow } from '@xyflow/react'
import { DeleteButton } from './DeleteButton'
import { NODE_STYLES, type BoxNodeType } from '../diagram/config'
import { EditableText } from './EditableText'

// One handle per side. The canvas uses ConnectionMode.Loose, so any handle can
// start or end an arrow, and each handle can carry any number of arrows.
const SIDES = [
  { id: 'top', position: Position.Top },
  { id: 'right', position: Position.Right },
  { id: 'bottom', position: Position.Bottom },
  { id: 'left', position: Position.Left },
] as const

export type Side = (typeof SIDES)[number]['id']

export function BoxNode({ id, data, selected }: NodeProps<BoxNodeType>) {
  const { deleteElements } = useReactFlow()
  const { color, width, height } = NODE_STYLES.box
  return (
    <div
      className={`diagram-node${selected ? ' selected' : ''}`}
      style={{ background: color, width, minHeight: height }}
    >
      {SIDES.map((s) => (
        <Handle key={s.id} id={s.id} type="source" position={s.position} className="box-handle" />
      ))}
      <EditableText id={id} text={data.text} editing={data.editing} />
      {selected && (
        // Deleting a node also removes every arrow attached to it.
        <DeleteButton
          label="Delete"
          className="node-delete"
          onClick={() => deleteElements({ nodes: [{ id }] })}
        />
      )}
    </div>
  )
}
