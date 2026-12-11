import * as React from 'react'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { DateTimePicker, dateToZonedTime, zonedTimeToDate } from '@/components/date-time-picker'

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never
  Element.prototype.scrollIntoView ??= () => {}
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= () => {}
})

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(Date.UTC(2026, 11, 11, 3, 0)))
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const utc = (h: number, m = 0, day = 11, month = 11) => new Date(Date.UTC(2026, month, day, h, m))
const trigger = () => screen.getByRole('button', { name: /Pick a date and time|2026/ })
const open = () => fireEvent.click(trigger())
const spin = (name: string) => screen.getByRole('spinbutton', { name })

describe('time zone helpers', () => {
  it('converts wall-clock time in a zone to an instant and back', () => {
    expect(
      zonedTimeToDate({ year: 2026, month: 12, day: 11, hour: 9, minute: 0 }, 'Asia/Tokyo'),
    ).toEqual(utc(0))
    expect(
      zonedTimeToDate({ year: 2026, month: 7, day: 1, hour: 9, minute: 0 }, 'America/New_York'),
    ).toEqual(new Date(Date.UTC(2026, 6, 1, 13, 0)))
    expect(dateToZonedTime(utc(0), 'Asia/Tokyo')).toMatchObject({
      year: 2026,
      month: 12,
      day: 11,
      hour: 9,
      minute: 0,
    })
    expect(dateToZonedTime(utc(23, 30), 'Asia/Kolkata')).toMatchObject({
      day: 12,
      hour: 5,
      minute: 0,
    })
  })

  it('moves times in a DST gap forward', () => {
    // 2:30 on 8 March 2026 doesn't exist in New York; 3:30 EDT does.
    const d = zonedTimeToDate(
      { year: 2026, month: 3, day: 8, hour: 2, minute: 30 },
      'America/New_York',
    )
    expect(dateToZonedTime(d, 'America/New_York')).toMatchObject({ hour: 3, minute: 30 })
  })
})

describe('DateTimePicker', () => {
  it('shows a placeholder, then the value in the zone and locale', () => {
    const { rerender } = render(<DateTimePicker timeZone="UTC" locale="en-US" />)
    expect(trigger().textContent).toContain('Pick a date and time')
    rerender(<DateTimePicker timeZone="UTC" locale="en-US" value={utc(9, 30)} showTimeZone />)
    expect(trigger().textContent).toContain('Dec 11, 2026, 9:30 AM')
    expect(trigger().textContent).toContain('UTC')
  })

  it('picking a day keeps the time, or uses defaultTime', () => {
    const onValueChange = vi.fn()
    const { unmount } = render(
      <DateTimePicker
        timeZone="UTC"
        locale="en-US"
        defaultValue={utc(14, 45)}
        onValueChange={onValueChange}
      />,
    )
    open()
    fireEvent.click(screen.getByRole('button', { name: /December 15, 2026/ }))
    expect(onValueChange).toHaveBeenLastCalledWith(utc(14, 45, 15))
    unmount()
    render(
      <DateTimePicker
        timeZone="Asia/Tokyo"
        locale="en-US"
        onValueChange={onValueChange}
        defaultTime="09:00"
      />,
    )
    open()
    fireEvent.click(screen.getByRole('button', { name: /December 15, 2026/ }))
    expect(onValueChange).toHaveBeenLastCalledWith(utc(0, 0, 15))
  })

  it('hour and minute fields step the time; minuteStep sets the minute step', () => {
    const onValueChange = vi.fn()
    render(
      <DateTimePicker
        timeZone="UTC"
        locale="en-GB"
        defaultValue={utc(9, 0)}
        minuteStep={15}
        onValueChange={onValueChange}
      />,
    )
    open()
    fireEvent.keyDown(spin('Hours'), { key: 'ArrowUp' })
    expect(onValueChange).toHaveBeenLastCalledWith(utc(10, 0))
    fireEvent.keyDown(spin('Minutes'), { key: 'ArrowUp' })
    expect(onValueChange).toHaveBeenLastCalledWith(utc(10, 15))
    expect(screen.queryByRole('button', { name: 'PM' })).toBeNull()
  })

  it('12-hour clock: AM/PM buttons, from the locale or hourCycle', () => {
    const onValueChange = vi.fn()
    render(
      <DateTimePicker
        timeZone="UTC"
        locale="en-US"
        defaultValue={utc(9, 0)}
        onValueChange={onValueChange}
      />,
    )
    open()
    expect(spin('Hours').getAttribute('aria-valuenow')).toBe('9')
    const pm = screen.getByRole('button', { name: 'PM' })
    expect(pm.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(pm)
    expect(onValueChange).toHaveBeenLastCalledWith(utc(21, 0))
  })

  it('seconds field with showSeconds', () => {
    const onValueChange = vi.fn()
    render(
      <DateTimePicker
        timeZone="UTC"
        hourCycle={24}
        defaultValue={utc(9, 0)}
        showSeconds
        onValueChange={onValueChange}
      />,
    )
    open()
    fireEvent.keyDown(spin('Seconds'), { key: 'ArrowUp' })
    expect(onValueChange).toHaveBeenLastCalledWith(new Date(Date.UTC(2026, 11, 11, 9, 0, 1)))
  })

  it('changing the time zone keeps the wall-clock time', () => {
    const onValueChange = vi.fn()
    const onTimeZoneChange = vi.fn()
    render(
      <DateTimePicker
        defaultTimeZone="UTC"
        timeZones={['UTC', 'Asia/Tokyo']}
        showTimeZone
        locale="en-US"
        defaultValue={utc(9, 0)}
        onValueChange={onValueChange}
        onTimeZoneChange={onTimeZoneChange}
      />,
    )
    open()
    fireEvent.click(screen.getByRole('combobox', { name: 'Time zone' }))
    fireEvent.click(screen.getByRole('option', { name: /Tokyo/ }))
    expect(onTimeZoneChange).toHaveBeenLastCalledWith('Asia/Tokyo')
    expect(onValueChange).toHaveBeenLastCalledWith(utc(0, 0))
  })

  it('presets set the value', () => {
    const onValueChange = vi.fn()
    render(
      <DateTimePicker
        timeZone="UTC"
        locale="en-US"
        onValueChange={onValueChange}
        presets={[{ label: 'In 2 hours', value: (now) => new Date(now.getTime() + 2 * 3_600_000) }]}
      />,
    )
    open()
    fireEvent.click(screen.getByRole('button', { name: 'In 2 hours' }))
    expect(onValueChange).toHaveBeenLastCalledWith(utc(5, 0))
  })

  it('minDate and maxDate disable days outside them', () => {
    render(
      <DateTimePicker
        timeZone="UTC"
        locale="en-US"
        minDate={utc(0, 0, 10)}
        maxDate={utc(0, 0, 20)}
      />,
    )
    open()
    expect(
      (screen.getByRole('button', { name: /December 9, 2026/ }) as HTMLButtonElement).disabled,
    ).toBe(true)
    expect(
      (screen.getByRole('button', { name: /December 21, 2026/ }) as HTMLButtonElement).disabled,
    ).toBe(true)
    expect(
      (screen.getByRole('button', { name: /December 12, 2026/ }) as HTMLButtonElement).disabled,
    ).toBe(false)
  })

  it('inline renders the panel without a popover; clear empties the value', () => {
    const onValueChange = vi.fn()
    render(
      <DateTimePicker
        inline
        timeZone="UTC"
        locale="en-US"
        defaultValue={utc(9)}
        clearable
        onValueChange={onValueChange}
      />,
    )
    expect(screen.getByRole('grid')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(onValueChange).toHaveBeenLastCalledWith(undefined)
  })

  it('controlled from empty: one click on Clear empties it', () => {
    function Controlled() {
      const [value, setValue] = React.useState<Date>()
      return (
        <DateTimePicker
          inline
          timeZone="UTC"
          locale="en-US"
          hourCycle={24}
          clearable
          value={value}
          onValueChange={setValue}
        />
      )
    }
    render(<Controlled />)
    const hours = () => screen.getByRole('spinbutton', { name: 'Hours' }) as HTMLInputElement
    fireEvent.click(screen.getByRole('button', { name: /December 12, 2026/ }))
    expect(hours().value).toBe('09')
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(hours().value).toBe('')
    expect((screen.getByRole('button', { name: 'Clear' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('12-hour mode: an empty picker shows empty hours', () => {
    render(<DateTimePicker inline timeZone="UTC" locale="en-US" hourCycle={12} />)
    expect((screen.getByRole('spinbutton', { name: 'Hours' }) as HTMLInputElement).value).toBe('')
  })

  it('custom labels', () => {
    render(
      <DateTimePicker
        inline
        timeZone="UTC"
        hourCycle={24}
        defaultValue={utc(9)}
        labels={{ hours: 'Heures', minutes: 'Minutes FR' }}
      />,
    )
    expect(spin('Heures')).toBeTruthy()
    expect(within(document.body).getByRole('spinbutton', { name: 'Minutes FR' })).toBeTruthy()
  })
})
