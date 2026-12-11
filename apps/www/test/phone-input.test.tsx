import * as React from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { PhoneInput } from '@/components/phone-input'

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never
  Element.prototype.scrollIntoView ??= () => {}
  Element.prototype.hasPointerCapture ??= () => false
})
afterEach(cleanup)

const field = () => screen.getByRole('textbox', { name: 'Phone number' }) as HTMLInputElement
const type = (text: string) => fireEvent.change(field(), { target: { value: text } })
const countryButton = () => screen.getByRole('combobox', { name: /Country/ })

describe('PhoneInput', () => {
  it('formats as you type and reports E.164 with details', () => {
    const onValueChange = vi.fn()
    render(<PhoneInput defaultCountry="GB" onValueChange={onValueChange} />)
    expect(countryButton().textContent).toContain('+44')
    type('07400123456')
    expect(field().value).toBe('07400 123456')
    expect(onValueChange).toHaveBeenLastCalledWith(
      '+447400123456',
      expect.objectContaining({ country: 'GB', valid: true, possible: true, type: 'MOBILE' }),
    )
  })

  it('switches country from the searchable picker', () => {
    const onValueChange = vi.fn()
    const onCountryChange = vi.fn()
    render(
      <PhoneInput
        defaultCountry="GB"
        onValueChange={onValueChange}
        onCountryChange={onCountryChange}
      />,
    )
    fireEvent.click(countryButton())
    fireEvent.change(screen.getByPlaceholderText('Search countries'), {
      target: { value: 'bangla' },
    })
    fireEvent.click(screen.getByRole('option', { name: /Bangladesh/ }))
    expect(onCountryChange).toHaveBeenCalledWith('BD')
    expect(countryButton().textContent).toContain('+880')
    type('01712345678')
    expect(onValueChange).toHaveBeenLastCalledWith(
      '+8801712345678',
      expect.objectContaining({ country: 'BD', valid: true }),
    )
  })

  it('deletes a digit when backspacing over a formatting character', () => {
    render(<PhoneInput defaultCountry="US" />)
    type('415')
    expect(field().value).toBe('(415)')
    type('(415')
    expect(field().value).toBe('41')
  })

  it('picks up the country from a typed international number', () => {
    const onCountryChange = vi.fn()
    render(<PhoneInput defaultCountry="GB" onCountryChange={onCountryChange} />)
    type('+12133734253')
    expect(field().value).toBe('+1 213 373 4253')
    expect(onCountryChange).toHaveBeenCalledWith('US')
    expect(countryButton().textContent).toContain('+1')
  })

  it('shows a controlled E.164 value in national format', () => {
    render(<PhoneInput value="+14155552671" onValueChange={() => {}} />)
    expect(field().value).toBe('(415) 555-2671')
    expect(countryButton().textContent).toContain('+1')
  })

  it('marks an invalid number on blur', () => {
    render(<PhoneInput defaultCountry="GB" />)
    type('0791')
    expect(field().getAttribute('aria-invalid')).toBeNull()
    fireEvent.blur(field())
    expect(field().getAttribute('aria-invalid')).toBe('true')
    type('07911123456')
    fireEvent.blur(field())
    expect(field().getAttribute('aria-invalid')).toBeNull()
  })

  it('has one field and no picker in international mode', () => {
    const onValueChange = vi.fn()
    render(<PhoneInput international onValueChange={onValueChange} />)
    expect(screen.queryByRole('combobox', { name: /Country/ })).toBeNull()
    type('+8801712345678')
    expect(field().value).toBe('+880 1712 345678')
    expect(onValueChange).toHaveBeenLastCalledWith(
      '+8801712345678',
      expect.objectContaining({ country: 'BD', valid: true }),
    )
  })

  it('limits the list and puts preferred countries first', () => {
    render(
      <PhoneInput
        defaultCountry="DE"
        countries={['DE', 'FR', 'BD', 'GB']}
        preferredCountries={['GB']}
      />,
    )
    fireEvent.click(countryButton())
    const names = screen.getAllByRole('option').map((o) => o.textContent)
    expect(names).toHaveLength(4)
    expect(names[0]).toContain('United Kingdom')
    expect(names.slice(1).map((n) => n?.replace(/\+\d+/, '').trim())).toEqual([
      expect.stringContaining('Bangladesh'),
      expect.stringContaining('France'),
      expect.stringContaining('Germany'),
    ])
  })

  it('writes the value to a hidden input for forms', () => {
    render(<PhoneInput name="phone" defaultValue="+447911123456" />)
    expect(field().value).toBe('07911 123456')
    const hidden = document.querySelector('input[type=hidden][name=phone]') as HTMLInputElement
    expect(hidden.value).toBe('+447911123456')
  })
})
