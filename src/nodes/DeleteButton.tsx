import type { CSSProperties } from 'react'

type Props = { onClick: () => void; label: string; className?: string; style?: CSSProperties }

// Small red × used to delete a node or an arrow. "nodrag nopan" stops the
// click from starting a node drag or a canvas pan.
export function DeleteButton({ onClick, label, className = '', style }: Props) {
  return (
    <button
      type="button"
      className={`delete-button nodrag nopan ${className}`}
      style={style}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
    >
      ×
    </button>
  )
}
