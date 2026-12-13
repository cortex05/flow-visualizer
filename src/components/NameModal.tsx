import { useEffect, useState } from 'react'
import { Modal } from './Modal'
import { hasInvalidChars, isValidName } from '../diagram/names'

type Props = {
  /** Resolves to false if the name is already taken. */
  onSave: (name: string) => Promise<boolean>
  onCancel: () => void
}

// Asks for a name the first time a flow is saved.
export function NameModal({ onSave, onCancel }: Props) {
  const [name, setName] = useState('')
  const [taken, setTaken] = useState(false)
  const [busy, setBusy] = useState(false)

  // The "name taken" notice shows for 3 seconds.
  useEffect(() => {
    if (!taken) return
    const timer = setTimeout(() => setTaken(false), 3000)
    return () => clearTimeout(timer)
  }, [taken])

  const invalid = hasInvalidChars(name)
  const canSave = isValidName(name) && !busy

  const submit = async () => {
    if (!canSave) return
    setBusy(true)
    const saved = await onSave(name)
    setBusy(false)
    if (!saved) setTaken(true)
  }

  return (
    <Modal titleId="name-modal-title" onClose={onCancel}>
      <p id="name-modal-title" className="modal-message">
        You are creating a new save file for your flow. Please give it a name. Letters only.
      </p>
      <div className="modal-field">
        <input
          className="modal-input"
          value={name}
          autoFocus
          aria-invalid={invalid}
          aria-describedby="name-modal-error"
          onChange={(e) => {
            setName(e.target.value)
            setTaken(false)
          }}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
        <p id="name-modal-error" className="modal-error" role="alert">
          {invalid ? 'Non-letter characters are not allowed.' : taken ? 'That name is already taken.' : ''}
        </p>
      </div>
      <div className="modal-actions">
        <button type="button" className="modal-button yes" disabled={!canSave} onClick={submit}>
          Save
        </button>
        <button type="button" className="modal-button no" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </Modal>
  )
}
