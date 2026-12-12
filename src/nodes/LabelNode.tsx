import type { NodeProps } from '@xyflow/react'
import { NODE_STYLES, type LabelNodeType } from '../diagram/config'
import { EditableText } from './EditableText'

// Text-only node: no handles, so it can never take part in an edge.
export function LabelNode({ id, data, selected }: NodeProps<LabelNodeType>) {
  const { color, width, height } = NODE_STYLES.label
  return (
    <div
      className={`diagram-node${selected ? ' selected' : ''}`}
      style={{ background: color, width, minHeight: height }}
    >
      <EditableText id={id} text={data.text} editing={data.editing} />
    </div>
  )
}
