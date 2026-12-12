import { eventsInRange } from './recurrence'
import { MINUTE, overlaps } from './time'
import type { SchedulerEvent, TimeOff, TimeRange, WeeklyHours } from './types'
import { addCalendarDays, fromZonedTime, localTimeZone, toZonedParts } from './zone'

const clock = (text: string) => {
  const [h, m] = text.split(':').map(Number)
  return { hour: h ?? 0, minute: m ?? 0 }
}

/** The working windows of one local day as instants. With no hours set, the whole day is open. */
function windowsOn(
  day: { year: number; month: number; day: number; weekday: number },
  hours: WeeklyHours | undefined,
  timeZone: string,
): TimeRange[] {
  const at = (text: string) => {
    const { hour, minute } = clock(text)
    const date = addCalendarDays(day, Math.floor(hour / 24))
    return fromZonedTime({ ...date, hour: hour % 24, minute }, timeZone)
  }
  if (!hours) return [{ start: at('00:00'), end: at('24:00') }]
  return (hours[day.weekday] ?? []).map((h) => ({ start: at(h.start), end: at(h.end) }))
}

export interface AvailabilityOptions {
  hours?: WeeklyHours
  timeZone?: string
  timeOff?: readonly TimeOff[]
  /** Booked events that block the time. */
  events?: readonly SchedulerEvent[]
}

const blocked = (start: Date, end: Date, busy: readonly TimeRange[]) =>
  busy.some((b) => overlaps(start, end, b.start, b.end))

/** True when a time fits inside the working hours and doesn't touch time off or booked events. */
export function isAvailable(start: Date, end: Date, options: AvailabilityOptions = {}): boolean {
  const { hours, timeZone = localTimeZone(), timeOff = [], events = [] } = options
  const day = toZonedParts(start, timeZone)
  const fits = windowsOn(day, hours, timeZone).some((w) => w.start <= start && end <= w.end)
  return (
    fits &&
    !blocked(start, end, timeOff) &&
    !blocked(start, end, eventsInRange(events, { start, end }))
  )
}

export interface FreeSlotOptions extends AvailabilityOptions {
  range: TimeRange
  /** Slot length in minutes. */
  duration: number
  /** Minutes between possible starts. Default 30. */
  step?: number
  /** Minutes kept free before and after each booked event. Default 0. */
  buffer?: number
  /** No slot starts before this, such as now. */
  notBefore?: Date
}

/** Every start time in a range where a slot of `duration` fits the hours and nothing is booked. */
export function freeSlots(options: FreeSlotOptions): TimeRange[] {
  const {
    range,
    duration,
    step = 30,
    buffer = 0,
    notBefore,
    hours,
    timeZone = localTimeZone(),
  } = options
  const pad = buffer * MINUTE
  const busy: TimeRange[] = [
    ...(options.timeOff ?? []),
    ...eventsInRange(options.events ?? [], {
      start: new Date(range.start.getTime() - pad),
      end: new Date(range.end.getTime() + pad),
    }).map((e) => ({
      start: new Date(e.start.getTime() - pad),
      end: new Date(e.end.getTime() + pad),
    })),
  ]
  const out: TimeRange[] = []
  let day = { ...toZonedParts(range.start, timeZone) }
  for (let guard = 0; guard < 3700; guard++) {
    const midnight = fromZonedTime({ ...day, hour: 0, minute: 0 }, timeZone)
    if (midnight >= range.end) break
    for (const w of windowsOn(day, hours, timeZone)) {
      const from = Math.max(w.start.getTime(), range.start.getTime())
      const until = Math.min(w.end.getTime(), range.end.getTime())
      // Starts are on the step grid of the window, so slots read 09:00, 09:30…
      const first =
        w.start.getTime() + Math.ceil((from - w.start.getTime()) / (step * MINUTE)) * step * MINUTE
      for (let t = first; t + duration * MINUTE <= until; t += step * MINUTE) {
        const start = new Date(t)
        const end = new Date(t + duration * MINUTE)
        if (notBefore && start < notBefore) continue
        if (!blocked(start, end, busy)) out.push({ start, end })
      }
    }
    day = { ...day, ...addCalendarDays(day, 1) }
  }
  return out
}
