import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { importBackup, savedData } from '../data/backup'
import { additionsFrom, type Backup } from '../domain/backup'
import { formatRange, plural, STORAGE_ERROR } from '../ui/format'
import { ModalDialog } from '../ui/ModalDialog'

/** Such as "36 clocks, 2 schedules and 3 days off", leaving out what there is none of. */
export function describeImport(added: Backup): string {
  const parts = []
  const schedules = added.schedules.length + added.dayChanges.length
  if (added.clocks.length) parts.push(plural(added.clocks.length, 'clock'))
  if (schedules) parts.push(plural(schedules, 'schedule'))
  if (added.daysOff.length) {
    parts.push(`${added.daysOff.length} ${added.daysOff.length === 1 ? 'entry' : 'entries'} of days off`)
  }
  if (added.leaveYears.length) parts.push(plural(added.leaveYears.length, 'vacation balance'))
  if (added.leaveLimits.length) parts.push('the vacation limit')
  if (added.calcRules.length) parts.push('the calculation settings')
  return listFormat.format(parts)
}

const listFormat = new Intl.ListFormat('en-GB')

interface Props {
  backup: Backup
  onImported: (added: Backup) => void
  onClose: () => void
}

/** Shows what a backup would add before anything is saved. */
export function ImportDialog({ backup, onImported, onClose }: Props) {
  const saved = useLiveQuery(() => savedData().catch(() => null), [])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const added = saved && additionsFrom(backup, saved)
  const summary = added && describeImport(added)
  const savedDays = new Set(saved?.clocks.map((e) => e.day))
  const shared = new Set(added?.clocks.map((e) => e.day).filter((day) => savedDays.has(day))).size
  const present = backup.clocks.length - (added?.clocks.length ?? 0)
  /** What else the backup has and the app keeps its own version of. */
  const kept = (['dayChanges', 'daysOff', 'leaveYears'] as const).some(
    (key) => added && added[key].length < backup[key].length,
  )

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
      title={summary === '' ? 'Nothing to import' : 'Import backup'}
      cancelLabel={summary === '' ? 'Close' : 'Cancel'}
      onClose={onClose}
    >
      {added && (
        <div role="status">
          {added.clocks.length > 0 && (
            <p className="outcome">
              {plural(added.clocks.length, 'new clock')}, {formatRange(added.clocks)}
            </p>
          )}
          {present > 0 && (
            <p className="outcome">{plural(present, 'clock')} already in the app, left as is</p>
          )}
          {added.schedules.length < backup.schedules.length && (
            <p className="outcome">
              This app already has its own schedules, so the ones in the backup are left out.
            </p>
          )}
          {added.leaveLimits.length < backup.leaveLimits.length && (
            <p className="outcome">This app keeps its own vacation limit.</p>
          )}
          {added.calcRules.length < backup.calcRules.length && (
            <p className="outcome">This app keeps its own calculation settings.</p>
          )}
          {kept && (
            <p className="outcome">
              Single days, days off and balances that are already in the app are left as they are.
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
      {summary && (
        <button type="button" className="primary" disabled={saving} onClick={submit}>
          Import {summary}
        </button>
      )}
    </ModalDialog>
  )
}
