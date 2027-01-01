import type { ReactNode } from 'react'

interface Props {
  label: string
  /** A remark under the label. */
  note?: string
  children: ReactNode
}

/** A name and its value, inside a list with the class "week". */
export function Row({ label, note, children }: Props) {
  return (
    <div>
      <dt>
        {label}
        {note && <small>{note}</small>}
      </dt>
      <dd>{children}</dd>
    </div>
  )
}
