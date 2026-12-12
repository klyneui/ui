import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { SchedulerTimeline, timelineGeometry } from '@/components/scheduler-timeline'
import type { Resource, SchedulerEvent } from '@/lib/scheduler'

const d = (iso: string) => new Date(iso)
const day = { start: d('2026-12-14T00:00Z'), end: d('2026-12-15T00:00Z') }

const resources: Resource[] = [
  { id: 'alice', name: 'Alice', group: 'Front desk' },
  { id: 'bob', name: 'Bob', group: 'Kitchen' },
  { id: 'cara', name: 'Cara', group: 'Front desk' },
]

const events: SchedulerEvent[] = [
  {
    id: 'e1',
    resourceId: 'alice',
    start: d('2026-12-14T09:00Z'),
    end: d('2026-12-14T10:00Z'),
    title: 'Morning shift',
  },
  {
    id: 'e2',
    resourceId: 'alice',
    start: d('2026-12-14T09:30Z'),
    end: d('2026-12-14T11:00Z'),
    title: 'Training',
  },
  {
    id: 'e3',
    resourceId: 'bob',
    start: d('2026-12-14T06:00Z'),
    end: d('2026-12-14T07:00Z'),
    title: 'Early prep',
  },
]

afterEach(cleanup)

describe('timelineGeometry', () => {
  it('maps times to pixels and back, skipping hidden hours', () => {
    const g = timelineGeometry({
      range: { start: day.start, end: d('2026-12-16T00:00Z') },
      timeZone: 'UTC',
      dayStart: 8,
      dayEnd: 18,
      hourWidth: 50,
    })
    expect(g.width).toBe(1000)
    expect(g.x(d('2026-12-14T08:00Z'))).toBe(0)
    expect(g.x(d('2026-12-14T09:30Z'))).toBe(75)
    expect(g.x(d('2026-12-14T20:00Z'))).toBe(500)
    expect(g.x(d('2026-12-15T09:00Z'))).toBe(550)
    expect(g.time(550).toISOString()).toBe('2026-12-15T09:00:00.000Z')
  })
})

describe('SchedulerTimeline', () => {
  it('lists resources and events with their times', () => {
    render(
      <SchedulerTimeline
        resources={resources}
        events={events}
        range={day}
        timeZone="UTC"
        locale="en-GB"
      />,
    )
    expect(screen.getByText('Alice')).toBeTruthy()
    expect(screen.getByLabelText('Morning shift, 09:00 – 10:00')).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Schedule' })).toBeTruthy()
  })

  it('marks clashes', () => {
    render(
      <SchedulerTimeline
        resources={resources}
        events={events}
        range={day}
        timeZone="UTC"
        locale="en-GB"
        conflictIds={new Set(['e1', 'e2'])}
      />,
    )
    expect(
      screen.getByLabelText('Training, 09:30 – 11:00, clashes with another booking'),
    ).toBeTruthy()
  })

  it('reports clicks on events and empty time', () => {
    const onEventClick = vi.fn()
    const onSlotClick = vi.fn()
    render(
      <SchedulerTimeline
        resources={resources}
        events={events}
        range={day}
        timeZone="UTC"
        locale="en-GB"
        hourWidth={48}
        onEventClick={onEventClick}
        onSlotClick={onSlotClick}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: /Morning shift/ }))
    expect(onEventClick).toHaveBeenCalledWith(events[0])
    fireEvent.click(screen.getByTestId('timeline-row-bob'), { clientX: 48 * 13 + 10 })
    expect(onSlotClick).toHaveBeenCalledWith('bob', d('2026-12-14T13:00Z'))
  })

  it('hides events outside the visible hours', () => {
    render(
      <SchedulerTimeline
        resources={resources}
        events={events}
        range={day}
        timeZone="UTC"
        dayStart={8}
        dayEnd={18}
      />,
    )
    expect(screen.queryByText('Early prep')).toBeNull()
  })

  it('groups resources under headings', () => {
    render(
      <SchedulerTimeline
        resources={resources}
        events={events}
        range={day}
        timeZone="UTC"
        groupBy="group"
      />,
    )
    const headings = screen.getAllByRole('heading').map((h) => h.textContent)
    expect(headings).toEqual(['Front desk', 'Kitchen'])
  })

  it('renders custom event content', () => {
    render(
      <SchedulerTimeline
        resources={resources}
        events={events}
        range={day}
        timeZone="UTC"
        renderEvent={(e) => <strong>{e.title?.toUpperCase()}</strong>}
      />,
    )
    expect(screen.getByText('MORNING SHIFT')).toBeTruthy()
  })

  it('shows an empty state without resources', () => {
    render(<SchedulerTimeline resources={[]} events={[]} range={day} timeZone="UTC" />)
    expect(screen.getByText('No resources yet.')).toBeTruthy()
  })
})
