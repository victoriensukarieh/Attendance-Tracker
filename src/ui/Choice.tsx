interface Props<T extends string> {
  /** What is being chosen, for screen readers. */
  label: string
  options: Record<T, string>
  value: T
  onChange: (value: T) => void
}

/** A few options side by side, of which one is on. Four are shown two by two. */
export function Choice<T extends string>({ label, options, value, onChange }: Props<T>) {
  const values = Object.keys(options) as T[]
  return (
    <fieldset className="choice" data-count={values.length}>
      <legend className="visually-hidden">{label}</legend>
      {values.map((option) => (
        <label key={option}>
          <input
            type="radio"
            name={label}
            checked={value === option}
            onChange={() => onChange(option)}
          />
          {options[option]}
        </label>
      ))}
    </fieldset>
  )
}
