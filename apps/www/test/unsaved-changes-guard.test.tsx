import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { UnsavedChangesDialog } from '@/components/unsaved-changes-dialog'
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes'

afterEach(cleanup)

function Probe({ dirty }: { dirty: boolean }) {
  useUnsavedChanges(dirty)
  return null
}

function fireBeforeUnload() {
  const event = new Event('beforeunload', { cancelable: true })
  act(() => {
    window.dispatchEvent(event)
  })
  return event
}

describe('useUnsavedChanges', () => {
  it('adds beforeunload only while dirty', () => {
    const { rerender, unmount } = render(<Probe dirty={false} />)
    expect(fireBeforeUnload().defaultPrevented).toBe(false)

    rerender(<Probe dirty />)
    expect(fireBeforeUnload().defaultPrevented).toBe(true)

    rerender(<Probe dirty={false} />)
    expect(fireBeforeUnload().defaultPrevented).toBe(false)

    rerender(<Probe dirty />)
    unmount()
    expect(fireBeforeUnload().defaultPrevented).toBe(false)
  })
})

describe('UnsavedChangesDialog', () => {
  it('shows the default title and focuses Stay first', () => {
    render(<UnsavedChangesDialog open onStay={() => {}} onLeave={() => {}} />)
    expect(screen.getByRole('alertdialog', { name: 'Leave without saving?' })).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Stay' }))
  })

  it('Stay and Leave call their handlers', () => {
    const onStay = vi.fn()
    const onLeave = vi.fn()
    render(<UnsavedChangesDialog open onStay={onStay} onLeave={onLeave} />)
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }))
    expect(onLeave).toHaveBeenCalledTimes(1)
    expect(onStay).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Stay' }))
    expect(onStay).toHaveBeenCalledTimes(1)
  })

  it('Escape stays', () => {
    const onStay = vi.fn()
    render(<UnsavedChangesDialog open onStay={onStay} onLeave={() => {}} />)
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' })
    expect(onStay).toHaveBeenCalledTimes(1)
  })

  it('renders nothing when closed and accepts custom text', () => {
    const { rerender } = render(
      <UnsavedChangesDialog open={false} onStay={() => {}} onLeave={() => {}} />,
    )
    expect(screen.queryByRole('alertdialog')).toBeNull()
    rerender(
      <UnsavedChangesDialog
        open
        title="Discard draft?"
        description="Gone for good."
        onStay={() => {}}
        onLeave={() => {}}
      />,
    )
    expect(screen.getByRole('alertdialog', { name: 'Discard draft?' })).toBeTruthy()
    expect(screen.getByText('Gone for good.')).toBeTruthy()
  })
})
