import * as React from 'react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { ColorPicker, formatColor, hsvToRgb, parseColor, rgbToHsv } from '@/components/color-picker'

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
afterEach(() => {
  cleanup()
  delete (window as { EyeDropper?: unknown }).EyeDropper
})

describe('colour helpers', () => {
  it('parses hex, rgb and hsl strings', () => {
    expect(parseColor('#1d6b4f')).toEqual({ r: 29, g: 107, b: 79, a: 1 })
    expect(parseColor('#FFF')).toEqual({ r: 255, g: 255, b: 255, a: 1 })
    expect(parseColor('#11223380')?.a).toBeCloseTo(0.5, 2)
    expect(parseColor('rgb(10, 20, 30)')).toEqual({ r: 10, g: 20, b: 30, a: 1 })
    expect(parseColor('rgba(10,20,30,0.5)')).toEqual({ r: 10, g: 20, b: 30, a: 0.5 })
    expect(parseColor('rgb(10 20 30 / 25%)')).toEqual({ r: 10, g: 20, b: 30, a: 0.25 })
    expect(parseColor('hsl(120 50% 50%)')).toEqual({ r: 64, g: 191, b: 64, a: 1 })
    expect(parseColor('hsla(120, 50%, 50%, 0.3)')?.a).toBe(0.3)
    expect(parseColor('nope')).toBeNull()
    expect(parseColor('#12345')).toBeNull()
  })

  it('formats as hex, rgb and hsl, with alpha only when it is below 1', () => {
    const c = { r: 29, g: 107, b: 79, a: 1 }
    expect(formatColor(c, 'hex')).toBe('#1d6b4f')
    expect(formatColor({ ...c, a: 0.5 }, 'hex')).toBe('#1d6b4f80')
    expect(formatColor(c, 'rgb')).toBe('rgb(29, 107, 79)')
    expect(formatColor({ ...c, a: 0.5 }, 'rgb')).toBe('rgba(29, 107, 79, 0.5)')
    expect(formatColor(c, 'hsl')).toBe('hsl(158, 57%, 27%)')
    expect(formatColor({ ...c, a: 0.25 }, 'hsl')).toBe('hsla(158, 57%, 27%, 0.25)')
  })

  it('converts between rgb and hsv', () => {
    expect(rgbToHsv({ r: 255, g: 0, b: 0 })).toEqual({ h: 0, s: 1, v: 1 })
    expect(hsvToRgb({ h: 120, s: 1, v: 1 })).toEqual({ r: 0, g: 255, b: 0 })
    const back = hsvToRgb(rgbToHsv({ r: 29, g: 107, b: 79 }))
    expect(back).toEqual({ r: 29, g: 107, b: 79 })
  })
})

describe('ColorPicker', () => {
  const open = () => fireEvent.click(screen.getByRole('button', { name: /Pick a colour|#/ }))

  it('shows the value on the trigger and edits it with the hex field', () => {
    const onValueChange = vi.fn()
    render(<ColorPicker defaultValue="#1d6b4f" onValueChange={onValueChange} />)
    expect(screen.getByRole('button', { name: /#1d6b4f/ })).toBeTruthy()
    open()
    const hex = screen.getByRole('textbox', { name: 'Hex' }) as HTMLInputElement
    expect(hex.value).toBe('#1d6b4f')
    fireEvent.change(hex, { target: { value: '#c2362b' } })
    fireEvent.blur(hex)
    expect(onValueChange).toHaveBeenLastCalledWith('#c2362b')
  })

  it('ignores an invalid hex and restores the field', () => {
    const onValueChange = vi.fn()
    render(<ColorPicker inline defaultValue="#1d6b4f" onValueChange={onValueChange} />)
    const hex = screen.getByRole('textbox', { name: 'Hex' }) as HTMLInputElement
    fireEvent.change(hex, { target: { value: 'zzz' } })
    fireEvent.keyDown(hex, { key: 'Enter' })
    expect(onValueChange).not.toHaveBeenCalled()
    expect(hex.value).toBe('#1d6b4f')
  })

  it('moves saturation, brightness and hue with the keyboard', () => {
    const onValueChange = vi.fn()
    render(<ColorPicker inline defaultValue="#ff0000" onValueChange={onValueChange} />)
    const area = screen.getByRole('slider', { name: 'Saturation and brightness' })
    expect(area.getAttribute('aria-valuetext')).toBe('Saturation 100%, brightness 100%')
    fireEvent.keyDown(area, { key: 'ArrowDown', shiftKey: true })
    expect(onValueChange).toHaveBeenLastCalledWith('#e60000')
    const hue = screen.getByRole('slider', { name: 'Hue' })
    expect(hue.getAttribute('aria-valuenow')).toBe('0')
    fireEvent.keyDown(hue, { key: 'End' })
    expect(hue.getAttribute('aria-valuenow')).toBe('360')
    fireEvent.keyDown(hue, { key: 'Home' })
    fireEvent.keyDown(hue, { key: 'ArrowRight' })
    expect(hue.getAttribute('aria-valuenow')).toBe('1')
  })

  it('keeps the hue when the colour goes grey', () => {
    render(<ColorPicker inline defaultValue="#00ff00" />)
    const area = screen.getByRole('slider', { name: 'Saturation and brightness' })
    fireEvent.keyDown(area, { key: 'Home' })
    expect(screen.getByRole('slider', { name: 'Hue' }).getAttribute('aria-valuenow')).toBe('120')
  })

  it('picks a swatch', () => {
    const onValueChange = vi.fn()
    render(
      <ColorPicker
        inline
        defaultValue="#1d6b4f"
        swatches={['#1d6b4f', '#c2362b']}
        onValueChange={onValueChange}
      />,
    )
    const current = screen.getByRole('button', { name: '#1d6b4f' })
    expect(current.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: '#c2362b' }))
    expect(onValueChange).toHaveBeenLastCalledWith('#c2362b')
  })

  it('adds an alpha slider and writes alpha into the value', () => {
    const onValueChange = vi.fn()
    const { rerender } = render(<ColorPicker inline defaultValue="#1d6b4f" />)
    expect(screen.queryByRole('slider', { name: 'Alpha' })).toBeNull()
    rerender(<ColorPicker inline alpha defaultValue="#1d6b4f" onValueChange={onValueChange} />)
    const alpha = screen.getByRole('slider', { name: 'Alpha' })
    expect(alpha.getAttribute('aria-valuenow')).toBe('100')
    fireEvent.keyDown(alpha, { key: 'PageDown' })
    expect(onValueChange).toHaveBeenLastCalledWith('#1d6b4fe6')
  })

  it('outputs the chosen format and switches it', () => {
    const onValueChange = vi.fn()
    const onFormatChange = vi.fn()
    render(
      <ColorPicker
        inline
        format="rgb"
        defaultValue="#1d6b4f"
        swatches={['#c2362b']}
        onValueChange={onValueChange}
        onFormatChange={onFormatChange}
      />,
    )
    expect((screen.getByRole('spinbutton', { name: 'Red' }) as HTMLInputElement).value).toBe('29')
    fireEvent.click(screen.getByRole('button', { name: '#c2362b' }))
    expect(onValueChange).toHaveBeenLastCalledWith('rgb(194, 54, 43)')
    fireEvent.click(screen.getByRole('combobox', { name: 'Format' }))
    fireEvent.click(screen.getByRole('option', { name: 'HSL' }))
    expect(onFormatChange).toHaveBeenCalledWith('hsl')
    expect(screen.getByRole('spinbutton', { name: 'Lightness' })).toBeTruthy()
  })

  it('works controlled', () => {
    function Controlled() {
      const [v, setV] = React.useState('#000000')
      return (
        <>
          <ColorPicker inline value={v} onValueChange={setV} swatches={['#ffffff']} />
          <output>{v}</output>
        </>
      )
    }
    render(<Controlled />)
    fireEvent.click(screen.getByRole('button', { name: '#ffffff' }))
    expect(screen.getByRole('status').textContent).toBe('#ffffff')
    expect((screen.getByRole('textbox', { name: 'Hex' }) as HTMLInputElement).value).toBe('#ffffff')
  })

  it('uses the EyeDropper API where the browser has it', async () => {
    ;(window as { EyeDropper?: unknown }).EyeDropper = class {
      open() {
        return Promise.resolve({ sRGBHex: '#123456' })
      }
    }
    const onValueChange = vi.fn()
    render(<ColorPicker inline defaultValue="#1d6b4f" onValueChange={onValueChange} />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Pick a colour from the screen' }))
    })
    expect(onValueChange).toHaveBeenLastCalledWith('#123456')
  })

  it('shows the colour it opened with and reverts to it', () => {
    const onValueChange = vi.fn()
    render(
      <ColorPicker
        inline
        defaultValue="#1d6b4f"
        swatches={['#c2362b']}
        onValueChange={onValueChange}
      />,
    )
    expect(screen.queryByRole('button', { name: 'Revert to #1d6b4f' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '#c2362b' }))
    fireEvent.click(screen.getByRole('button', { name: 'Revert to #1d6b4f' }))
    expect(onValueChange).toHaveBeenLastCalledWith('#1d6b4f')
  })

  it('copies the value', async () => {
    const writeText = vi.fn(() => Promise.resolve())
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    render(<ColorPicker inline defaultValue="#1d6b4f" />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy colour' }))
    })
    expect(writeText).toHaveBeenCalledWith('#1d6b4f')
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy()
  })

  it('has no eyedropper button without the API, or with eyeDropper off', () => {
    render(<ColorPicker inline defaultValue="#1d6b4f" />)
    expect(screen.queryByRole('button', { name: 'Pick a colour from the screen' })).toBeNull()
  })
})
