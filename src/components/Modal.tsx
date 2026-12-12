import { useEffect, type ReactNode } from 'react'
import './Modal.css'

type Props = { titleId: string; onClose: () => void; children: ReactNode }

// Shared modal shell: dimmed backdrop, gray card with a black border.
// Escape or clicking the backdrop closes it.
export function Modal({ titleId, onClose, children }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  )
}
