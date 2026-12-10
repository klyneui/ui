import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { InlineEdit } from '@/components/inline-edit'

afterEach(cleanup)

function open(value = 'Alpha') {
  fireEvent.click(screen.getByRole('button', { name: `Name: ${value}` }))
  return screen.getByRole('textbox', { name: 'Name' }) as HTMLInputElement
}

describe('InlineEdit', () => {
  it('opens the input focused with the value selected', () => {
    render(<InlineEdit label="Name" value="Alpha" onSave={vi.fn()} />)
    const input = open()
    expect(document.activeElement).toBe(input)
    expect(input.selectionStart).toBe(0)
    expect(input.selectionEnd).toBe(5)
  })

  it('names the display button with the placeholder when empty', () => {
    render(<InlineEdit label="Name" value="" placeholder="Add a name" onSave={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Name: Add a name' })).toBeTruthy()
  })

  it('Enter saves once and returns to display', async () => {
    const onSave = vi.fn()
    render(<InlineEdit label="Name" value="Alpha" onSave={onSave} />)
    const input = open()
    fireEvent.change(input, { target: { value: 'Beta' } })
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' })
    })
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenCalledWith('Beta')
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('Enter followed by blur does not save twice', async () => {
    const onSave = vi.fn()
    render(<InlineEdit label="Name" value="Alpha" onSave={onSave} />)
    const input = open()
    fireEvent.change(input, { target: { value: 'Beta' } })
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' })
      fireEvent.blur(input)
    })
    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('Escape cancels and a following blur does not save', async () => {
    const onSave = vi.fn()
    render(<InlineEdit label="Name" value="Alpha" onSave={onSave} />)
    const input = open()
    fireEvent.change(input, { target: { value: 'Beta' } })
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Escape' })
      fireEvent.blur(input)
    })
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Name: Alpha' })).toBeTruthy()
  })

  it('blur saves', async () => {
    const onSave = vi.fn()
    render(<InlineEdit label="Name" value="Alpha" onSave={onSave} />)
    const input = open()
    fireEvent.change(input, { target: { value: 'Beta' } })
    await act(async () => {
      fireEvent.blur(input)
    })
    expect(onSave).toHaveBeenCalledWith('Beta')
  })

  it('invalid value shows the message and stays editing', async () => {
    const onSave = vi.fn()
    render(
      <InlineEdit
        label="Name"
        value="Alpha"
        onSave={onSave}
        validate={(v) => (v.trim() ? undefined : 'Required')}
      />,
    )
    const input = open()
    fireEvent.change(input, { target: { value: ' ' } })
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' })
    })
    expect(onSave).not.toHaveBeenCalled()
    const field = screen.getByRole('textbox', { name: 'Name' })
    expect(field.getAttribute('aria-invalid')).toBe('true')
    const message = screen.getByText('Required')
    expect(field.getAttribute('aria-describedby')).toBe(message.id)
  })

  it('async save failure keeps editing with the error', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('Network'))
    render(<InlineEdit label="Name" value="Alpha" onSave={onSave} />)
    const input = open()
    fireEvent.change(input, { target: { value: 'Beta' } })
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' })
    })
    expect(await screen.findByText('Network')).toBeTruthy()
    expect(screen.getByRole('textbox', { name: 'Name' })).toBeTruthy()
  })

  it('is read-only and busy while saving', async () => {
    let resolve: () => void = () => {}
    const onSave = vi.fn(() => new Promise<void>((r) => (resolve = r)))
    render(<InlineEdit label="Name" value="Alpha" onSave={onSave} />)
    const input = open()
    fireEvent.change(input, { target: { value: 'Beta' } })
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' })
    })
    expect(input.readOnly).toBe(true)
    expect(input.getAttribute('aria-busy')).toBe('true')
    await act(async () => resolve())
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('does not call onSave when the value is unchanged', async () => {
    const onSave = vi.fn()
    render(<InlineEdit label="Name" value="Alpha" onSave={onSave} />)
    const input = open()
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' })
    })
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('ignores Escape while a save is pending, then closes when it resolves', async () => {
    let resolve: () => void = () => {}
    const onSave = vi.fn(() => new Promise<void>((r) => (resolve = r)))
    render(<InlineEdit label="Name" value="Alpha" onSave={onSave} />)
    const input = open()
    fireEvent.change(input, { target: { value: 'Beta' } })
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' })
    })
    fireEvent.keyDown(input, { key: 'Escape' })
    const field = screen.getByRole('textbox', { name: 'Name' }) as HTMLInputElement
    expect(field.readOnly).toBe(true)
    await act(async () => resolve())
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('blur does not retry a failed save, Enter does, editing re-enables blur', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('Network'))
    render(<InlineEdit label="Name" value="Alpha" onSave={onSave} />)
    const input = open()
    fireEvent.change(input, { target: { value: 'Beta' } })
    await act(async () => {
      fireEvent.blur(input)
    })
    expect(onSave).toHaveBeenCalledTimes(1)
    await act(async () => {
      fireEvent.blur(input)
    })
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Network').getAttribute('role')).toBe('alert')
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' })
    })
    expect(onSave).toHaveBeenCalledTimes(2)
    fireEvent.change(input, { target: { value: 'Gamma' } })
    await act(async () => {
      fireEvent.blur(input)
    })
    expect(onSave).toHaveBeenCalledTimes(3)
  })

  it('does not commit on Enter while composing', async () => {
    const onSave = vi.fn()
    render(<InlineEdit label="Name" value="Alpha" onSave={onSave} />)
    const input = open()
    fireEvent.change(input, { target: { value: 'Beta' } })
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    })
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByRole('textbox')).toBeTruthy()
  })

  it('does not open when disabled', () => {
    render(<InlineEdit label="Name" value="Alpha" disabled onSave={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Name: Alpha' }))
    expect(screen.queryByRole('textbox')).toBeNull()
  })
})
