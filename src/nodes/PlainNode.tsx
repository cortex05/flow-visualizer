import { useReactFlow, type NodeProps } from '@xyflow/react'
import { DeleteButton } from './DeleteButton'
import { NODE_STYLES, type PlainNodeType } from '../diagram/config'
import { EditableText } from './EditableText'

// Text-only node with no handles, so it can never take part in an edge.
// Used for both "label" and "lonebox"; the look comes from NODE_STYLES.
export function PlainNode({ id, type, data, selected }: NodeProps<PlainNodeType>) {
  const { deleteElements } = useReactFlow()
  const { color, width, height } = NODE_STYLES[type]
  return (
    <div
      className={`diagram-node${selected ? ' selected' : ''}`}
      style={{ background: color, width, minHeight: height }}
    >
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
