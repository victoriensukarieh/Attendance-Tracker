import { type ReactNode, useEffect, useRef } from 'react'

interface Props {
  title: string
  cancelLabel?: string
  onClose: () => void
  children: ReactNode
}

/** A dialog that is open for as long as it is rendered. */
export function ModalDialog({ title, cancelLabel = 'Cancel', onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    dialog.current!.showModal()
    // Otherwise the first field gets focus and the phone opens its picker.
    heading.current!.focus()
  }, [])

  return (
    <dialog ref={dialog} className="modal" aria-labelledby="modal-title" onClose={onClose}>
      <h2 ref={heading} id="modal-title" tabIndex={-1}>
        {title}
      </h2>
      {children}
      <button type="button" className="quiet" onClick={() => dialog.current!.close()}>
        {cancelLabel}
      </button>
    </dialog>
  )
}
