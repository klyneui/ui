import { act, renderHook } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'

import { useScheduler, type UseSchedulerOptions } from '@/hooks/use-scheduler'
import type { Resource, SchedulerEvent } from '@/lib/scheduler'

const resources: Resource[] = [
  { id: 'alice', name: 'Alice' },
  { id: 'bob', name: 'Bob' },
]

const d = (iso: string) => new Date(iso)

const start: SchedulerEvent[] = [
  {
    id: 'e1',
    resourceId: 'alice',
    start: d('2026-12-14T09:00Z'),
    end: d('2026-12-14T10:00Z'),
    title: 'Shift',
  },
  {
    id: 'e2',
    resourceId: 'alice',
    start: d('2026-12-14T09:30Z'),
    end: d('2026-12-14T11:00Z'),
    title: 'Clash',
  },
  {
    id: 'standup',
    resourceId: 'bob',
    start: d('2026-12-14T08:45Z'),
    end: d('2026-12-14T09:00Z'),
    timeZone: 'UTC',
    recurrence: { freq: 'daily', count: 10 },
  },
  { id: 'later', resourceId: 'bob', start: d('2027-01-20T09:00Z'), end: d('2027-01-20T10:00Z') },
]

function setup(extra: Partial<UseSchedulerOptions> = {}) {
  const onEventsChange = vi.fn()
  const hook = renderHook(() => {
    const [events, setEvents] = React.useState(start)
    return useScheduler({
      resources,
      events,
      onEventsChange: (next) => {
        setEvents(next)
        onEventsChange(next)
      },
      defaultDate: d('2026-12-16T12:00Z'),
      timeZone: 'UTC',
      ...extra,
    })
  })
  return { ...hook, onEventsChange }
}

describe('useScheduler', () => {
  it('shows the week around the date, Monday first', () => {
    const { result } = setup()
    expect(result.current.range.start.toISOString()).toBe('2026-12-14T00:00:00.000Z')
    expect(result.current.range.end.toISOString()).toBe('2026-12-21T00:00:00.000Z')
    expect(result.current.days).toHaveLength(7)
  })

  it('expands repeating events inside the range only', () => {
    const { result } = setup()
    const ids = result.current.events.map((e) => e.id)
    expect(ids.filter((id) => id.startsWith('standup@'))).toHaveLength(7)
    expect(ids).not.toContain('later')
    expect(result.current.eventsFor('alice').map((e) => e.id)).toEqual(['e1', 'e2'])
  })

  it('flags conflicts', () => {
    const { result } = setup()
    expect([...result.current.conflictIds].sort()).toEqual(['e1', 'e2'])
  })

  it('moves between periods and back to today', () => {
    const { result } = setup({ view: 'day' })
    expect(result.current.range.start.toISOString()).toBe('2026-12-16T00:00:00.000Z')
    act(() => result.current.next())
    expect(result.current.range.start.toISOString()).toBe('2026-12-17T00:00:00.000Z')
    act(() => result.current.previous())
    act(() => result.current.previous())
    expect(result.current.range.start.toISOString()).toBe('2026-12-15T00:00:00.000Z')
    act(() => result.current.goTo(d('2027-01-20T10:00Z')))
    expect(result.current.events.map((e) => e.id)).toEqual(['later'])
  })

  it('switches view and supports a custom number of days', () => {
    const { result } = setup()
    act(() => result.current.setView('month'))
    expect(result.current.range.start.toISOString()).toBe('2026-12-01T00:00:00.000Z')
    expect(result.current.range.end.toISOString()).toBe('2027-01-01T00:00:00.000Z')
    const custom = setup({ view: 'days', days: 3 })
    expect(custom.result.current.days).toHaveLength(3)
    expect(custom.result.current.range.start.toISOString()).toBe('2026-12-16T00:00:00.000Z')
  })

  it('moves an event keeping its length, to another resource', () => {
    const { result, onEventsChange } = setup()
    act(() => result.current.moveEvent('e1', { start: d('2026-12-15T13:00Z'), resourceId: 'bob' }))
    const moved = onEventsChange.mock.calls[0]![0].find((e: SchedulerEvent) => e.id === 'e1')
    expect(moved).toMatchObject({
      resourceId: 'bob',
      start: d('2026-12-15T13:00Z'),
      end: d('2026-12-15T14:00Z'),
    })
  })

  it('resizes, adds and removes events', () => {
    const { result } = setup()
    act(() => result.current.resizeEvent('e2', d('2026-12-14T12:00Z')))
    expect(result.current.eventsFor('alice').find((e) => e.id === 'e2')!.end).toEqual(
      d('2026-12-14T12:00Z'),
    )
    act(() =>
      result.current.addEvent({
        id: 'n',
        resourceId: 'bob',
        start: d('2026-12-17T10:00Z'),
        end: d('2026-12-17T11:00Z'),
      }),
    )
    expect(result.current.eventsFor('bob').map((e) => e.id)).toContain('n')
    act(() => result.current.removeEvent('n'))
    expect(result.current.eventsFor('bob').map((e) => e.id)).not.toContain('n')
  })

  it('moving one occurrence of a repeat moves the whole series by the same amount', () => {
    const { result, onEventsChange } = setup()
    act(() => result.current.moveEvent('standup@2026-12-16', { start: d('2026-12-16T09:45Z') }))
    const series = onEventsChange.mock.calls[0]![0].find((e: SchedulerEvent) => e.id === 'standup')
    expect(series.start).toEqual(d('2026-12-14T09:45Z'))
    expect(result.current.getEvent('standup@2026-12-18')!.start).toEqual(d('2026-12-14T09:45Z'))
  })

  it('refuses a change that would clash when asked to', () => {
    const { result, onEventsChange } = setup({ allowConflicts: false })
    let ok = true
    act(() => {
      ok = result.current.moveEvent('e1', { start: d('2026-12-14T08:50Z'), resourceId: 'bob' })
    })
    expect(ok).toBe(false)
    expect(onEventsChange).not.toHaveBeenCalled()
  })

  it('works without controlled events', () => {
    const { result } = renderHook(() =>
      useScheduler({
        resources,
        defaultEvents: start,
        defaultDate: d('2026-12-16T12:00Z'),
        timeZone: 'UTC',
      }),
    )
    act(() => result.current.removeEvent('e2'))
    expect(result.current.conflictIds.size).toBe(0)
  })

  it('labels the range', () => {
    const { result } = setup({ locale: 'en-GB' })
    expect(result.current.title.replace(/\s/g, ' ')).toBe('14 – 20 Dec 2026')
  })
})
