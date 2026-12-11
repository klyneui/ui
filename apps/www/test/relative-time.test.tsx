import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { hydrateRoot } from 'react-dom/client'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { formatRelative, nextUpdateIn, RelativeTime } from '@/components/relative-time'
import RelativeTimeDemo from '@/registry/free/examples/relative-time-demo'

// Radix popper measures with ResizeObserver, which jsdom lacks.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const now = Date.parse('2026-12-11T12:00:00Z')
const S = 1000
const M = 60 * S
const H = 60 * M
const D = 24 * H
const at = (offset: number) => new Date(now + offset)
const fmt = (offset: number, cutoffDays?: number | null) =>
  formatRelative(at(offset), now, 'en-US', cutoffDays)

describe('formatRelative', () => {
  it.each([
    [-5 * S, 'now'],
    [-9 * S, 'now'],
    [-10 * S, '10 seconds ago'],
    [-25 * S, '20 seconds ago'],
    [-90 * S, '1 minute ago'],
    [-3599 * S, '59 minutes ago'],
    [-3600 * S, '1 hour ago'],
    [-25 * H, 'yesterday'],
    [2 * D, 'in 2 days'],
    [-8 * D, 'Dec 3'],
  ])('%i ms → %s', (offset, text) => {
    expect(fmt(offset)).toBe(text)
  })

  it.each([
    [-8 * D, 'last week'],
    [-40 * D, 'last month'],
    [-400 * D, 'last year'],
  ])('without a cut-off, %i ms → %s', (offset, text) => {
    expect(fmt(offset, null)).toBe(text)
  })

  it('adds the year past the cut-off in another year', () => {
    expect(formatRelative(new Date('2025-12-01T12:00:00Z'), now, 'en-US')).toBe('Dec 1, 2025')
  })
})

describe('formatRelative, future dates round to the nearest unit', () => {
  it.each([
    [2 * D - 5, 'in 2 days'],
    [36 * H + 1, 'in 2 days'],
    [36 * H - 1, 'tomorrow'],
    [90 * S, 'in 2 minutes'],
    [89 * S, 'in 1 minute'],
    [59.6 * M, 'in 1 hour'],
    [23.6 * H, 'tomorrow'],
    [55 * S, 'in 1 minute'],
    [14 * S, 'in 10 seconds'],
    [15 * S, 'in 20 seconds'],
    [6.6 * D, 'next week'],
  ])('+%i ms → %s', (offset, text) => {
    expect(fmt(offset)).toBe(text)
  })
})

describe('nextUpdateIn', () => {
  it('waits for the next 10-second step', () => {
    expect(nextUpdateIn(at(-12 * S), now)).toBe(8 * S)
  })
  it('waits for the next minute', () => {
    expect(nextUpdateIn(at(-90 * S), now)).toBe(30 * S)
  })
  it('never updates a date from an earlier year past the cut-off', () => {
    expect(nextUpdateIn(at(-400 * D), now)).toBe(Infinity)
  })
  it('updates when the cut-off turns days into a date', () => {
    expect(nextUpdateIn(at(-6.5 * D), now)).toBe(0.5 * D)
  })
  it('counts down for future dates', () => {
    // "in 2 minutes" turns into "in 1 minute" once less than 1.5 minutes remain.
    expect(nextUpdateIn(at(90 * S), now)).toBe(1)
    expect(nextUpdateIn(at(100 * S), now)).toBe(10 * S + 1)
  })
})

describe('RelativeTime', () => {
  const utc: Intl.DateTimeFormatOptions = { dateStyle: 'full', timeStyle: 'short', timeZone: 'UTC' }

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(now)
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
  })

  const time = () => document.querySelector('time')!

  it('renders a focusable time with the relative text', () => {
    render(<RelativeTime date={at(-90 * S)} locale="en-US" />)
    expect(time().textContent).toBe('1 minute ago')
    expect(time().getAttribute('datetime')).toBe(at(-90 * S).toISOString())
    expect(time().tabIndex).toBe(0)
  })

  it('updates as time passes', () => {
    render(<RelativeTime date={at(-90 * S)} locale="en-US" />)
    act(() => {
      vi.advanceTimersByTime(30 * S)
    })
    expect(time().textContent).toBe('2 minutes ago')
  })

  it('shows the exact time in a tooltip on focus', () => {
    render(<RelativeTime date={at(-90 * S)} locale="en-US" format={utc} />)
    act(() => {
      fireEvent.focus(time())
    })
    expect(screen.getAllByText('Friday, December 11, 2026 at 11:58 AM').length).toBeGreaterThan(0)
  })

  it('shares one timer between instances', () => {
    render(
      <>
        {Array.from({ length: 50 }, (_, i) => (
          <RelativeTime key={i} date={at(-(i + 1) * 15 * S)} locale="en-US" />
        ))}
      </>,
    )
    expect(vi.getTimerCount()).toBe(1)
  })

  it('updates at once when the date changes', () => {
    const { rerender } = render(<RelativeTime date={at(-90 * S)} locale="en-US" />)
    rerender(<RelativeTime date={at(-3 * H)} locale="en-US" />)
    expect(time().textContent).toBe('3 hours ago')
  })

  it('renders a dash for an invalid date', () => {
    const { container } = render(<RelativeTime date="nope" locale="en-US" />)
    expect(container.textContent).toBe('—')
    expect(document.querySelector('time')).toBeNull()
  })

  it('stops while the tab is hidden and catches up when visible', () => {
    render(<RelativeTime date={at(-90 * S)} locale="en-US" />)
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(vi.getTimerCount()).toBe(0)
    vi.setSystemTime(now + 5 * M)
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(time().textContent).toBe('6 minutes ago')
    expect(vi.getTimerCount()).toBe(1)
  })

  it('renders the exact date on the server', () => {
    const html = renderToStaticMarkup(
      <RelativeTime date={at(-90 * S)} locale="en-US" format={utc} />,
    )
    expect(html).toContain('Dec 11, 2026, 11:58 AM UTC')
    expect(html).not.toContain('ago')
  })

  it('leaves no timer after unmount', () => {
    const { unmount } = render(<RelativeTime date={at(-90 * S)} locale="en-US" />)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('nextUpdateIn, every boundary', () => {
  const offsets = [
    1,
    5 * S,
    9 * S,
    10 * S,
    12 * S,
    59 * S,
    60 * S,
    90 * S,
    59 * M,
    H,
    90 * M,
    23 * H,
    D,
    36 * H,
    6.5 * D,
    7 * D,
    8 * D,
    20 * D,
    28 * D,
    29.5 * D,
    30 * D,
    31 * D,
    200 * D,
    360 * D,
    364 * D,
    365 * D,
    400 * D,
  ]
  for (const cutoffDays of [7, null] as const) {
    for (const sign of [-1, 1]) {
      for (const offset of offsets) {
        it(`${sign * offset} ms, cut-off ${cutoffDays}: the text changes exactly at the tick`, () => {
          const date = at(sign * offset)
          const text = (t: number) => formatRelative(date, t, 'en-US', cutoffDays, 'UTC')
          const d = nextUpdateIn(date, now, cutoffDays, 'UTC')
          expect(d).toBeGreaterThan(0)
          if (!Number.isFinite(d)) return
          expect(text(now + d - 1)).toBe(text(now))
          expect(text(now + d)).not.toBe(text(now))
        })
      }
    }
  }
})

describe('RelativeTime review fixes', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(now)
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('hydrates without a mismatch when the server formats differently', async () => {
    const date = at(-90 * S)
    const container = document.createElement('div')
    container.innerHTML = renderToString(<RelativeTime date={date} locale="en-US" />)
    document.body.appendChild(container)
    expect(container.textContent).toContain('UTC')
    const onRecoverableError = vi.fn()
    await act(async () => {
      hydrateRoot(container, <RelativeTime date={date} locale="de-DE" />, { onRecoverableError })
    })
    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(container.querySelector('time')!.textContent).toBe('vor 1 Minute')
    container.remove()
  })

  it('the demo hydrates even when the clock has moved since the server render', async () => {
    const container = document.createElement('div')
    container.innerHTML = renderToString(<RelativeTimeDemo />)
    document.body.appendChild(container)
    vi.setSystemTime(now + 5 * M)
    const onRecoverableError = vi.fn()
    await act(async () => {
      hydrateRoot(container, <RelativeTimeDemo />, { onRecoverableError })
    })
    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(container.textContent).toContain('3 minutes ago')
    container.remove()
  })

  it('an invalid cutoffDays is ignored and does not stop other clocks', () => {
    render(
      <>
        <RelativeTime date={at(-90 * S)} locale="en-US" cutoffDays={Number.NaN} />
        <RelativeTime date={at(-90 * S)} locale="en-US" />
      </>,
    )
    expect(vi.getTimerCount()).toBe(1)
    expect(document.querySelectorAll('time')[0]!.textContent).toBe('1 minute ago')
  })

  it('formats the cut-off date in the given time zone', () => {
    const date = new Date('2026-12-03T23:30:00Z')
    expect(formatRelative(date, now, 'en-US', 7, 'UTC')).toBe('Dec 3')
    expect(formatRelative(date, now, 'en-US', 7, 'Asia/Dhaka')).toBe('Dec 4')
    const newYearsEve = new Date('2025-12-31T20:00:00Z')
    expect(formatRelative(newYearsEve, now, 'en-US', 7, 'Asia/Dhaka')).toBe('Jan 1')
  })

  it('uses the time zone from format for the cut-off date', () => {
    render(
      <RelativeTime
        date={new Date('2026-12-03T23:30:00Z')}
        locale="en-US"
        format={{ dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Dhaka' }}
      />,
    )
    expect(document.querySelector('time')!.textContent).toBe('Dec 4')
  })

  it('reuses Intl formatters', () => {
    const spy = vi.spyOn(Intl, 'RelativeTimeFormat')
    for (let i = 0; i < 20; i++) formatRelative(at(-90 * S), now, 'en-US')
    expect(spy.mock.calls.length).toBeLessThanOrEqual(1)
    spy.mockRestore()
  })

  it('can leave the tab order', () => {
    render(<RelativeTime date={at(-90 * S)} locale="en-US" focusable={false} />)
    expect(document.querySelector('time')!.hasAttribute('tabindex')).toBe(false)
  })

  it('updates the year at New Year for dates past the cut-off', () => {
    const date = new Date('2026-12-03T12:00:00Z')
    const lateDecember = Date.parse('2026-12-31T23:50:00Z')
    const d = nextUpdateIn(date, lateDecember, 7, 'UTC')
    expect(d).toBe(10 * M)
    expect(formatRelative(date, lateDecember + d, 'en-US', 7, 'UTC')).toBe('Dec 3, 2026')
  })
})
