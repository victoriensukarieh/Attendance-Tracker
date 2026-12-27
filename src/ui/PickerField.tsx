import { formatShortDay } from './format'

interface Props {
  type: 'date' | 'time'
  label: string
  /** YYYY-MM-DD or HH:MM, or empty. */
  value: string
  max?: string
  /** Id of the element that shows the error, when there is one. */
  errorId?: string
  invalid?: boolean
  onChange: (value: string) => void
}

/**
 * A date or time field that opens the phone's own picker. The value is drawn
 * by the app and the native input lies invisibly on top, because iOS doesn't
 * reliably center the text inside its own date and time inputs.
 */
export function PickerField({ type, label, value, max, errorId, invalid, onChange }: Props) {
  const shown = type === 'date' ? value && formatShortDay(value) : value
  return (
    <label>
      <span className="picker-label">{label}</span>
      <span className="picker" data-type={type}>
        <span className="picker-value" data-empty={!value || undefined} aria-hidden="true">
          {shown || (type === 'date' ? 'Pick a date' : '--:--')}
        </span>
        <input
          type={type}
          value={value}
          max={max}
          aria-invalid={invalid}
          aria-describedby={errorId}
          onChange={(e) => onChange(e.target.value)}
        />
      </span>
    </label>
  )
}
