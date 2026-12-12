import { useEffect } from 'react'
import './SaveModal.css'

type Props = { onYes: () => void; onNo: () => void }

export function SaveModal({ onYes, onNo }: Props) {
  // Escape behaves like "No".
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onNo()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onNo])

  return (
    <div className="modal-backdrop" onClick={onNo}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <p id="save-modal-title" className="modal-message">
          Save current plan?
        </p>
        <div className="modal-actions">
          <button type="button" className="modal-button yes" onClick={onYes} autoFocus>
            Yes
          </button>
          <button type="button" className="modal-button no" onClick={onNo}>
            No
          </button>
        </div>
      </div>
    </div>
  )
}
