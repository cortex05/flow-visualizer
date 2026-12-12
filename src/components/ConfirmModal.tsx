import { Modal } from './Modal'

type Props = { message: string; onYes: () => void; onNo: () => void }

// A question with green "Yes" (left half) and red "No" (right half).
// Escape or clicking outside counts as "No".
export function ConfirmModal({ message, onYes, onNo }: Props) {
  return (
    <Modal titleId="confirm-modal-title" onClose={onNo}>
      <p id="confirm-modal-title" className="modal-message">
        {message}
      </p>
      <div className="modal-actions">
        <button type="button" className="modal-button yes" onClick={onYes} autoFocus>
          Yes
        </button>
        <button type="button" className="modal-button no" onClick={onNo}>
          No
        </button>
      </div>
    </Modal>
  )
}
