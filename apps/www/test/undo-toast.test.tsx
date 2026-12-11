import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from 'sonner'

import { undoToast } from '@/components/undo-toast'
import { Toaster } from '@/components/ui/sonner'

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
  })
  render(<Toaster />)
})
afterEach(() => {
  act(() => {
    toast.dismiss()
  })
  act(() => vi.advanceTimersByTime(1000))
  cleanup()
  vi.useRealTimers()
})

const show = (options: Partial<Parameters<typeof undoToast>[0]> = {}) => {
  const onUndo = vi.fn()
  const onCommit = vi.fn()
  act(() => {
    undoToast({ message: 'Deleted 12 rows', onUndo, onCommit, ...options })
  })
  // Sonner adds new toasts on a later tick.
  act(() => vi.advanceTimersByTime(0))
  return { onUndo, onCommit }
}
const tick = (ms: number) => act(() => vi.advanceTimersByTime(ms))

describe('undoToast', () => {
  it('Undo runs onUndo, not onCommit, and closes the toast', () => {
    const { onUndo, onCommit } = show({ description: 'From Customers' })
    expect(screen.getByText('Deleted 12 rows')).toBeTruthy()
    expect(screen.getByText('From Customers')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(onUndo).toHaveBeenCalledTimes(1)
    tick(6000)
    expect(onCommit).not.toHaveBeenCalled()
    tick(1000)
    expect(screen.queryByText('Deleted 12 rows')).toBeNull()
  })

  it('commits once when time runs out', () => {
    const { onUndo, onCommit } = show({ duration: 3000 })
    tick(2900)
    expect(onCommit).not.toHaveBeenCalled()
    tick(300)
    expect(onCommit).toHaveBeenCalledTimes(1)
    tick(5000)
    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(onUndo).not.toHaveBeenCalled()
  })

  it('pauses while hovered', () => {
    const { onCommit } = show({ duration: 2000 })
    const region = screen.getByText('Deleted 12 rows').closest('[data-undo-toast]')!
    fireEvent.pointerEnter(region)
    tick(5000)
    expect(onCommit).not.toHaveBeenCalled()
    fireEvent.pointerLeave(region)
    tick(2100)
    expect(onCommit).toHaveBeenCalledTimes(1)
  })

  it('number countdown shows the seconds left', () => {
    show({ duration: 5000, countdown: 'number' })
    expect(screen.getByText('5s')).toBeTruthy()
    tick(2000)
    expect(screen.getByText('3s')).toBeTruthy()
  })

  it('bar countdown by default; none hides it', () => {
    show()
    expect(document.querySelector('[data-undo-countdown="bar"]')).toBeTruthy()
    act(() => {
      toast.dismiss()
    })
    tick(1000)
    show({ countdown: 'none', message: 'Second' })
    const second = screen.getByText('Second').closest('[data-undo-toast]')!
    expect(second.querySelector('[data-undo-countdown]')).toBeNull()
  })

  it('Ctrl+Z undoes, but not while typing in a field', () => {
    const { onUndo } = show()
    const input = document.createElement('input')
    document.body.appendChild(input)
    fireEvent.keyDown(input, { key: 'z', ctrlKey: true })
    expect(onUndo).not.toHaveBeenCalled()
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true })
    expect(onUndo).toHaveBeenCalledTimes(1)
    input.remove()
  })

  it('shortcut false ignores Ctrl+Z; dismiss commits at once', () => {
    const { onUndo, onCommit } = show({ shortcut: false })
    fireEvent.keyDown(window, { key: 'z', metaKey: true })
    expect(onUndo).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(onCommit).toHaveBeenCalledTimes(1)
  })

  it('custom labels', () => {
    show({
      undoLabel: 'Annuler',
      countdown: 'number',
      labels: { dismiss: 'Fermer', seconds: (s) => `${s} s` },
    })
    expect(screen.getByRole('button', { name: 'Annuler' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Fermer' })).toBeTruthy()
    expect(screen.getByText('5 s')).toBeTruthy()
  })
})
