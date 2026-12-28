import { useState } from 'react'

/** The saving state of a dialog: one save at a time, closing it when done. */
export function useSave(onSaved: () => void) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /** `explain` gives the message for a failure that isn't the device's fault. */
  const save = async (
    change: () => Promise<unknown>,
    explain?: (cause: unknown) => string | null,
  ) => {
    if (saving) return
    setSaving(true)
    try {
      await change()
      onSaved()
    } catch (cause) {
      setSaving(false)
      setError(explain?.(cause) ?? 'The change couldn’t be saved on this device. Try again.')
    }
  }

  return { saving, error, setError, save }
}
