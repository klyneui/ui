import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { ErrorCell } from '@/components/error-cell'

afterEach(cleanup)

// Radix popper measures with ResizeObserver, which jsdom lacks.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe('ErrorCell', () => {
  it('renders a plain value without an error', () => {
    render(<ErrorCell value="Ada" />)
    const el = screen.getByText('Ada')
    expect(el.getAttribute('aria-invalid')).toBeNull()
    expect(el.getAttribute('tabindex')).toBeNull()
  })

  it('marks the cell invalid and describes it', () => {
    const { container } = render(<ErrorCell value="nope" error="Not a valid email" />)
    const cell = container.querySelector('[aria-invalid="true"]') as HTMLElement
    expect(cell).toBeTruthy()
    expect(cell.getAttribute('tabindex')).toBe('0')
    const id = cell.getAttribute('aria-describedby') as string
    expect(document.getElementById(id)?.textContent).toContain('Not a valid email')
  })

  it('lists every message in the tooltip on focus', async () => {
    const { container } = render(<ErrorCell value="x" error={['Too short', 'Must be a number']} />)
    const cell = container.querySelector('[aria-invalid="true"]') as HTMLElement
    await act(async () => {
      fireEvent.focus(cell)
    })
    expect(screen.getAllByText('Too short').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Must be a number').length).toBeGreaterThan(0)
  })

  it('treats an empty error array as no error', () => {
    const { container } = render(<ErrorCell value="ok" error={[]} />)
    expect(container.querySelector('[aria-invalid]')).toBeNull()
  })

  it('describes the cell from outside the trigger and tolerates duplicate messages', () => {
    const { container } = render(<ErrorCell value="x" error={['Bad', 'Bad']} />)
    const cell = container.querySelector('[aria-invalid="true"]') as HTMLElement
    const description = document.getElementById(cell.getAttribute('aria-describedby') as string)!
    expect(description.textContent).toBe('Bad. Bad')
    expect(cell.contains(description)).toBe(false)
  })
})
