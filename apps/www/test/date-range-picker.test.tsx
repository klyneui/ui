import * as React from 'react'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import DateRangePickerCustomDemo from '@/registry/free/examples/date-range-picker-custom-demo'
import {
  DateRangePicker,
  addDays,
  dayCount,
  defaultPresets,
  lastDays,
  lastMonth,
  lastQuarter,
  lastYear,
  nextSelection,
  presetAllowed,
  sameRange,
  thisMonth,
  thisQuarter,
  thisWeek,
  today,
  yearToDate,
  yesterday,
  type DateRange,
} from '@/components/date-range-picker'

const T = new Date(2026, 11, 11) // Fri 11 Dec 2026, local
const opts = { weekStartsOn: 0 as const }
const days = (r: DateRange) => [r.from!.toDateString(), r.to!.toDateString()]
const d = (y: number, m: number, day: number) => new Date(y, m - 1, day).toDateString()

describe('presets', () => {
  it.each([
    ['today', today(), [d(2026, 12, 11), d(2026, 12, 11)]],
    ['yesterday', yesterday(), [d(2026, 12, 10), d(2026, 12, 10)]],
    ['last 7 days', lastDays(7), [d(2026, 12, 5), d(2026, 12, 11)]],
    ['last 30 days', lastDays(30), [d(2026, 11, 12), d(2026, 12, 11)]],
    ['this week', thisWeek(), [d(2026, 12, 6), d(2026, 12, 11)]],
    ['this month', thisMonth(), [d(2026, 12, 1), d(2026, 12, 11)]],
    ['last month', lastMonth(), [d(2026, 11, 1), d(2026, 11, 30)]],
    ['this quarter', thisQuarter(), [d(2026, 10, 1), d(2026, 12, 11)]],
    ['last quarter', lastQuarter(), [d(2026, 7, 1), d(2026, 9, 30)]],
    ['year to date', yearToDate(), [d(2026, 1, 1), d(2026, 12, 11)]],
    ['last year', lastYear(), [d(2025, 1, 1), d(2025, 12, 31)]],
  ] as const)('%s', (_, preset, expected) => {
    expect(days(preset.range(T, opts))).toEqual(expected)
  })

  it('thisWeek follows weekStartsOn', () => {
    expect(days(thisWeek().range(T, { weekStartsOn: 1 }))[0]).toBe(d(2026, 12, 7))
  })

  it('quarter and month edges', () => {
    expect(days(lastQuarter().range(new Date(2026, 0, 15), opts))).toEqual([
      d(2025, 10, 1),
      d(2025, 12, 31),
    ])
    expect(days(lastMonth().range(new Date(2026, 2, 31), opts))).toEqual([
      d(2026, 2, 1),
      d(2026, 2, 28),
    ])
  })

  it('labels and renames', () => {
    expect(lastDays(90).label).toBe('Last 90 days')
    expect(today('Aujourd’hui').label).toBe('Aujourd’hui')
    expect(defaultPresets.map((p) => p.label)).toEqual([
      'Today',
      'Yesterday',
      'Last 7 days',
      'Last 30 days',
      'This month',
      'Last month',
      'This quarter',
      'Year to date',
    ])
  })

  it('returns local midnights, also across DST', () => {
    const r = lastDays(30).range(new Date(2026, 2, 20, 15, 45), opts) // spans 8 Mar 2026
    expect([r.from!.getHours(), r.to!.getHours()]).toEqual([0, 0])
    expect(dayCount(r.from!, r.to!)).toBe(30)
    expect(addDays(new Date(2026, 2, 7), 1).getDate()).toBe(8)
    expect(addDays(new Date(2026, 2, 7), 1).getHours()).toBe(0)
  })
})

describe('nextSelection', () => {
  const a = new Date(2026, 11, 3)
  const b = new Date(2026, 11, 9)
  it('first click starts a range', () => {
    expect(nextSelection(undefined, a)).toEqual({ from: a, to: undefined })
  })
  it('second click ends it', () => {
    expect(nextSelection({ from: a }, b)).toEqual({ from: a, to: b })
  })
  it('an earlier second click swaps', () => {
    expect(nextSelection({ from: b }, a)).toEqual({ from: a, to: b })
  })
  it('same day twice is one day', () => {
    expect(nextSelection({ from: a }, a)).toEqual({ from: a, to: a })
  })
  it('a click after a full range starts again', () => {
    expect(nextSelection({ from: a, to: b }, b)).toEqual({ from: b, to: undefined })
  })
})

describe('sameRange and presetAllowed', () => {
  it('ignores times', () => {
    expect(
      sameRange(
        { from: new Date(2026, 11, 1, 15, 30), to: new Date(2026, 11, 11, 9) },
        thisMonth().range(T, opts),
      ),
    ).toBe(true)
    expect(sameRange(undefined, undefined)).toBe(true)
    expect(sameRange({ from: T, to: T }, undefined)).toBe(false)
  })

  it('limits', () => {
    const r = lastDays(30).range(T, opts)
    expect(presetAllowed(r, {})).toBe(true)
    expect(presetAllowed(r, { maxDays: 29 })).toBe(false)
    expect(presetAllowed(r, { maxDays: 30 })).toBe(true)
    expect(presetAllowed(r, { min: new Date(2026, 11, 1) })).toBe(false)
    expect(presetAllowed(r, { max: new Date(2026, 11, 10) })).toBe(false)
  })
})

// Radix popper measures with ResizeObserver, and Radix Select uses pointer capture and
// scrollIntoView; jsdom has none of them.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Element.prototype.hasPointerCapture ??= () => false
Element.prototype.releasePointerCapture ??= () => {}
Element.prototype.scrollIntoView ??= () => {}

describe('DateRangePicker', () => {
  const realMatchMedia = window.matchMedia
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 11, 15, 0))
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    window.matchMedia = realMatchMedia
  })

  const day = (n: number, month = 11) => new Date(2026, month, n)
  // The Popover trigger, whatever its text.
  const trigger = () =>
    screen.getAllByRole('button').find((b) => b.getAttribute('aria-haspopup') === 'dialog')!
  // Intl puts thin spaces around the range dash.
  const text = () => trigger().textContent!.replace(/\s/g, ' ')
  const open = () => fireEvent.click(trigger())
  const dayButton = (name: RegExp) => screen.getByRole('button', { name })
  const clickDay = (n: number) => fireEvent.click(dayButton(new RegExp(`December ${n}, 2026`)))
  const dialog = () => screen.queryByRole('dialog')

  function Controlled({
    initial,
    spy,
    ...props
  }: Omit<React.ComponentProps<typeof DateRangePicker>, 'value' | 'onValueChange'> & {
    initial?: DateRange
    spy?: (r: DateRange | undefined) => void
  }) {
    const [value, setValue] = React.useState(initial)
    return (
      <DateRangePicker
        locale="en-US"
        value={value}
        onValueChange={(r) => {
          spy?.(r)
          setValue(r)
        }}
        {...props}
      />
    )
  }

  it('empty shows the placeholder', () => {
    const { rerender } = render(<DateRangePicker locale="en-US" />)
    expect(text()).toContain('Pick a date range')
    rerender(<DateRangePicker locale="en-US" placeholder="Any date" />)
    expect(text()).toContain('Any date')
  })

  it('shows the range in the locale, ignoring times', () => {
    const { rerender } = render(
      <DateRangePicker locale="en-US" value={{ from: day(1), to: day(31) }} />,
    )
    expect(text()).toContain('Dec 1 – 31, 2026')
    rerender(
      <DateRangePicker
        locale="en-US"
        value={{ from: new Date(2026, 11, 1, 15, 30), to: new Date(2026, 11, 31, 9) }}
      />,
    )
    expect(text()).toContain('Dec 1 – 31, 2026')
    rerender(<DateRangePicker locale="de-DE" value={{ from: day(1), to: day(31) }} />)
    expect(text()).toContain('Dez')
  })

  it('formatValue replaces the text', () => {
    render(
      <DateRangePicker
        locale="en-US"
        value={{ from: day(1), to: day(2) }}
        formatValue={() => 'custom'}
      />,
    )
    expect(text()).toContain('custom')
  })

  it('two clicks pick a range and close', () => {
    const spy = vi.fn()
    render(<Controlled spy={spy} />)
    open()
    clickDay(3)
    expect(spy).not.toHaveBeenCalled()
    clickDay(9)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith({ from: day(3), to: day(9) })
    expect(dialog()).toBeNull()
    expect(text()).toContain('Dec 3 – 9, 2026')
  })

  it('half a range is never reported; Escape keeps the previous value', () => {
    const spy = vi.fn()
    render(<Controlled spy={spy} initial={{ from: day(1), to: day(2) }} />)
    open()
    clickDay(5)
    fireEvent.keyDown(dialog()!, { key: 'Escape' })
    expect(spy).not.toHaveBeenCalled()
    expect(dialog()).toBeNull()
    expect(text()).toContain('Dec 1 – 2, 2026')
    open()
    // The half pick is gone: two new clicks make a fresh range.
    clickDay(7)
    clickDay(8)
    expect(spy).toHaveBeenCalledWith({ from: day(7), to: day(8) })
  })

  it('a preset sets its range, closes, and shows as pressed', () => {
    const spy = vi.fn()
    render(<Controlled spy={spy} />)
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Last 7 days' }))
    expect(spy).toHaveBeenCalledWith({ from: day(5), to: day(11) })
    expect(dialog()).toBeNull()
    open()
    expect(screen.getByRole('button', { name: 'Last 7 days' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(screen.getByRole('button', { name: 'Today' }).getAttribute('aria-pressed')).toBe('false')
  })

  it('select layout', () => {
    const spy = vi.fn()
    render(<Controlled spy={spy} presetsLayout="select" />)
    open()
    expect(screen.queryByRole('button', { name: 'Today' })).toBeNull()
    const combo = screen.getByRole('combobox')
    fireEvent.pointerDown(combo, { button: 0, ctrlKey: false, pointerType: 'mouse' })
    fireEvent.click(screen.getByRole('option', { name: 'This month' }))
    expect(spy).toHaveBeenCalledWith({ from: day(1), to: day(11) })
  })

  it('presets can be hidden or replaced', () => {
    const { unmount } = render(<Controlled presets={false} />)
    open()
    expect(screen.queryByRole('button', { name: 'Today' })).toBeNull()
    unmount()
    render(<Controlled presets={[lastDays(90)]} />)
    open()
    expect(screen.getByRole('button', { name: 'Last 90 days' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Today' })).toBeNull()
  })

  it('confirm mode commits only on Apply; Cancel discards', () => {
    const spy = vi.fn()
    render(<Controlled spy={spy} confirm />)
    open()
    const apply = () => screen.getByRole('button', { name: 'Apply' }) as HTMLButtonElement
    clickDay(3)
    expect(apply().disabled).toBe(true)
    clickDay(9)
    expect(apply().disabled).toBe(false)
    expect(spy).not.toHaveBeenCalled()
    expect(dialog()).not.toBeNull()
    fireEvent.click(apply())
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith({ from: day(3), to: day(9) })
    expect(dialog()).toBeNull()
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Last 7 days' }))
    expect(dialog()).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(spy).toHaveBeenCalledTimes(1)
    expect(text()).toContain('Dec 3 – 9, 2026')
  })

  it('clearable', () => {
    const spy = vi.fn()
    const { unmount } = render(
      <Controlled spy={spy} clearable initial={{ from: day(1), to: day(2) }} />,
    )
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(spy).toHaveBeenCalledWith(undefined)
    expect(text()).toContain('Pick a date range')
    unmount()
    spy.mockClear()
    render(<Controlled spy={spy} clearable confirm initial={{ from: day(1), to: day(2) }} />)
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(spy).not.toHaveBeenCalled()
    // An empty draft can be applied, which clears the value.
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }))
    expect(spy).toHaveBeenCalledWith(undefined)
    expect(text()).toContain('Pick a date range')
  })

  it('confirm mode: a preset moves the calendar to its range', () => {
    render(<Controlled confirm months={1} presets={[lastYear()]} />)
    open()
    expect(screen.getByText('December 2026')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Last year' }))
    expect(screen.getByText('January 2025')).toBeTruthy()
  })

  it('aria-label uses the range text even when formatValue returns elements', () => {
    render(
      <DateRangePicker
        locale="en-US"
        aria-label="Order dates"
        value={{ from: day(1), to: day(2) }}
        formatValue={() => <b>custom</b>}
      />,
    )
    expect(trigger().getAttribute('aria-label')!.replace(/\s/g, ' ')).toBe(
      'Order dates: Dec 1 – 2, 2026',
    )
  })

  it('the custom demo has no disabled preset', () => {
    render(<DateRangePickerCustomDemo />)
    fireEvent.click(trigger())
    const presets = within(screen.getByRole('group', { name: 'Presets' })).getAllByRole('button')
    expect(presets.map((b) => (b as HTMLButtonElement).disabled)).not.toContain(true)
  })

  it('limits: min, maxDays, disabled days and presets', () => {
    const disabled = (n: number) =>
      (dayButton(new RegExp(`December ${n}, 2026`)) as HTMLButtonElement).disabled
    const { unmount } = render(<Controlled min={day(5)} />)
    open()
    expect(disabled(3)).toBe(true)
    expect(disabled(6)).toBe(false)
    unmount()
    const spy = vi.fn()
    const r = render(<Controlled spy={spy} maxDays={7} />)
    open()
    expect(
      (screen.getByRole('button', { name: 'Last 30 days' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    clickDay(3)
    expect(disabled(10)).toBe(true)
    expect(disabled(9)).toBe(false)
    r.unmount()
    render(<Controlled spy={spy} disabledDays={{ dayOfWeek: [0, 6] }} />)
    open()
    expect(disabled(5)).toBe(true)
    clickDay(4)
    clickDay(7)
    expect(spy).toHaveBeenLastCalledWith({ from: day(4), to: day(7) })
  })

  it('weekStartsOn reaches the calendar and the presets', () => {
    const spy = vi.fn()
    render(<Controlled spy={spy} weekStartsOn={1} presets={[thisWeek()]} />)
    open()
    const header = screen.getAllByRole('grid')[0].querySelector('th')!
    expect(header.textContent).toMatch(/Mon/)
    expect(header.getAttribute('aria-label')).toBe('Monday')
    fireEvent.click(screen.getByRole('button', { name: 'This week' }))
    expect(spy).toHaveBeenCalledWith({ from: day(7), to: day(11) })
  })

  it('months: two on wide screens, one on narrow or when asked', () => {
    const wide = (matches: boolean) => {
      window.matchMedia = ((query: string) => ({
        matches,
        media: query,
        addEventListener() {},
        removeEventListener() {},
      })) as unknown as typeof window.matchMedia
    }
    wide(true)
    const a = render(<Controlled />)
    open()
    expect(screen.getAllByRole('grid')).toHaveLength(2)
    a.unmount()
    wide(false)
    const b = render(<Controlled />)
    open()
    expect(screen.getAllByRole('grid')).toHaveLength(1)
    b.unmount()
    wide(true)
    render(<Controlled months={1} />)
    open()
    expect(screen.getAllByRole('grid')).toHaveLength(1)
  })

  it('follows a controlled value changed while closed', () => {
    const { rerender } = render(
      <DateRangePicker locale="en-US" value={{ from: day(1), to: day(2) }} />,
    )
    rerender(<DateRangePicker locale="en-US" value={{ from: day(4), to: day(6) }} />)
    expect(text()).toContain('Dec 4 – 6, 2026')
  })

  it('accessible name and disabled', () => {
    const { rerender } = render(
      <DateRangePicker locale="en-US" value={{ from: day(1), to: day(2) }} />,
    )
    expect(text()).toContain('Dec 1 – 2, 2026')
    rerender(<DateRangePicker locale="en-US" aria-label="Order dates" disabled />)
    const button = screen.getByRole('button', { name: /^Order dates/ }) as HTMLButtonElement
    expect(button.getAttribute('aria-label')).toBe('Order dates: Pick a date range')
    expect(button.disabled).toBe(true)
  })

  it('opens on the month of the start date and uses the locale for captions', () => {
    render(<Controlled initial={{ from: day(3, 9), to: day(5, 9) }} locale="fr-FR" />)
    open()
    expect(screen.getByText(/octobre 2026/)).toBeTruthy()
  })
})
