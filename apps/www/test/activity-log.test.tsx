import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { ActivityLog, type ActivityEntry } from '@/components/activity-log'

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never
})
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(Date.UTC(2026, 11, 12, 15, 0)))
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const at = (day: number, hour: number) => new Date(Date.UTC(2026, 11, day, hour, 0))
const ada = { name: 'Ada Lovelace' }

const entries: ActivityEntry[] = [
  { id: '1', actor: ada, action: 'created', target: 'Invoice #12', time: at(8, 9) },
  {
    id: '2',
    actor: { name: 'Grace Hopper' },
    action: 'changed',
    target: 'Invoice #12',
    time: at(11, 10),
    changes: [{ label: 'Status', before: 'Draft', after: 'Sent' }],
  },
  {
    id: '3',
    actor: ada,
    action: 'commented on',
    target: 'Invoice #12',
    time: at(12, 14),
    comment: 'Customer asked for net 60.',
  },
  { id: '4', action: 'Invoice #12 was paid', time: at(12, 12) },
]

const headings = () => screen.getAllByRole('heading').map((h) => h.textContent)

describe('ActivityLog', () => {
  it('groups by day, newest first, with Today and Yesterday', () => {
    render(<ActivityLog entries={entries} timeZone="UTC" locale="en-US" />)
    expect(headings()).toEqual(['Today', 'Yesterday', 'Tuesday, December 8'])
    const today = screen.getByRole('list', { name: 'Today' })
    expect(
      within(today)
        .getAllByRole('listitem')
        .map((li) => li.dataset.id),
    ).toEqual(['3', '4'])
  })

  it('shows the actor, action, target, initials and time', () => {
    render(<ActivityLog entries={entries.slice(0, 1)} timeZone="UTC" locale="en-US" />)
    const item = screen.getByRole('listitem')
    expect(item.textContent).toContain('Ada Lovelace created Invoice #12')
    expect(within(item).getByText('AL')).toBeTruthy()
    expect(item.querySelector('time')!.getAttribute('dateTime')).toBe(at(8, 9).toISOString())
  })

  it('system entries, changes and comments', () => {
    const { container } = render(<ActivityLog entries={entries} timeZone="UTC" locale="en-US" />)
    expect(screen.getByText('Invoice #12 was paid')).toBeTruthy()
    expect(container.querySelector('del')!.textContent).toBe('Draft')
    expect(container.querySelector('ins')!.textContent).toBe('Sent')
    expect(screen.getByText('Customer asked for net 60.')).toBeTruthy()
  })

  it('collapseAfter hides the rest of a long day behind a button', () => {
    const many = Array.from({ length: 5 }, (_, i) => ({
      id: String(i),
      actor: ada,
      action: `edit ${i}`,
      time: at(12, 10 + i),
    }))
    render(<ActivityLog entries={many} collapseAfter={2} timeZone="UTC" locale="en-US" />)
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'Show 3 more' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(5)
    fireEvent.click(screen.getByRole('button', { name: 'Show less' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('groupBy none, oldest first, variant and density', () => {
    const { container } = render(
      <ActivityLog
        entries={entries}
        groupBy="none"
        order="oldest"
        variant="list"
        density="compact"
        timeZone="UTC"
        locale="en-US"
      />,
    )
    expect(screen.queryAllByRole('heading')).toHaveLength(0)
    expect(screen.getAllByRole('listitem').map((li) => li.dataset.id)).toEqual(['1', '2', '4', '3'])
    const root = container.querySelector('[data-slot="activity-log"]')!
    expect(root.getAttribute('data-variant')).toBe('list')
    expect(root.getAttribute('data-density')).toBe('compact')
  })

  it('empty state and custom labels', () => {
    const { unmount } = render(<ActivityLog entries={[]} />)
    expect(screen.getByText('No activity yet.')).toBeTruthy()
    unmount()
    render(
      <ActivityLog
        entries={entries}
        timeZone="UTC"
        locale="en-US"
        labels={{ today: 'Aujourd’hui', yesterday: 'Hier' }}
      />,
    )
    expect(headings().slice(0, 2)).toEqual(['Aujourd’hui', 'Hier'])
  })
})
