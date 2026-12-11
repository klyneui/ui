'use client'

import * as React from 'react'
import { cn } from 'cn'

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Each unit applies below `below`, and its text changes every `step` milliseconds. */
const UNITS: { unit: Intl.RelativeTimeFormatUnit; below: number; step: number }[] = [
  { unit: 'second', below: MINUTE, step: 10 * SECOND },
  { unit: 'minute', below: HOUR, step: MINUTE },
  { unit: 'hour', below: DAY, step: HOUR },
  { unit: 'day', below: 7 * DAY, step: DAY },
  { unit: 'week', below: 30 * DAY, step: 7 * DAY },
  { unit: 'month', below: 365 * DAY, step: 30 * DAY },
  { unit: 'year', below: Infinity, step: 365 * DAY },
]

/** Under this, the text is "now". */
const NOW = 10 * SECOND

function unitFor(abs: number) {
  return UNITS.find((u) => abs < u.below)!
}

/**
 * The unit and count shown for a future difference. Future times round to the nearest unit, so
 * 1.99 days reads "in 2 days", and a count that fills the next unit moves up to it: 23.6 hours
 * reads "tomorrow", not "in 24 hours". Past times round down instead, so "1 minute ago" never
 * appears before a full minute has passed.
 */
function futureUnit(abs: number) {
  let index = UNITS.findIndex((u) => abs < u.below)
  let count = Math.round(abs / UNITS[index].step)
  if (count * UNITS[index].step >= UNITS[index].below) {
    index += 1
    count = Math.max(1, Math.round(abs / UNITS[index].step))
  }
  return { index, count }
}

/** The smallest future difference that still shows `count` of `UNITS[index]`. */
function futureLow(index: number, count: number) {
  const { step } = UNITS[index]
  if (index === 0) return Math.max((count - 0.5) * step, NOW)
  // Just below this unit, the smaller one may already round up into it.
  const lower = UNITS[index - 1].below
  const prevStep = UNITS[index - 1].step
  const promoted = (Math.ceil(lower / prevStep) - 0.5) * prevStep
  return Math.max((count - 0.5) * step, Math.min(lower, promoted))
}

/** `null`, NaN or Infinity keep the text relative; a negative cut-off counts as 0. */
function cutoffMs(cutoffDays: number | null) {
  return cutoffDays === null || !Number.isFinite(cutoffDays)
    ? Infinity
    : Math.max(0, cutoffDays) * DAY
}

// Intl constructors are slow next to formatting, and every tick re-formats every instance, so
// formatters are cached by locale and options.
const relativeFormats = new Map<string, Intl.RelativeTimeFormat>()
const dateFormats = new Map<string, Intl.DateTimeFormat>()

function relativeFormat(locale: string | undefined) {
  const key = locale ?? ''
  let format = relativeFormats.get(key)
  if (!format) {
    format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
    relativeFormats.set(key, format)
  }
  return format
}

function dateFormat(locale: string | undefined, options: Intl.DateTimeFormatOptions) {
  const key = `${locale ?? ''}|${JSON.stringify(options)}`
  let format = dateFormats.get(key)
  if (!format) {
    format = new Intl.DateTimeFormat(locale, options)
    dateFormats.set(key, format)
  }
  return format
}

/** The calendar year of `ms` in `timeZone` (the browser's when undefined). */
function yearIn(ms: number, timeZone: string | undefined) {
  const parts = dateFormat('en-US', { year: 'numeric', timeZone }).formatToParts(ms)
  return Number(parts.find((p) => p.type === 'year')!.value)
}

/** How far `timeZone`'s wall clock is ahead of UTC at `ms`. */
function zoneOffset(ms: number, timeZone: string | undefined) {
  const parts = dateFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(ms)
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value)
  const wall = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'))
  return wall + get('second') * SECOND - (ms - (ms % SECOND))
}

/** The instant `year` begins in `timeZone`. */
function startOfYear(year: number, timeZone: string | undefined) {
  const wall = Date.UTC(year, 0, 1)
  const guess = wall - zoneOffset(wall, timeZone)
  return wall - zoneOffset(guess, timeZone)
}

/**
 * "3 minutes ago", "in 2 days", or the date once the difference reaches `cutoffDays`
 * (default 7; `null` keeps it relative). `timeZone` sets the calendar used for that date.
 */
export function formatRelative(
  date: Date,
  now: number,
  locale?: string,
  cutoffDays: number | null = 7,
  timeZone?: string,
): string {
  const diff = date.getTime() - now
  const abs = Math.abs(diff)
  if (abs >= cutoffMs(cutoffDays)) {
    const sameYear = yearIn(date.getTime(), timeZone) === yearIn(now, timeZone)
    return dateFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: sameYear ? undefined : 'numeric',
      timeZone,
    }).format(date)
  }
  const rtf = relativeFormat(locale)
  if (abs < NOW) return rtf.format(0, 'second')
  if (diff > 0) {
    const { index, count } = futureUnit(abs)
    const { unit, step } = UNITS[index]
    // Seconds move in steps of 10; every other unit counts whole units.
    return rtf.format(unit === 'second' ? (count * step) / SECOND : count, unit)
  }
  const { unit, step } = unitFor(abs)
  const value = Math.trunc(abs / step) * (unit === 'second' ? step / SECOND : 1)
  return rtf.format(-value, unit)
}

/** Milliseconds until `formatRelative` would return different text; `Infinity` if never. */
export function nextUpdateIn(
  date: Date,
  now: number,
  cutoffDays: number | null = 7,
  timeZone?: string,
): number {
  const diff = date.getTime() - now
  const abs = Math.abs(diff)
  const cutoff = cutoffMs(cutoffDays)

  if (abs >= cutoff) {
    // Showing a date: it changes when a future date comes within the cut-off, or at New Year,
    // when the year appears ("Dec 3, 2026") or disappears ("Jan 5").
    const dateYear = yearIn(date.getTime(), timeZone)
    const nowYear = yearIn(now, timeZone)
    const newYear =
      dateYear === nowYear
        ? startOfYear(nowYear + 1, timeZone) - now
        : dateYear > nowYear
          ? startOfYear(dateYear, timeZone) - now
          : Infinity
    return Math.min(diff > 0 ? abs - cutoff + 1 : Infinity, newYear)
  }

  if (diff <= 0) {
    // Past: the difference grows, so wait for the next step, the next unit or the cut-off.
    if (abs < NOW) return Math.min(NOW, cutoff) - abs
    const { below, step } = unitFor(abs)
    const next = (Math.floor(abs / step) + 1) * step
    return Math.min(next, below, cutoff) - abs
  }

  // Future: the difference shrinks, so wait until it drops below the lowest value that still
  // rounds to the same text.
  if (abs < NOW) return abs + NOW
  const { index, count } = futureUnit(abs)
  return abs - Math.ceil(futureLow(index, count)) + 1
}

// One clock for every mounted instance: a single timer fires when the soonest text change is
// due, and it stops while the tab is hidden.
interface ClockSubscriber {
  notify: () => void
  delay: (now: number) => number
}

const subscribers = new Set<ClockSubscriber>()
let timer: ReturnType<typeof setTimeout> | undefined
// setTimeout overflows above about 24.8 days; longer waits just tick and reschedule.
const MAX_DELAY = 2_147_483_647

function schedule() {
  clearTimeout(timer)
  timer = undefined
  if (subscribers.size === 0 || document.hidden) return
  const now = Date.now()
  let soonest = Infinity
  for (const subscriber of subscribers) {
    // A NaN delay from one instance must not stop every other clock.
    const delay = subscriber.delay(now)
    if (delay >= 0 && delay < soonest) soonest = delay
  }
  if (!Number.isFinite(soonest)) return
  timer = setTimeout(tick, Math.min(Math.max(soonest, 0), MAX_DELAY))
}

function tick() {
  for (const subscriber of subscribers) subscriber.notify()
  schedule()
}

function onVisibilityChange() {
  if (document.hidden) schedule()
  else tick()
}

function subscribeClock(subscriber: ClockSubscriber) {
  if (subscribers.size === 0) document.addEventListener('visibilitychange', onVisibilityChange)
  subscribers.add(subscriber)
  schedule()
  return () => {
    subscribers.delete(subscriber)
    if (subscribers.size === 0) {
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
    schedule()
  }
}

export interface RelativeTimeProps {
  date: Date | string | number
  /** Default: the browser's. */
  locale?: string
  /** Dates at least this many days away show the date instead. Default 7; `null` stays relative. */
  cutoffDays?: number | null
  /** Format of the exact time in the tooltip. Default `{ dateStyle: 'full', timeStyle: 'short' }`. */
  format?: Intl.DateTimeFormatOptions
  /** Put the time in the tab order so keyboard users can open the tooltip. Default true. */
  focusable?: boolean
  className?: string
}

const DEFAULT_FORMAT: Intl.DateTimeFormatOptions = { dateStyle: 'full', timeStyle: 'short' }
// Before hydration finishes, the server and the browser may differ in clock, language and time
// zone, so this text is in UTC and says so; React keeps the server's text while hydrating.
const SERVER_FORMAT: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'UTC',
  timeZoneName: 'short',
}
const noop = () => {}

/**
 * "3 minutes ago" that keeps itself up to date, with the exact time on hover or focus. On the
 * server, and while hydrating, it shows the exact time, so server and browser never disagree.
 */
export function RelativeTime({
  date,
  locale,
  cutoffDays = 7,
  format = DEFAULT_FORMAT,
  focusable = true,
  className,
}: RelativeTimeProps) {
  const timeZone = format.timeZone
  const time = date instanceof Date ? date.getTime() : new Date(date).getTime()
  const valid = Number.isFinite(time)

  const subscribe = React.useCallback(
    (notify: () => void) =>
      valid
        ? subscribeClock({
            notify,
            delay: (now) => nextUpdateIn(new Date(time), now, cutoffDays, timeZone),
          })
        : noop,
    [valid, time, cutoffDays, timeZone],
  )
  // The snapshot is the text itself, so an instance re-renders only when its text changes.
  const relative = React.useSyncExternalStore(
    subscribe,
    () => (valid ? formatRelative(new Date(time), Date.now(), locale, cutoffDays, timeZone) : null),
    () => null,
  )

  if (!valid) return <span className={cn('text-muted-foreground', className)}>—</span>

  const exact = dateFormat(locale, format).format(time)
  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <time
            dateTime={new Date(time).toISOString()}
            tabIndex={focusable ? 0 : undefined}
            suppressHydrationWarning
            className={className}
          >
            {relative ?? dateFormat(locale, SERVER_FORMAT).format(time)}
          </time>
        </TooltipTrigger>
        <TooltipContent>{exact}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
