import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { allEntries } from '../data/entries'
import { importBackup } from '../data/importBackup'
import { savedSchedules } from '../data/schedules'
import { type Backup, missingFrom, schedulesToImport } from '../domain/backup'
import { formatRange, plural, STORAGE_ERROR } from '../ui/format'
import { ModalDialog } from '../ui/ModalDialog'

interface Added {
  clocks: number
  schedules: number
}

/** Such as "36 clocks and 2 schedules", leaving out what there is none of. */
export function describeImport({ clocks, schedules }: Added): string {
  const parts = []
  if (clocks) parts.push(plural(clocks, 'clock'))
  if (schedules) parts.push(plural(schedules, 'schedule'))
  return parts.join(' and ')
}

interface Props {
  backup: Backup
  onImported: (added: Added) => void
  onClose: () => void
}

/** Shows what a backup would add before anything is saved. */
export function ImportDialog({ backup, onImported, onClose }: Props) {
  const saved = useLiveQuery(
    () => Promise.all([allEntries(), savedSchedules()]).catch(() => null),
    [],
  )
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const added = saved && missingFrom(saved[0], backup.clocks)
  const schedules = saved ? schedulesToImport(saved[1], backup.schedules).length : 0
  const nothing = added?.length === 0 && schedules === 0
  const savedDays = new Set(saved?.[0].map((e) => e.day))
  const shared = new Set(added?.map((e) => e.day).filter((day) => savedDays.has(day))).size
  const present = backup.clocks.length - (added?.length ?? 0)

  const submit = async () => {
    setSaving(true)
    try {
      onImported(await importBackup(backup))
      onClose()
    } catch {
      setSaving(false)
      setError('The backup couldn’t be saved on this device. Nothing was imported. Try again.')
    }
  }

  return (
    <ModalDialog
      title={nothing ? 'Nothing to import' : 'Import backup'}
      cancelLabel={nothing ? 'Close' : 'Cancel'}
      onClose={onClose}
    >
      {added && (
        <div role="status">
          {added.length > 0 && (
            <p className="outcome">
              {plural(added.length, 'new clock')}, {formatRange(added)}
            </p>
          )}
          {present > 0 && (
            <p className="outcome">{plural(present, 'clock')} already in the app, left as is</p>
          )}
          {schedules > 0 && <p className="outcome">{plural(schedules, 'schedule')}</p>}
          {schedules === 0 && backup.schedules.length > 0 && (
            <p className="outcome">
              This app already has its own schedules, so the ones in the backup are left out.
            </p>
          )}
          {backup.clocks.length === 0 && <p className="outcome">This backup has no clocks in it.</p>}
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
      {added && !nothing && (
        <button type="button" className="primary" disabled={saving} onClick={submit}>
          Import {describeImport({ clocks: added.length, schedules })}
        </button>
      )}
    </ModalDialog>
  )
}
