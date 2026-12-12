import { useEffect, useRef, useState } from 'react'
import { useReactFlow } from '@xyflow/react'

type Props = { id: string; text: string; editing?: boolean }

// Shows a node's text; double-click (or a fresh node) switches to a textarea.
// Enter or clicking away saves, Shift+Enter adds a new line, Escape cancels.
export function EditableText({ id, text, editing }: Props) {
  const { updateNodeData } = useReactFlow()

  if (editing) return <TextEditor id={id} initialText={text} />

  return (
    <div className="node-text" onDoubleClick={() => updateNodeData(id, { editing: true })}>
      {text || <span className="node-text-placeholder">Double-click to edit</span>}
    </div>
  )
}

function TextEditor({ id, initialText }: { id: string; initialText: string }) {
  const { updateNodeData } = useReactFlow()
  const [draft, setDraft] = useState(initialText)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const cancelled = useRef(false)

  useEffect(() => {
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [])

  return (
    <textarea
      ref={inputRef}
      className="node-text-input nodrag nopan nowheel"
      value={draft}
      placeholder="Type text…"
      rows={1}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (cancelled.current) return
        updateNodeData(id, { text: draft.trim(), editing: false })
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault()
          e.currentTarget.blur()
        } else if (e.key === 'Escape') {
          cancelled.current = true
          updateNodeData(id, { editing: false })
        }
      }}
    />
  )
}
