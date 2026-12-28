import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { allDayChanges } from '../data/dayChanges'
import { allSchedules } from '../data/schedules'
import type { DayChange, WorkPlan } from '../domain/dayChange'
import {
  DEFAULT_WEEK,
  type OccasionalSchedule,
  type Period,
  regularOn,
  type Schedule,
  scheduleOn,
  timeline,
} from '../domain/schedule'
import { type DayKey, workdayOf } from '../domain/workday'
import { formatFullDay, plural, STORAGE_ERROR } from '../ui/format'
import { useNow } from '../ui/useNow'
import { DayChangeDialog, type DayChangeDraft } from './DayChangeDialog'
import { formatHours, formatPeriod, nameOf } from './describe'
import { ScheduleDialog, type ScheduleDraft } from './ScheduleDialog'
import { WeekHours } from './WeekHours'

const editOccasional = (schedule: OccasionalSchedule): ScheduleDraft => ({
  ...schedule,
  title: `Edit ${schedule.name}`,
})

const editPlanned = (schedule: Schedule): ScheduleDraft =>
  schedule.kind === 'occasional'
    ? editOccasional(schedule)
    : { ...schedule, start: schedule.start!, title: 'Edit planned schedule' }

const reuse = (schedule: Schedule, today: DayKey): ScheduleDraft => ({
  title: 'Reuse schedule',
  kind: schedule.kind,
  name: schedule.kind === 'occasional' ? schedule.name : '',
  start: schedule.kind === 'occasional' ? '' : today,
  week: schedule.week,
  anyKind: true,
})

export function SchedulePage() {
  const today = workdayOf(useNow())
  const plan = useLiveQuery(
    () =>
      Promise.all([allSchedules(), allDayChanges()])
        .then(([schedules, dayChanges]): WorkPlan => ({ schedules, dayChanges }))
        .catch(() => null),
    [],
  )
  const [draft, setDraft] = useState<ScheduleDraft | null>(null)
  const [dayDraft, setDayDraft] = useState<DayChangeDraft | null>(null)

  return (
    <main className="settings-page">
      <header className="sub-header">
        <a href="#settings" aria-label="Back to settings">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </a>
        <h1>Work schedule</h1>
      </header>
      {plan === null && <p className="history-note">{STORAGE_ERROR}</p>}
      {plan && <Schedules plan={plan} today={today} onOpen={setDraft} onOpenDay={setDayDraft} />}
      {plan && draft && (
        <ScheduleDialog
          draft={draft}
          schedules={plan.schedules}
          today={today}
          onClose={() => setDraft(null)}
        />
      )}
      {plan && dayDraft && (
        <DayChangeDialog
          draft={dayDraft}
          plan={plan}
          today={today}
          onClose={() => setDayDraft(null)}
        />
      )}
    </main>
  )
}

interface SchedulesProps {
  plan: WorkPlan
  today: DayKey
  onOpen: (draft: ScheduleDraft) => void
  onOpenDay: (draft: DayChangeDraft) => void
}

function Schedules({ plan, today, onOpen, onOpenDay }: SchedulesProps) {
  const { schedules } = plan
  const dayChanges = [...plan.dayChanges].sort((a, b) => a.day.localeCompare(b.day))
  const todayChange = dayChanges.find((c) => c.day === today)
  const pastChanges = dayChanges.filter((c) => c.day < today).reverse()
  const active = scheduleOn(schedules, today)
  const regular = regularOn(schedules, today)
  const periods = timeline(schedules)
  const current = periods.find((p) => p.end === null || p.end >= today)!
  const archived = periods.filter((p) => p.end !== null && p.end < today).reverse()
  // The regular schedule resuming after an occasional one isn't a plan of its own.
  const upcoming = periods.filter(
    (p, i) =>
      p.start !== null &&
      p.start > today &&
      p.schedule.id !== regular.id &&
      periods.findIndex((other) => other.schedule.id === p.schedule.id) === i,
  )

  const regularDates = () => {
    if (active === regular) return formatPeriod(current.start, current.end, today)
    const next = periods.find((p) => p.schedule.id === regular.id && p.start && p.start > today)
    return next ? `Resumes on ${formatFullDay(next.start!)}` : 'Replaced by the next schedule'
  }

  return (
    <>
      {todayChange && <DayChangePanel change={todayChange} tag="Active today" onOpen={onOpenDay} />}

      {active.kind === 'occasional' && (
        <section className="panel" aria-labelledby="active-title">
          {!todayChange && <p className="tag">Active now</p>}
          <h2 id="active-title">{active.name}</h2>
          <p>{formatPeriod(active.start, active.end, today)}</p>
          <WeekHours week={active.week} />
          <button type="button" onClick={() => onOpen(editOccasional(active))}>
            Edit
          </button>
        </section>
      )}

      <section className="panel" aria-labelledby="regular-title">
        {active === regular && !todayChange && <p className="tag">Active now</p>}
        <h2 id="regular-title">{nameOf(regular)}</h2>
        <p>{regularDates()}</p>
        <WeekHours week={regular.week} short={active !== regular} />
        <button
          type="button"
          onClick={() =>
            onOpen({
              title: 'Change regular schedule',
              kind: 'regular',
              start: today,
              week: regular.week,
            })
          }
        >
          Change
        </button>
        <button
          type="button"
          className="quiet"
          onClick={() =>
            onOpen({
              title: 'Apply default',
              kind: 'regular',
              start: today,
              week: DEFAULT_WEEK,
              fixedHours: true,
            })
          }
        >
          Apply default
        </button>
      </section>

      {upcoming.map(({ schedule, start, end }) => (
        <section
          key={schedule.id}
          className="panel"
          aria-labelledby={`upcoming-${schedule.id}`}
        >
          <p className="tag">Upcoming</p>
          <h2 id={`upcoming-${schedule.id}`}>{nameOf(schedule)}</h2>
          <p>{formatPeriod(start, end, today)}</p>
          <WeekHours week={schedule.week} short />
          <button type="button" onClick={() => onOpen(editPlanned(schedule))}>
            Edit
          </button>
        </section>
      ))}

      {dayChanges
        .filter((c) => c.day > today)
        .map((change) => (
          <DayChangePanel key={change.day} change={change} tag="Upcoming" onOpen={onOpenDay} />
        ))}

      <button
        type="button"
        className="add-clock"
        onClick={() =>
          onOpen({
            title: 'Occasional schedule',
            kind: 'occasional',
            start: '',
            week: regular.week,
          })
        }
      >
        Add an occasional schedule
      </button>
      <button type="button" className="add-clock" onClick={() => onOpenDay({ day: today })}>
        Change a single day
      </button>

      {archived.length + pastChanges.length > 0 && (
        <details className="panel archive">
          <summary>
            <h2>Archived</h2>
            <span>{plural(archived.length + pastChanges.length, 'schedule')}</span>
          </summary>
          {archived.map((period) => (
            <ArchivedSchedule
              key={`${period.schedule.id} ${period.start}`}
              period={period}
              today={today}
              onOpen={onOpen}
            />
          ))}
          {pastChanges.map((change) => (
            <section key={change.day} aria-labelledby={`day-change-${change.day}`}>
              <h3 id={`day-change-${change.day}`}>{change.description || 'Single day'}</h3>
              <p>{formatFullDay(change.day)}</p>
              <p>{formatHours(change.hours)}</p>
              <div className="archive-actions">
                <button type="button" onClick={() => onOpenDay({ day: '', reuse: change })}>
                  Reuse
                </button>
                <button
                  type="button"
                  className="quiet"
                  onClick={() => onOpenDay({ day: change.day, saved: change })}
                >
                  Edit
                </button>
              </div>
            </section>
          ))}
        </details>
      )}
    </>
  )
}

interface DayChangeProps {
  change: DayChange
  tag: string
  onOpen: (draft: DayChangeDraft) => void
}

function DayChangePanel({ change, tag, onOpen }: DayChangeProps) {
  const { day, hours, description } = change
  return (
    <section className="panel" aria-labelledby={`day-change-${day}`}>
      <p className="tag">{tag}</p>
      <h2 id={`day-change-${day}`}>{description || 'Single day'}</h2>
      <dl className="week">
        <div>
          <dt>{formatFullDay(day)}</dt>
          <dd>{formatHours(hours)}</dd>
        </div>
      </dl>
      <button type="button" onClick={() => onOpen({ day, saved: change })}>
        Edit
      </button>
    </section>
  )
}

interface ArchivedProps {
  period: Period
  today: DayKey
  onOpen: (draft: ScheduleDraft) => void
}

function ArchivedSchedule({ period: { schedule, start, end }, today, onOpen }: ArchivedProps) {
  const name = nameOf(schedule)
  const dates = formatPeriod(start, end, today)
  return (
    <section aria-label={`${name}, ${dates}`}>
      <h3>{name}</h3>
      <p>{dates}</p>
      <WeekHours week={schedule.week} short />
      <div className="archive-actions">
        <button type="button" onClick={() => onOpen(reuse(schedule, today))}>
          Reuse
        </button>
        {schedule.kind === 'occasional' && (
          <button type="button" className="quiet" onClick={() => onOpen(editOccasional(schedule))}>
            Edit
          </button>
        )}
      </div>
    </section>
  )
}
