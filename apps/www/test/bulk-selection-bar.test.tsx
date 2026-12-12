import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { BulkSelectionBar } from '@/components/bulk-selection-bar'
import { Button } from '@/components/ui/button'

afterEach(cleanup)

describe('BulkSelectionBar', () => {
  it('shows the count, Clear and your actions', () => {
    const onClear = vi.fn()
    render(
      <BulkSelectionBar count={3} total={10} onClear={onClear}>
        <Button>Delete</Button>
      </BulkSelectionBar>,
    )
    const bar = screen.getByRole('region', { name: 'Bulk actions' })
    expect(bar.textContent).toContain('3 selected')
    expect(screen.getByRole('button', { name: 'Delete' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }))
    expect(onClear).toHaveBeenCalled()
  })

  it('is hidden with nothing selected, unless always shown', () => {
    const { rerender } = render(<BulkSelectionBar count={0} onClear={() => {}} />)
    expect(screen.queryByRole('region')).toBeNull()
    rerender(<BulkSelectionBar count={0} onClear={() => {}} alwaysVisible />)
    expect(screen.getByRole('region').textContent).toContain('0 selected')
  })

  it('offers Select all until everything is selected', () => {
    const onSelectAll = vi.fn()
    const { rerender } = render(
      <BulkSelectionBar count={3} total={1250} onSelectAll={onSelectAll} onClear={() => {}} />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Select all 1,250' }))
    expect(onSelectAll).toHaveBeenCalled()
    rerender(
      <BulkSelectionBar count={1250} total={1250} onSelectAll={onSelectAll} onClear={() => {}} />,
    )
    expect(screen.queryByRole('button', { name: /Select all/ })).toBeNull()
    expect(screen.getByRole('region').textContent).toContain('All 1,250 selected')
  })

  it('announces count changes politely', () => {
    const { rerender } = render(<BulkSelectionBar count={1} onClear={() => {}} />)
    rerender(<BulkSelectionBar count={2} onClear={() => {}} />)
    expect(screen.getByRole('status').textContent).toBe('2 selected')
  })

  it('clears with Escape when the bar has focus', () => {
    const onClear = vi.fn()
    render(<BulkSelectionBar count={2} onClear={onClear} />)
    fireEvent.keyDown(screen.getByRole('region'), { key: 'Escape' })
    expect(onClear).toHaveBeenCalled()
  })

  it('floats at the bottom of the screen with position="floating"', () => {
    render(<BulkSelectionBar count={2} onClear={() => {}} position="floating" />)
    expect(screen.getByRole('region').className).toContain('fixed')
  })

  it('takes custom labels and a noun', () => {
    render(
      <BulkSelectionBar
        count={2}
        total={5}
        onSelectAll={() => {}}
        onClear={() => {}}
        labels={{ selected: (n) => `${n} invoices chosen`, clear: 'Deselect' }}
      />,
    )
    expect(screen.getByRole('region').textContent).toContain('2 invoices chosen')
    expect(screen.getByRole('button', { name: 'Deselect' })).toBeTruthy()
  })
})
