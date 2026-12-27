import { type FormEvent, useState } from 'react'
import { ModalDialog } from '../ui/ModalDialog'

interface Props {
  /** Returns what is wrong with the text, or null when it was accepted. */
  onSubmit: (text: string) => string | null
  onClose: () => void
}

export function PasteDialog({ onSubmit, onClose }: Props) {
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setError(text.trim() ? onSubmit(text) : 'Paste the backup to continue.')
  }

  return (
    <ModalDialog title="Paste a backup" onClose={onClose}>
      <form onSubmit={submit}>
        <label>
          <span className="picker-label">The text you copied from the other app</span>
          <textarea
            value={text}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            aria-invalid={error !== null}
            aria-describedby="paste-error"
            onChange={(e) => {
              setText(e.target.value)
              setError(null)
            }}
          />
        </label>
        <p id="paste-error" className="modal-error" role="alert">
          {error}
        </p>
        <button type="submit" className="primary">
          Continue
        </button>
      </form>
    </ModalDialog>
  )
}
