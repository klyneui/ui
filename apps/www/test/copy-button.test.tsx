import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CopyButton } from '@/components/copy-button'

function stubClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('CopyButton', () => {
  it('copies the value and announces it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    stubClipboard(writeText)
    const onCopy = vi.fn()
    render(<CopyButton value="sk_live_123" onCopy={onCopy} />)
    expect(screen.getByRole('button', { name: 'Copy' })).toBeTruthy()
    await act(async () => {
      fireEvent.click(screen.getByRole('button'))
    })
    expect(writeText).toHaveBeenCalledWith('sk_live_123')
    expect(onCopy).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Copied')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy()
  })

  it('calls a function value at click time', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    stubClipboard(writeText)
    let current = 'a'
    render(<CopyButton value={() => current} label="Copy key" />)
    current = 'b'
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy key' }))
    })
    expect(writeText).toHaveBeenCalledWith('b')
  })

  it('shows the failure state when the clipboard rejects', async () => {
    stubClipboard(vi.fn().mockRejectedValue(new Error('denied')))
    const onCopy = vi.fn()
    render(<CopyButton value="x" onCopy={onCopy} />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button'))
    })
    expect(screen.getByText("Couldn't copy")).toBeTruthy()
    expect(screen.getByRole('button', { name: "Couldn't copy" })).toBeTruthy()
    expect(onCopy).not.toHaveBeenCalled()
  })

  it('resets after 2 seconds', async () => {
    stubClipboard(vi.fn().mockResolvedValue(undefined))
    render(<CopyButton value="x" />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button'))
    })
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy()
    act(() => {
      vi.advanceTimersByTime(2000)
    })
    expect(screen.getByRole('button', { name: 'Copy' })).toBeTruthy()
  })

  it('does not report a failure when onCopy throws', async () => {
    stubClipboard(vi.fn().mockResolvedValue(undefined))
    const onCopy = vi.fn(() => {
      throw new Error('boom')
    })
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<CopyButton value="x" onCopy={onCopy} />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button'))
    })
    expect(onCopy).toHaveBeenCalledTimes(1)
    expect(log).toHaveBeenCalledTimes(1)
    log.mockRestore()
    expect(screen.queryByRole('button', { name: "Couldn't copy" })).toBeNull()
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy()
  })

  it('shows a custom idle icon, and the check once copied', async () => {
    stubClipboard(vi.fn().mockResolvedValue(undefined))
    render(<CopyButton value="x" icon={<svg data-testid="custom" />} />)
    expect(screen.getByTestId('custom')).toBeTruthy()
    await act(async () => {
      fireEvent.click(screen.getByRole('button'))
    })
    expect(screen.queryByTestId('custom')).toBeNull()
  })
})
