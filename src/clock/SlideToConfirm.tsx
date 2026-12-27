import { type KeyboardEvent, type PointerEvent, useRef, useState } from 'react'

/** How far along the track the knob must be when released. */
const CONFIRM_AT = 0.9

interface Props {
  label: string
  /** Keeps the knob at the end, while the slide is being confirmed. */
  held: boolean
  disabled: boolean
  onConfirm: () => void
}

export function SlideToConfirm({ label, held, disabled, onConfirm }: Props) {
  const track = useRef<HTMLDivElement>(null)
  const knob = useRef<HTMLButtonElement>(null)
  const drag = useRef<{ pointerId: number; startX: number; travel: number } | null>(null)
  const [progress, setProgress] = useState(0)
  const [dragging, setDragging] = useState(false)

  const progressAt = (clientX: number) => {
    const { startX, travel } = drag.current!
    return Math.min(1, Math.max(0, (clientX - startX) / travel))
  }

  const start = (e: PointerEvent) => {
    if (disabled || held || drag.current) return
    const inset = knob.current!.offsetLeft
    const travel = track.current!.clientWidth - knob.current!.offsetWidth - inset * 2
    drag.current = { pointerId: e.pointerId, startX: e.clientX, travel }
    knob.current!.setPointerCapture(e.pointerId)
    setDragging(true)
  }

  const move = (e: PointerEvent) => {
    if (drag.current?.pointerId === e.pointerId) setProgress(progressAt(e.clientX))
  }

  const end = (e: PointerEvent, completed: boolean) => {
    if (drag.current?.pointerId !== e.pointerId) return
    const reached = completed && progressAt(e.clientX) >= CONFIRM_AT
    drag.current = null
    setDragging(false)
    setProgress(0)
    if (reached) onConfirm()
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    if (!disabled && !held) onConfirm()
  }

  const position = held ? 1 : progress

  return (
    <div
      ref={track}
      className="slide"
      data-dragging={dragging || undefined}
      style={{ '--progress': position } as React.CSSProperties}
    >
      <span className="slide-label" aria-hidden="true">
        {label}
      </span>
      <button
        ref={knob}
        type="button"
        className="slide-knob"
        aria-label={label}
        disabled={disabled}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={(e) => end(e, true)}
        onPointerCancel={(e) => end(e, false)}
        onKeyDown={onKeyDown}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </button>
    </div>
  )
}
