import * as React from 'react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { formatNumber, NumberInput, parseNumber } from '@/components/number-input'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const box = () => screen.getByRole('spinbutton') as HTMLInputElement

function type(text: string) {
  fireEvent.focus(box())
  fireEvent.change(box(), { target: { value: text } })
  fireEvent.blur(box())
}

describe('parseNumber and formatNumber', () => {
  it('parses in the locale', () => {
    expect(parseNumber('1,234.5', 'en-US')).toBe(1234.5)
    expect(parseNumber('1.234,5', 'de-DE')).toBe(1234.5)
    expect(parseNumber('$1,200.75', 'en-US', { style: 'currency', currency: 'USD' })).toBe(1200.75)
    expect(parseNumber('-3', 'en-US')).toBe(-3)
    expect(parseNumber('−3', 'en-US')).toBe(-3)
    expect(parseNumber('15%', 'en-US', { style: 'percent' })).toBe(0.15)
    expect(parseNumber('15', 'en-US', { style: 'percent' })).toBe(0.15)
    expect(parseNumber('', 'en-US')).toBeNull()
    expect(parseNumber('  ', 'en-US')).toBeNull()
    expect(parseNumber('abc', 'en-US')).toBeNaN()
    expect(parseNumber('1.2.3', 'en-US')).toBeNaN()
  })

  it('formats in the locale', () => {
    expect(formatNumber(1234.5, 'en-US', { style: 'currency', currency: 'USD' })).toBe('$1,234.50')
    expect(formatNumber(0.15, 'en-US', { style: 'percent' })).toBe('15%')
  })
})

describe('NumberInput', () => {
  it('shows the formatted value, raw text while focused, and parses on blur', () => {
    const onValueChange = vi.fn()
    render(
      <NumberInput
        aria-label="Price"
        defaultValue={1234.5}
        locale="en-US"
        format={{ style: 'currency', currency: 'USD' }}
        onValueChange={onValueChange}
      />,
    )
    expect(box().value).toBe('$1,234.50')
    fireEvent.focus(box())
    expect(box().value).toBe('1234.5')
    fireEvent.change(box(), { target: { value: '2,000.75' } })
    fireEvent.blur(box())
    expect(onValueChange).toHaveBeenLastCalledWith(2000.75)
    expect(box().value).toBe('$2,000.75')
  })

  it('parses German input', () => {
    const onValueChange = vi.fn()
    render(<NumberInput aria-label="Menge" locale="de-DE" onValueChange={onValueChange} />)
    type('1.234,5')
    expect(onValueChange).toHaveBeenLastCalledWith(1234.5)
    expect(box().value).toBe('1.234,5')
  })

  it('percent: shows 15%, edits 15, stores 0.15', () => {
    const onValueChange = vi.fn()
    render(
      <NumberInput
        aria-label="Rate"
        defaultValue={0.15}
        locale="en-US"
        format={{ style: 'percent' }}
        onValueChange={onValueChange}
      />,
    )
    expect(box().value).toBe('15%')
    fireEvent.focus(box())
    expect(box().value).toBe('15')
    fireEvent.change(box(), { target: { value: '20' } })
    fireEvent.keyDown(box(), { key: 'Enter' })
    expect(onValueChange).toHaveBeenLastCalledWith(0.2)
  })

  it('keyboard: arrows, Shift, PageUp/PageDown, Home/End, clamped', () => {
    const onValueChange = vi.fn()
    render(
      <NumberInput
        aria-label="Qty"
        defaultValue={5}
        min={0}
        max={30}
        onValueChange={onValueChange}
      />,
    )
    const key = (k: string, shiftKey = false) => fireEvent.keyDown(box(), { key: k, shiftKey })
    key('ArrowUp')
    expect(onValueChange).toHaveBeenLastCalledWith(6)
    key('ArrowDown')
    expect(onValueChange).toHaveBeenLastCalledWith(5)
    key('ArrowUp', true)
    expect(onValueChange).toHaveBeenLastCalledWith(15)
    key('PageUp')
    expect(onValueChange).toHaveBeenLastCalledWith(25)
    key('PageUp')
    expect(onValueChange).toHaveBeenLastCalledWith(30)
    key('Home')
    expect(onValueChange).toHaveBeenLastCalledWith(0)
    key('End')
    expect(onValueChange).toHaveBeenLastCalledWith(30)
  })

  it('steps decimals without float noise', () => {
    const onValueChange = vi.fn()
    render(
      <NumberInput
        aria-label="Ratio"
        defaultValue={0.1}
        step={0.1}
        onValueChange={onValueChange}
      />,
    )
    fireEvent.keyDown(box(), { key: 'ArrowUp' })
    fireEvent.keyDown(box(), { key: 'ArrowUp' })
    expect(onValueChange).toHaveBeenLastCalledWith(0.3)
  })

  it('spinbutton attributes and stepper buttons disabled at the limits', () => {
    render(<NumberInput aria-label="Qty" defaultValue={10} min={0} max={10} locale="en-US" />)
    expect(box().getAttribute('aria-valuenow')).toBe('10')
    expect(box().getAttribute('aria-valuemin')).toBe('0')
    expect(box().getAttribute('aria-valuemax')).toBe('10')
    expect(box().getAttribute('aria-valuetext')).toBe('10')
    expect((screen.getByRole('button', { name: 'Increase' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
    expect((screen.getByRole('button', { name: 'Decrease' }) as HTMLButtonElement).disabled).toBe(
      false,
    )
  })

  it('clamps on blur, reverts invalid text, empties to null', () => {
    const onValueChange = vi.fn()
    render(
      <NumberInput aria-label="Qty" defaultValue={5} max={100} onValueChange={onValueChange} />,
    )
    type('500')
    expect(onValueChange).toHaveBeenLastCalledWith(100)
    type('abc')
    expect(box().value).toBe('100')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    type('')
    expect(onValueChange).toHaveBeenLastCalledWith(null)
    expect(box().value).toBe('')
  })

  it('allowEmpty false keeps the last value; clampOnBlur false keeps out-of-range typing', () => {
    const onValueChange = vi.fn()
    const { unmount } = render(
      <NumberInput
        aria-label="Qty"
        defaultValue={5}
        allowEmpty={false}
        onValueChange={onValueChange}
      />,
    )
    type('')
    expect(box().value).toBe('5')
    expect(onValueChange).not.toHaveBeenCalled()
    unmount()
    render(
      <NumberInput
        aria-label="Qty"
        defaultValue={5}
        max={10}
        clampOnBlur={false}
        onValueChange={onValueChange}
      />,
    )
    type('50')
    expect(onValueChange).toHaveBeenLastCalledWith(50)
    expect(box().getAttribute('aria-invalid')).toBe('true')
  })

  it('stepper buttons step, and repeat while held', () => {
    vi.useFakeTimers()
    const onValueChange = vi.fn()
    render(<NumberInput aria-label="Qty" defaultValue={0} onValueChange={onValueChange} />)
    const plus = screen.getByRole('button', { name: 'Increase' })
    fireEvent.pointerDown(plus)
    expect(onValueChange).toHaveBeenLastCalledWith(1)
    act(() => vi.advanceTimersByTime(400 + 60 * 3))
    fireEvent.pointerUp(plus)
    const after = onValueChange.mock.calls.length
    expect(after).toBeGreaterThanOrEqual(4)
    act(() => vi.advanceTimersByTime(500))
    expect(onValueChange.mock.calls.length).toBe(after)
    fireEvent.click(screen.getByRole('button', { name: 'Decrease' }), { detail: 0 })
    expect(onValueChange).toHaveBeenCalledTimes(after + 1)
  })

  it('controlled value follows the prop', () => {
    function Controlled() {
      const [v, setV] = React.useState<number | null>(3)
      return (
        <>
          <NumberInput aria-label="Qty" value={v} onValueChange={setV} />
          <button type="button" onClick={() => setV(42)}>
            set
          </button>
        </>
      )
    }
    render(<Controlled />)
    fireEvent.keyDown(box(), { key: 'ArrowUp' })
    expect(box().value).toBe('4')
    fireEvent.click(screen.getByRole('button', { name: 'set' }))
    expect(box().value).toBe('42')
  })

  it('stepper variants, adornments, sizes and labels', () => {
    const { unmount } = render(<NumberInput aria-label="Qty" stepper="none" />)
    expect(screen.queryByRole('button')).toBeNull()
    unmount()
    const { container } = render(
      <NumberInput
        aria-label="Qty"
        stepper="stacked"
        size="sm"
        start={<span>kg</span>}
        labels={{ increment: 'Plus', decrement: 'Moins' }}
      />,
    )
    expect(screen.getByRole('button', { name: 'Plus' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Moins' })).toBeTruthy()
    expect(screen.getByText('kg')).toBeTruthy()
    expect(container.querySelector('[data-stepper="stacked"]')).toBeTruthy()
    expect(container.querySelector('[data-size="sm"]')).toBeTruthy()
  })
})
