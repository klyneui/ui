import { rangesOverlap } from './time'
import type { SchedulerEvent, TimeRange } from './types'
import { addCalendarDays, fromZonedTime, isoDate, localTimeZone, toZonedParts } from './zone'

const MAX_STEPS = 100_000

const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate()

/**
 * The occurrences of an event that overlap a range. A repeating event keeps its wall-clock time
 * in its time zone, so a 09:00 meeting stays at 09:00 when the clocks change. Occurrences get the
 * id `<id>@<YYYY-MM-DD>` and `occurrenceOf`. An event that doesn't repeat comes back as it is.
 */
export function expandRecurrence<E extends SchedulerEvent>(event: E, range: TimeRange): E[] {
  const rule = event.recurrence
  if (!rule) return rangesOverlap(event, range) ? [event] : []
  const timeZone = event.timeZone ?? localTimeZone()
  const length = event.end.getTime() - event.start.getTime()
  const first = toZonedParts(event.start, timeZone)
  const interval = Math.max(1, rule.interval ?? 1)
  const skip = new Set(rule.exceptions ?? [])
  const out: E[] = []
  let made = 0

  const emit = (day: { year: number; month: number; day: number }): boolean => {
    const start = fromZonedTime(
      { ...day, hour: first.hour, minute: first.minute, second: first.second },
      timeZone,
    )
    if (start.getTime() < event.start.getTime()) return true
    if (rule.until && start.getTime() > rule.until.getTime()) return false
    if (start.getTime() >= range.end.getTime()) return false
    if (rule.count !== undefined && made >= rule.count) return false
    made++
    const date = isoDate(day)
    if (skip.has(date)) return true
    const end = new Date(start.getTime() + length)
    if (end.getTime() > range.start.getTime()) {
      const occurrence = { ...event, id: `${event.id}@${date}`, start, end, occurrenceOf: event.id }
      delete occurrence.recurrence
      out.push(occurrence)
    }
    return true
  }

  if (rule.freq === 'daily') {
    for (let k = 0; k < MAX_STEPS; k++) if (!emit(addCalendarDays(first, k * interval))) break
  } else if (rule.freq === 'weekly') {
    const days = [...new Set(rule.byWeekday?.length ? rule.byWeekday : [first.weekday])].sort(
      (a, b) => ((a + 6) % 7) - ((b + 6) % 7),
    )
    const monday = addCalendarDays(first, -((first.weekday + 6) % 7))
    outer: for (let w = 0; w < MAX_STEPS; w++) {
      for (const wd of days) {
        if (!emit(addCalendarDays(monday, w * interval * 7 + ((wd + 6) % 7)))) break outer
      }
    }
  } else {
    for (let k = 0; k < MAX_STEPS; k++) {
      const total = first.month - 1 + k * interval
      const year = first.year + Math.floor(total / 12)
      const month = (total % 12) + 1
      if (first.day > daysInMonth(year, month)) continue
      if (!emit({ year, month, day: first.day })) break
    }
  }
  return out
}

/** Every event and occurrence that overlaps a range, sorted by start. */
export function eventsInRange<E extends SchedulerEvent>(
  events: readonly E[],
  range: TimeRange,
): E[] {
  return events
    .flatMap((e) => expandRecurrence(e, range))
    .sort((a, b) => a.start.getTime() - b.start.getTime())
}
