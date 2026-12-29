import { type FormEvent, useState } from 'react'
import { saveCalcRule } from '../data/calcRules'
import { type CalcMethod, type CalcRule, ruleOn } from '../domain/calcRule'
import type { DayKey } from '../domain/workday'
import { nameOfCalculation } from '../totals/describe'
import { Choice } from '../ui/Choice'
import { formatFullDay } from '../ui/format'
import { ModalDialog } from '../ui/ModalDialog'
import { PickerField } from '../ui/PickerField'
import { useSave } from '../ui/useSave'

interface Props {
  rules: CalcRule[]
  today: DayKey
  onClose: () => void
}

const METHODS: Record<CalcMethod, string> = { it: 'IT', default: 'Default' }

const EXPLAIN: Record<CalcMethod, string> = {
  it: 'Attended hours minus required hours. If you arrive late, you can stay later.',
  default:
    'Late arrival, early leave and time away are deducted. Staying later doesn’t make up for them.',
}

export function CalcRuleDialog({ rules, today, onClose }: Props) {
  const current = ruleOn(rules, today)
  const [method, setMethod] = useState(current.method)
  const [strict, setStrict] = useState(current.method === 'it' ? current.strictStart : true)
  const [from, setFrom] = useState(today)
  const { saving, error, setError, save } = useSave(onClose)

  const later = rules.filter((r) => from && r.from > from).sort((a, b) => a.from.localeCompare(b.from))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!from) return setError('Pick a date.')
    void save(() => saveCalcRule({ from, method, strictStart: method === 'it' && strict }))
  }

  return (
    <ModalDialog title="Calculation" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <Choice label="Method" options={METHODS} value={method} onChange={setMethod} />
        <p className="outcome">{EXPLAIN[method]}</p>
        {method === 'it' && (
          <>
            <label className="day-toggle strict-start">
              <input
                type="checkbox"
                checked={strict}
                aria-describedby="strict-start-help"
                onChange={(e) => setStrict(e.target.checked)}
              />
              Strict start time
            </label>
            <p id="strict-start-help">
              {strict
                ? 'Counting starts at the start of your schedule, even if you arrive earlier.'
                : 'Every minute counts, also before the start of your schedule.'}
            </p>
          </>
        )}
        <PickerField
          type="date"
          label="Applies from"
          value={from}
          errorId="calc-rule-error"
          onChange={(value) => {
            setFrom(value)
            setError(null)
          }}
        />
        <div role="status">
          {from && from < today && (
            <p className="outcome">Days from {formatFullDay(from)} on are calculated again.</p>
          )}
          {later.map((rule) => (
            <p key={rule.from} className="outcome">
              This replaces the change on {formatFullDay(rule.from)}: {nameOfCalculation(rule)}.
            </p>
          ))}
        </div>
        <p id="calc-rule-error" className="modal-error" role="alert">
          {error}
        </p>
        <button type="submit" className="primary" disabled={saving}>
          Save
        </button>
      </form>
    </ModalDialog>
  )
}
