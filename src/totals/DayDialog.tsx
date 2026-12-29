import { plannedHoursOn } from '../domain/dayChange'
import type { DayTotal, TotalsData } from '../domain/totals'
import { ClockList } from '../history/ClockList'
import type { EntryEdit } from '../history/EntryDialog'
import { nameOfDayOff } from '../leave/describe'
import { formatHours } from '../schedule/describe'
import { formatDay } from '../ui/format'
import { ModalDialog } from '../ui/ModalDialog'
import { Row } from './Row'
import { deductions, differenceOf, extras, formatDifference, formatDuration } from './describe'

interface Props {
  total: DayTotal
  data: TotalsData
  isToday: boolean
  onEdit: (edit: EntryEdit) => void
  onClose: () => void
}

/** How one day was calculated, with its clocks to correct. */
export function DayDialog({ total, data, isToday, onEdit, onClose }: Props) {
  const { day, clocks, daysOff, state } = total
  return (
    <ModalDialog title={formatDay(day)} cancelLabel="Close" onClose={onClose}>
      <dl className="week">
        <Row label="Schedule">{formatHours(plannedHoursOn(data, day))}</Row>
        {daysOff.map((entry) => (
          <Row key={entry.id} label="Day off">
            {nameOfDayOff(entry)}
          </Row>
        ))}
        {state !== 'incomplete' && (
          <>
            <Row label="Required">{formatDuration(total.required)}</Row>
            <Row label="Attended">{formatDuration(total.attended)}</Row>
            {deductions(total).map(([label, minutes]) => (
              <Row key={label} label={label}>
                {formatDuration(minutes)}
              </Row>
            ))}
            <Row label="Difference">{formatDifference(differenceOf(total))}</Row>
            {extras(total).map(([label, minutes]) => (
              <Row key={label} label={label}>
                {formatDuration(minutes)}
              </Row>
            ))}
          </>
        )}
      </dl>
      <ClockList day={day} entries={clocks} isToday={isToday} onEdit={onEdit} />
      {state === 'missed' && (
        <p className="outcome">
          There are no clocks on this day. If you were off, enter it in{' '}
          <a href="#days-off">Days off</a>.
        </p>
      )}
      <button type="button" className="add-clock" onClick={() => onEdit({ day })}>
        Add a missing clock
      </button>
    </ModalDialog>
  )
}
