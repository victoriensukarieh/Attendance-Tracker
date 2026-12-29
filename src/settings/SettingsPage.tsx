import { useLiveQuery } from 'dexie-react-hooks'
import { type ChangeEvent, useState } from 'react'
import { savedData } from '../data/backup'
import {
  type Backup,
  BackupError,
  type BackupProblem,
  parseBackup,
  toBackup,
  toCsv,
} from '../domain/backup'
import { limitIn } from '../domain/balance'
import { ruleOn } from '../domain/calcRule'
import { FIRST_SCHEDULE, scheduleOn } from '../domain/schedule'
import { toDateValue, workdayOf } from '../domain/workday'
import { formatHours, nameOf } from '../schedule/describe'
import { nameOfCalculation } from '../totals/describe'
import { formatFullDay, formatRange, plural, STORAGE_ERROR } from '../ui/format'
import { saveFile } from '../ui/saveFile'
import { useNow } from '../ui/useNow'
import { CalcRuleDialog } from './CalcRuleDialog'
import { describeImport, ImportDialog } from './ImportDialog'
import { LeaveLimitDialog } from './LeaveLimitDialog'
import { PasteDialog } from './PasteDialog'

const PROBLEM: Record<BackupProblem, string> = {
  'not-a-backup':
    'That isn’t a backup from this app. Choose the file ending in .json. The .csv file can’t be imported.',
  damaged: 'This backup is incomplete or damaged, so nothing was imported. Export it again.',
  'newer-app':
    'This backup comes from a newer version of the app. Close the app, open it again and retry.',
}

function describe(cause: unknown): string {
  return cause instanceof BackupError ? PROBLEM[cause.problem] : 'The file couldn’t be read. Try again.'
}

interface Message {
  text: string
  isError?: boolean
}

export function SettingsPage() {
  // Loaded ahead of the tap, because iOS opens the share menu only right after one.
  const saved = useLiveQuery(() => savedData().catch(() => null), [])
  const today = workdayOf(useNow())
  const [backup, setBackup] = useState<Backup | null>(null)
  const [changingLimit, setChangingLimit] = useState(false)
  const [changingRule, setChangingRule] = useState(false)
  const [pasting, setPasting] = useState(false)
  const [exported, setExported] = useState<Message | null>(null)
  const [imported, setImported] = useState<Message | null>(null)
  const noClocks = !saved?.clocks.length
  const { clocks: _, ...others } = saved ?? { clocks: [] }
  const onlyClocks = Object.values(others).every((list) => list.length === 0)

  const thisYear = Number(today.slice(0, 4))
  const limits = saved?.leaveLimits ?? []
  const limit = limitIn(limits, thisYear)
  const nextLimit = limitIn(limits, thisYear + 1)
  const rules = saved?.calcRules ?? []
  const nextRules = rules.filter((r) => r.from > today).sort((a, b) => a.from.localeCompare(b.from))
  const todayChange = saved?.dayChanges.find((c) => c.day === today)

  const save = async (kind: 'json' | 'csv') => {
    const now = Date.now()
    const name = `attendance-${toDateValue(now)}.${kind}`
    setExported(null)
    try {
      const result =
        kind === 'json'
          ? await saveFile(name, 'application/json', toBackup(saved!, now))
          : await saveFile(name, 'text/csv', toCsv(saved!.clocks))
      if (result === 'shared') setExported({ text: `${name} was handed over. Check that it’s where you saved it.` })
      if (result === 'downloaded') setExported({ text: `${name} was sent to your downloads.` })
    } catch {
      setExported({ text: 'The file couldn’t be created. Copy the backup as text instead.', isError: true })
    }
  }

  const copy = async () => {
    setExported(null)
    try {
      await navigator.clipboard.writeText(toBackup(saved!, Date.now()))
      setExported({ text: 'Copied. Paste it into Import, or into a note to keep it.' })
    } catch {
      setExported({ text: 'The backup couldn’t be copied. Export it as a file instead.', isError: true })
    }
  }

  const choose = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    setImported(null)
    try {
      setBackup(parseBackup(await file.text()))
    } catch (cause) {
      setImported({ text: describe(cause), isError: true })
    }
    // So that choosing the same file again is noticed.
    input.value = ''
  }

  const paste = (text: string): string | null => {
    try {
      setBackup(parseBackup(text))
      setPasting(false)
      return null
    } catch (cause) {
      if (cause instanceof BackupError && cause.problem === 'not-a-backup') {
        return 'That isn’t a backup from this app. Use “Copy backup as text” and paste all of it.'
      }
      return describe(cause)
    }
  }

  const line = (message: Message | null) => (
    <p role="status" className={message?.isError ? 'panel-error' : undefined}>
      {message?.text}
    </p>
  )

  return (
    <main className="settings-page">
      <h1>Settings</h1>

      <a className="panel panel-link" href="#schedule">
        <h2>Work schedule</h2>
        <p>
          {saved &&
            (todayChange
              ? `Today only: ${formatHours(todayChange.hours)}`
              : nameOf(scheduleOn([FIRST_SCHEDULE, ...saved.schedules], today)))}
        </p>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 5l7 7-7 7" />
        </svg>
      </a>

      <section className="panel" aria-labelledby="rule-title">
        <h2 id="rule-title">Calculation</h2>
        {saved && (
          <p>
            {nameOfCalculation(ruleOn(rules, today))}.
            {nextRules.map((r) => ` From ${formatFullDay(r.from)}: ${nameOfCalculation(r)}.`)}
          </p>
        )}
        <button type="button" disabled={!saved} onClick={() => setChangingRule(true)}>
          Change
        </button>
      </section>

      <section className="panel" aria-labelledby="limit-title">
        <h2 id="limit-title">Vacation limit</h2>
        <p>
          Your balance can hold up to {plural(limit, 'year')} of vacation days
          {nextLimit !== limit && `, and ${plural(nextLimit, 'year')} from 1 January ${thisYear + 1}`}
          . Days above that are lost on 1 January.
        </p>
        <button type="button" disabled={!saved} onClick={() => setChangingLimit(true)}>
          Change
        </button>
      </section>

      <section className="panel" aria-labelledby="export-title">
        <h2 id="export-title">Export</h2>
        <p>
          {saved === null
            ? STORAGE_ERROR
            : saved &&
              (noClocks
                ? 'No clocks saved in this app yet.'
                : `${plural(saved.clocks.length, 'clock')} saved in this app, ${formatRange(saved.clocks)}.`)}
          {!onlyClocks && ' The backup includes your schedules, days off, vacation balances and settings.'}
        </p>
        <button type="button" className="primary" disabled={noClocks && onlyClocks} onClick={() => save('json')}>
          Export backup (JSON)
        </button>
        <button type="button" disabled={noClocks} onClick={() => save('csv')}>
          Export for Excel (CSV)
        </button>
        <button type="button" className="quiet" disabled={noClocks && onlyClocks} onClick={copy}>
          Copy backup as text
        </button>
        {line(exported)}
      </section>

      <section className="panel" aria-labelledby="import-title">
        <h2 id="import-title">Import</h2>
        <p>Adds what a JSON backup has and this app doesn’t. Nothing already in the app is changed or deleted.</p>
        {line(imported)}
        <label className="file-button">
          Choose a backup file
          <input type="file" accept=".json,application/json,.txt,text/plain" onChange={choose} />
        </label>
        <button
          type="button"
          className="quiet"
          onClick={() => {
            setImported(null)
            setPasting(true)
          }}
        >
          Paste a copied backup
        </button>
      </section>

      {saved && changingLimit && (
        <LeaveLimitDialog
          limits={limits}
          thisYear={thisYear}
          firstYear={saved.leaveYears.map((y) => y.year).sort((a, b) => a - b)[0]}
          onClose={() => setChangingLimit(false)}
        />
      )}
      {saved && changingRule && (
        <CalcRuleDialog rules={rules} today={today} onClose={() => setChangingRule(false)} />
      )}
      {pasting && <PasteDialog onSubmit={paste} onClose={() => setPasting(false)} />}
      {backup && (
        <ImportDialog
          backup={backup}
          onImported={(added) =>
            setImported({ text: `${describeImport(added)} imported.` })
          }
          onClose={() => setBackup(null)}
        />
      )}
    </main>
  )
}
