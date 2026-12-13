import { Modal } from './Modal'

type Props = { keys: string[]; onPick: (key: string) => void; onClose: () => void } // keys = saved file names

export function LoadModal({ keys, onPick, onClose }: Props) {
  return (
    <Modal titleId="load-modal-title" onClose={onClose}>
      <p id="load-modal-title" className="modal-message">
        {keys.length > 0 ? 'Click a file to load its flow' : 'No saved flows. Make and save one to access.'}
      </p>
      {keys.length > 0 && (
        <ul className="load-list">
          {keys.map((key) => (
            <li key={key}>
              <button type="button" className="load-item" onClick={() => onPick(key)}>
                {key}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="modal-actions single">
        <button type="button" className="modal-button no" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  )
}
