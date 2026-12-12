import type { TimeRange } from './types'

export const MINUTE = 60_000
export const DAY = 86_400_000

export const addMinutes = (date: Date, minutes: number) =>
  new Date(date.getTime() + minutes * MINUTE)

export const differenceInMinutes = (later: Date, earlier: Date) =>
  Math.round((later.getTime() - earlier.getTime()) / MINUTE)

/** True when two ranges share time. Ranges that only touch (one ends as the other starts) don't. */
export const overlaps = (aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) =>
  aStart.getTime() < bEnd.getTime() && bStart.getTime() < aEnd.getTime()

export const rangesOverlap = (a: TimeRange, b: TimeRange) =>
  overlaps(a.start, a.end, b.start, b.end)

/** Rounds to a step of minutes: to the nearest (default), down, or up. */
export function snapTo(
  date: Date,
  stepMinutes: number,
  mode: 'round' | 'floor' | 'ceil' = 'round',
): Date {
  const step = stepMinutes * MINUTE
  const fn = mode === 'floor' ? Math.floor : mode === 'ceil' ? Math.ceil : Math.round
  return new Date(fn(date.getTime() / step) * step)
}
