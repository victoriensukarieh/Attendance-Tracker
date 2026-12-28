interface Props {
  label: string
  value: string
  placeholder?: string
  /** Opens the phone's number keys. */
  numeric?: boolean
  errorId?: string
  onChange: (value: string) => void
}

export function TextField({ label, value, placeholder, numeric, errorId, onChange }: Props) {
  return (
    <label>
      <span className="picker-label">{label}</span>
      <input
        type="text"
        className="text-field"
        inputMode={numeric ? 'decimal' : undefined}
        value={value}
        placeholder={placeholder}
        maxLength={numeric ? 6 : 40}
        autoComplete="off"
        aria-describedby={errorId}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}
