import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { allEntries, importEntries } from '../data/entries'
import { missingFrom } from '../domain/backup'
import type { ClockEntry } from '../domain/clock'
import { formatRange, plural, STORAGE_ERROR } from '../ui/format'
import { ModalDialog } from '../ui/ModalDialog'

interface Props {
  backup: ClockEntry[]
  onImported: (added: number) => void
  onClose: () => void
}

/** Shows what a backup would add before anything is saved. */
export function ImportDialog({ backup, onImported, onClose }: Props) {
  const saved = useLiveQuery(() => allEntries().catch(() => null), [])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const added = saved && missingFrom(saved, backup)
  const savedDays = new Set(saved?.map((e) => e.day))
  const shared = new Set(added?.map((e) => e.day).filter((day) => savedDays.has(day))).size
  const present = backup.length - (added?.length ?? 0)

  const submit = async () => {
    setSaving(true)
    try {
      onImported(await importEntries(backup))
      onClose()
    } catch {
      setSaving(false)
      setError('The clocks couldn’t be saved on this device. Nothing was imported. Try again.')
    }
  }

  return (
    <ModalDialog
      title={added?.length === 0 ? 'Nothing to import' : 'Import backup'}
      cancelLabel={added?.length === 0 ? 'Close' : 'Cancel'}
      onClose={onClose}
    >
      {added && (
        <div role="status">
          {added.length > 0 && (
            <p className="outcome">
              {plural(added.length, 'new clock')}, {formatRange(added)}
            </p>
          )}
          {present > 0 && <p className="outcome">{present} already in the app, left as they are</p>}
          {backup.length === 0 && <p className="outcome">This backup has no clocks in it.</p>}
          {shared > 0 && (
            <p className="outcome">
              {plural(shared, 'day')} already {shared === 1 ? 'has' : 'have'} other clocks in the
              app. Check {shared === 1 ? 'it' : 'them'} in History afterwards.
            </p>
          )}
        </div>
      )}
      <p className="modal-error" role="alert">
        {saved === null ? STORAGE_ERROR : error}
      </p>
      {added && added.length > 0 && (
        <button type="button" className="primary" disabled={saving} onClick={submit}>
          Import {plural(added.length, 'clock')}
        </button>
      )}
    </ModalDialog>
  )
}
