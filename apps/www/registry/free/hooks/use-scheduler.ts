'use client'

import * as React from 'react'

import {
  addCalendarDays,
  conflictsWith,
  eventsInRange,
  findConflicts,
  fromZonedTime,
  localTimeZone,
  startOfDay,
  startOfWeek,
  toZonedParts,
  type Resource,
  type SchedulerEvent,
  type TimeRange,
} from '@/lib/scheduler'

export type SchedulerView = 'day' | 'week' | 'month' | 'days'

export interface UseSchedulerOptions<E extends SchedulerEvent = SchedulerEvent> {
  resources: Resource[]
  /** Controlled events. Pair with `onEventsChange`. */
  events?: E[]
  /** Starting events when the hook keeps them itself. */
  defaultEvents?: E[]
  onEventsChange?: (events: E[]) => void
  /** Controlled view. */
  view?: SchedulerView
  defaultView?: SchedulerView
  onViewChange?: (view: SchedulerView) => void
  /** The date the view opens on. Default: today. */
  defaultDate?: Date
  /** How many days the 'days' view shows. Default 3. */
  days?: number
  /** Time zone the calendar is drawn in. Default: the viewer's. */
  timeZone?: string
  /** 0 for Sunday, 1 for Monday (default). */
  weekStartsOn?: number
  /** Set to false to refuse moves, resizes and adds that would clash. Default true. */
  allowConflicts?: boolean
  /** Locale for `title`. Default: the browser's. */
  locale?: string
}

export interface UseScheduler<E extends SchedulerEvent = SchedulerEvent> {
  resources: Resource[]
  /** Every event and occurrence in the visible range, sorted by start. */
  events: E[]
  /** The events of one resource in the visible range. */
  eventsFor: (resourceId: string) => E[]
  /** Ids of visible events that clash with another one on the same resource. */
  conflictIds: ReadonlySet<string>
  range: TimeRange
  /** Midnight of each visible day. */
  days: Date[]
  view: SchedulerView
  setView: (view: SchedulerView) => void
  date: Date
  goTo: (date: Date) => void
  next: () => void
  previous: () => void
  today: () => void
  /** The visible range as text, such as "14 – 20 Dec 2026". */
  title: string
  timeZone: string
  /** Moves an event, keeping its length. Moving an occurrence moves its whole series. False if refused. */
  moveEvent: (id: string, to: { start: Date; resourceId?: string }) => boolean
  resizeEvent: (id: string, end: Date) => boolean
  addEvent: (event: E) => boolean
  updateEvent: (id: string, patch: Partial<E>) => boolean
  removeEvent: (id: string) => void
  /** What an event would clash with, among the stored events. */
  conflictsFor: (event: SchedulerEvent) => E[]
  /** The stored event for an id. An occurrence id (`standup@2026-12-16`) gives its series. */
  getEvent: (id: string) => E | undefined
}

const baseId = (id: string) => id.split('@')[0]!

/** Headless state for a scheduler: the visible range, navigation, events with repeats expanded, and conflicts. */
export function useScheduler<E extends SchedulerEvent = SchedulerEvent>(
  options: UseSchedulerOptions<E>,
): UseScheduler<E> {
  const {
    resources,
    events: controlled,
    defaultEvents,
    onEventsChange,
    view: viewProp,
    defaultView = 'week',
    onViewChange,
    defaultDate,
    days: dayCount = 3,
    timeZone = localTimeZone(),
    weekStartsOn = 1,
    allowConflicts = true,
    locale,
  } = options
  const [own, setOwn] = React.useState<E[]>(defaultEvents ?? [])
  const stored = controlled ?? own
  const [viewState, setViewState] = React.useState<SchedulerView>(defaultView)
  const view = viewProp ?? viewState
  const [date, setDate] = React.useState(() => defaultDate ?? new Date())

  const range = React.useMemo<TimeRange>(() => {
    const p = toZonedParts(date, timeZone)
    const at = (day: { year: number; month: number; day: number }) =>
      fromZonedTime({ ...day, hour: 0, minute: 0 }, timeZone)
    if (view === 'day') return { start: startOfDay(date, timeZone), end: at(addCalendarDays(p, 1)) }
    if (view === 'days')
      return { start: startOfDay(date, timeZone), end: at(addCalendarDays(p, dayCount)) }
    if (view === 'month') {
      const nextMonth =
        p.month === 12 ? { year: p.year + 1, month: 1 } : { year: p.year, month: p.month + 1 }
      return {
        start: at({ year: p.year, month: p.month, day: 1 }),
        end: at({ ...nextMonth, day: 1 }),
      }
    }
    const start = startOfWeek(date, { timeZone, weekStartsOn })
    return { start, end: at(addCalendarDays(toZonedParts(start, timeZone), 7)) }
  }, [date, view, dayCount, timeZone, weekStartsOn])

  const days = React.useMemo(() => {
    const out: Date[] = []
    let p = toZonedParts(range.start, timeZone)
    for (let i = 0; i < 62; i++) {
      const midnight = fromZonedTime({ ...p, hour: 0, minute: 0 }, timeZone)
      if (midnight >= range.end) break
      out.push(midnight)
      p = { ...p, ...addCalendarDays(p, 1) }
    }
    return out
  }, [range, timeZone])

  const visible = React.useMemo(() => eventsInRange(stored, range), [stored, range])
  const byResource = React.useMemo(() => {
    const map = new Map<string, E[]>()
    for (const e of visible) {
      const list = map.get(e.resourceId)
      if (list) list.push(e)
      else map.set(e.resourceId, [e])
    }
    return map
  }, [visible])
  const conflictIds = React.useMemo(() => {
    const ids = new Set<string>()
    for (const c of findConflicts(visible)) {
      ids.add(c.a.id)
      ids.add(c.b.id)
    }
    return ids
  }, [visible])

  const commit = (next: E[]) => {
    if (controlled === undefined) setOwn(next)
    onEventsChange?.(next)
  }

  const conflictsFor = (event: SchedulerEvent) => {
    const others = eventsInRange(stored, event).filter((e) => baseId(e.id) !== baseId(event.id))
    return conflictsWith(event, others)
  }

  const replace = (
    id: string,
    make: (event: E) => E,
    check: (event: E) => SchedulerEvent,
  ): boolean => {
    const target = stored.find((e) => e.id === baseId(id))
    if (!target) return false
    const next = make(target)
    if (!allowConflicts && conflictsFor(check(next)).length > 0) return false
    commit(stored.map((e) => (e === target ? next : e)))
    return true
  }

  const occurrence = (id: string) => visible.find((e) => e.id === id)

  const step = (direction: 1 | -1) => {
    const p = toZonedParts(date, timeZone)
    const amount = view === 'day' ? 1 : view === 'days' ? dayCount : view === 'week' ? 7 : 0
    if (amount) {
      setDate(
        fromZonedTime({ ...addCalendarDays(p, direction * amount), hour: 12, minute: 0 }, timeZone),
      )
    } else {
      const total = p.month - 1 + direction
      const year = p.year + Math.floor(total / 12)
      const month = (((total % 12) + 12) % 12) + 1
      setDate(fromZonedTime({ year, month, day: 1, hour: 12, minute: 0 }, timeZone))
    }
  }

  const title = React.useMemo(() => {
    const fmt = new Intl.DateTimeFormat(locale, {
      timeZone,
      day: view === 'month' ? undefined : 'numeric',
      month: view === 'month' ? 'long' : 'short',
      year: 'numeric',
    })
    const last = new Date(range.end.getTime() - 1)
    return days.length <= 1 || view === 'month'
      ? fmt.format(range.start)
      : fmt.formatRange(range.start, last)
  }, [locale, timeZone, view, range, days.length])

  return {
    resources,
    events: visible,
    eventsFor: (resourceId) => byResource.get(resourceId) ?? [],
    conflictIds,
    range,
    days,
    view,
    setView: (v) => {
      if (viewProp === undefined) setViewState(v)
      onViewChange?.(v)
    },
    date,
    goTo: setDate,
    next: () => step(1),
    previous: () => step(-1),
    today: () => setDate(new Date()),
    title,
    timeZone,
    moveEvent: (id, to) => {
      const shown = occurrence(id) ?? stored.find((e) => e.id === id)
      if (!shown) return false
      const delta = to.start.getTime() - shown.start.getTime()
      const move = (e: E): E => ({
        ...e,
        resourceId: to.resourceId ?? e.resourceId,
        start: new Date(e.start.getTime() + delta),
        end: new Date(e.end.getTime() + delta),
      })
      return replace(id, move, () => move(shown))
    },
    resizeEvent: (id, end) => {
      const shown = occurrence(id) ?? stored.find((e) => e.id === id)
      if (!shown || end <= shown.start) return false
      const delta = end.getTime() - shown.end.getTime()
      const resize = (e: E): E => ({ ...e, end: new Date(e.end.getTime() + delta) })
      return replace(id, resize, () => resize(shown))
    },
    addEvent: (event) => {
      if (!allowConflicts && conflictsFor(event).length > 0) return false
      commit([...stored, event])
      return true
    },
    updateEvent: (id, patch) =>
      replace(
        id,
        (e) => ({ ...e, ...patch }),
        (e) => e,
      ),
    removeEvent: (id) => commit(stored.filter((e) => e.id !== baseId(id))),
    conflictsFor,
    getEvent: (id) => stored.find((e) => e.id === baseId(id)),
  }
}
