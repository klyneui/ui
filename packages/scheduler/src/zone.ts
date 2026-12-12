import { DAY, MINUTE } from './time'

export interface ZonedParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second?: number
  /** 0 = Sunday … 6 = Saturday. */
  weekday?: number
}

/** The viewer's own time zone. */
export const localTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

const formatters = new Map<string, Intl.DateTimeFormat>()
const formatterFor = (timeZone: string) => {
  let f = formatters.get(timeZone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      weekday: 'short',
    })
    formatters.set(timeZone, f)
  }
  return f
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** The wall-clock date and time of an instant in a time zone. */
export function toZonedParts(date: Date, timeZone = localTimeZone()): Required<ZonedParts> {
  const parts: Record<string, string> = {}
  for (const p of formatterFor(timeZone).formatToParts(date)) parts[p.type] = p.value
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
    second: Number(parts.second),
    weekday: WEEKDAYS.indexOf(parts.weekday!),
  }
}

/** Minutes the zone is ahead of UTC at an instant. */
export function zoneOffset(date: Date, timeZone = localTimeZone()): number {
  const p = toZonedParts(date, timeZone)
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / MINUTE)
}

/**
 * The instant a wall-clock time happens in a time zone. A time skipped by a DST change (such as
 * 01:30 when clocks jump from 01:00 to 02:00) moves forward by the size of the jump.
 */
export function fromZonedTime(parts: ZonedParts, timeZone = localTimeZone()): Date {
  const guess = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second ?? 0,
  )
  const first = zoneOffset(new Date(guess), timeZone)
  let time = guess - first * MINUTE
  const second = zoneOffset(new Date(time), timeZone)
  if (second !== first) time = guess - second * MINUTE
  return new Date(time)
}

/** A calendar date shifted by whole days, ignoring time zones (for walking the calendar). */
export function addCalendarDays(parts: { year: number; month: number; day: number }, days: number) {
  const t = new Date(Date.UTC(parts.year, parts.month - 1, parts.day) + days * DAY)
  return {
    year: t.getUTCFullYear(),
    month: t.getUTCMonth() + 1,
    day: t.getUTCDate(),
    weekday: t.getUTCDay(),
  }
}

export const isoDate = (p: { year: number; month: number; day: number }) =>
  `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`

/** Midnight at the start of the day an instant falls on, in a time zone. */
export function startOfDay(date: Date, timeZone = localTimeZone()): Date {
  const p = toZonedParts(date, timeZone)
  return fromZonedTime({ year: p.year, month: p.month, day: p.day, hour: 0, minute: 0 }, timeZone)
}

/** Midnight at the start of the week. `weekStartsOn` is 0 for Sunday, 1 for Monday (default). */
export function startOfWeek(
  date: Date,
  {
    timeZone = localTimeZone(),
    weekStartsOn = 1,
  }: { timeZone?: string; weekStartsOn?: number } = {},
): Date {
  const p = toZonedParts(date, timeZone)
  const back = (p.weekday - weekStartsOn + 7) % 7
  return fromZonedTime({ ...addCalendarDays(p, -back), hour: 0, minute: 0 }, timeZone)
}

/** Formats an instant as it reads in a time zone. */
export function formatInZone(
  date: Date,
  timeZone: string,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' },
  locale?: string,
): string {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(date)
}
