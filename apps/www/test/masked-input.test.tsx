import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { applyMask, MaskedInput, masks } from '@/components/masked-input'

afterEach(cleanup)

const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
/** Types into the input the way a browser does: new value, caret, then an input event. */
function edit(input: HTMLInputElement, value: string, caret = value.length) {
  setValue.call(input, value)
  input.setSelectionRange(caret, caret)
  fireEvent.input(input)
}

describe('applyMask', () => {
  it('formats digits into the pattern and reports completeness', () => {
    expect(applyMask('5551234567', '(999) 999-9999')).toEqual({
      raw: '5551234567',
      formatted: '(555) 123-4567',
      complete: true,
    })
    expect(applyMask('555', '(999) 999-9999')).toEqual({
      raw: '555',
      formatted: '(555',
      complete: false,
    })
  })

  it('skips characters that do not fit and accepts typed literals', () => {
    expect(applyMask('555.123.4567', '(999) 999-9999').formatted).toBe('(555) 123-4567')
    expect(applyMask('(555) 12a3', '(999) 999-9999').formatted).toBe('(555) 123')
  })

  it('literal prefixes, escapes and transforms', () => {
    expect(applyMask('5551234567', '+1 (999) 999-9999').raw).toBe('5551234567')
    expect(applyMask('+1 (555', '+1 (999) 999-9999').raw).toBe('555')
    expect(applyMask('12', '\\9-99').formatted).toBe('9-12')
    expect(applyMask('gb29', 'aa99', { transform: 'upper' }).formatted).toBe('GB29')
  })

  it('function masks: card numbers change shape for Amex', () => {
    expect(applyMask('4242424242424242', masks.card).formatted).toBe('4242 4242 4242 4242')
    expect(applyMask('378282246310005', masks.card).formatted).toBe('3782 822463 10005')
    expect(applyMask('gb82west12345698765432', masks.iban).formatted).toBe(
      'GB82 WEST 1234 5698 7654 32',
    )
    expect(applyMask('gb82west12345698765432', masks.iban).complete).toBe(true)
    expect(applyMask('sw1a1aa', masks.postcodeUK).formatted).toBe('SW1A 1AA')
    expect(applyMask('m11ae', masks.postcodeUK).formatted).toBe('M1 1AE')
  })
})

describe('MaskedInput', () => {
  it('formats as you type and reports raw, formatted and complete', () => {
    const onValueChange = vi.fn()
    render(<MaskedInput aria-label="Phone" mask="(999) 999-9999" onValueChange={onValueChange} />)
    const input = screen.getByLabelText('Phone') as HTMLInputElement
    edit(input, '5551234567')
    expect(input.value).toBe('(555) 123-4567')
    expect(onValueChange).toHaveBeenLastCalledWith('5551234567', {
      raw: '5551234567',
      formatted: '(555) 123-4567',
      complete: true,
    })
  })

  it('valueMode="formatted" and a controlled value', () => {
    const onValueChange = vi.fn()
    render(
      <MaskedInput
        aria-label="Date"
        mask={masks.date}
        value="12/0"
        valueMode="formatted"
        onValueChange={onValueChange}
      />,
    )
    const input = screen.getByLabelText('Date') as HTMLInputElement
    expect(input.value).toBe('12/0')
    edit(input, '12/05')
    expect(onValueChange).toHaveBeenLastCalledWith(
      '12/05',
      expect.objectContaining({ raw: '1205' }),
    )
  })

  it('backspace over a literal deletes the character before it', () => {
    render(<MaskedInput aria-label="Phone" mask="(999) 999-9999" defaultValue="5551" />)
    const input = screen.getByLabelText('Phone') as HTMLInputElement
    expect(input.value).toBe('(555) 1')
    fireEvent.keyDown(input, { key: 'Backspace' })
    edit(input, '(555 1', 4)
    expect(input.value).toBe('(551')
    expect(input.selectionStart).toBe(3)
  })

  it('keeps the caret after the typed character', () => {
    render(<MaskedInput aria-label="Phone" mask="(999) 999-9999" defaultValue="55512" />)
    const input = screen.getByLabelText('Phone') as HTMLInputElement
    edit(input, '(555) 123')
    expect(input.value).toBe('(555) 123')
    expect(input.selectionStart).toBe(9)
    edit(input, '(5555) 123', 5)
    expect(input.value).toBe('(555) 512-3')
    expect(input.selectionStart).toBe(7)
  })

  it('marks an incomplete value invalid after blur', () => {
    render(<MaskedInput aria-label="Phone" mask="(999) 999-9999" />)
    const input = screen.getByLabelText('Phone') as HTMLInputElement
    edit(input, '555')
    expect(input.getAttribute('aria-invalid')).toBeNull()
    fireEvent.blur(input)
    expect(input.getAttribute('aria-invalid')).toBe('true')
    edit(input, '5551234567')
    expect(input.getAttribute('aria-invalid')).toBeNull()
  })

  it('presets set input hints; placeholder shows the pattern; showMask ghost', () => {
    const { container } = render(
      <MaskedInput aria-label="Card" mask={masks.card} showMask="always" defaultValue="4242" />,
    )
    const input = screen.getByLabelText('Card') as HTMLInputElement
    expect(input.getAttribute('autocomplete')).toBe('cc-number')
    expect(input.getAttribute('inputmode')).toBe('numeric')
    // The ghost already shows the pattern, so there's no placeholder on top of it.
    expect(input.getAttribute('placeholder')).toBeNull()
    expect(container.querySelector('[data-slot="masked-input-ghost"]')!.textContent).toBe(
      '4242 ____ ____ ____',
    )
  })

  it('placeholder shows the pattern when there is no ghost', () => {
    render(<MaskedInput aria-label="Card" mask={masks.card} placeholderChar="•" />)
    expect(screen.getByLabelText('Card').getAttribute('placeholder')).toBe('•••• •••• •••• ••••')
  })
})
