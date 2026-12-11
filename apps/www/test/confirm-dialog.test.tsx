import * as React from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ConfirmDialog, useConfirm } from '@/components/confirm-dialog'

afterEach(cleanup)

const deferred = () => {
  let resolve!: () => void
  let reject!: (e: unknown) => void
  const promise = new Promise<void>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('ConfirmDialog', () => {
  it('opens from the trigger; Cancel closes without confirming', () => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    render(
      <ConfirmDialog
        trigger={<button type="button">Delete project</button>}
        title="Delete project?"
        description="This removes all its rows."
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    )
    expect(screen.queryByRole('alertdialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Delete project' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Delete project?' })
    expect(dialog.textContent).toContain('This removes all its rows.')
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(onConfirm).not.toHaveBeenCalled()
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('confirm runs onConfirm and closes; destructive styles the button', async () => {
    const onConfirm = vi.fn()
    render(
      <ConfirmDialog
        defaultOpen
        title="Delete?"
        variant="destructive"
        confirmLabel="Delete"
        onConfirm={onConfirm}
      />,
    )
    const confirm = screen.getByRole('button', { name: 'Delete' })
    expect(confirm.className).toContain('bg-destructive')
    await act(async () => fireEvent.click(confirm))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('type to confirm: disabled until the text matches; caseSensitive false', () => {
    const { unmount } = render(<ConfirmDialog defaultOpen title="Delete?" confirmText="DELETE" />)
    const confirm = screen.getByRole('button', { name: 'Confirm' }) as HTMLButtonElement
    const input = screen.getByRole('textbox', { name: 'Type DELETE to confirm' })
    expect(confirm.disabled).toBe(true)
    fireEvent.change(input, { target: { value: 'delete' } })
    expect(confirm.disabled).toBe(true)
    fireEvent.change(input, { target: { value: 'DELETE' } })
    expect(confirm.disabled).toBe(false)
    unmount()
    render(<ConfirmDialog defaultOpen title="Delete?" confirmText="DELETE" caseSensitive={false} />)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'delete' } })
    expect((screen.getByRole('button', { name: 'Confirm' }) as HTMLButtonElement).disabled).toBe(
      false,
    )
  })

  it('async confirm: pending state, stays open, closes when done', async () => {
    const work = deferred()
    render(<ConfirmDialog defaultOpen title="Archive?" onConfirm={() => work.promise} />)
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    const pending = await screen.findByRole('button', { name: 'Working…' })
    expect((pending as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Cancel' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
    expect(screen.getByRole('alertdialog')).toBeTruthy()
    await act(async () => work.resolve())
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })

  it('async confirm that fails shows the error and stays open', async () => {
    const work = deferred()
    render(<ConfirmDialog defaultOpen title="Archive?" onConfirm={() => work.promise} />)
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    await act(async () => work.reject(new Error('Network down')))
    expect(screen.getByRole('alert').textContent).toBe('Network down')
    expect(screen.getByRole('alertdialog')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Confirm' }) as HTMLButtonElement).disabled).toBe(
      false,
    )
  })

  it('controlled open, icon, children, size and labels', () => {
    const onOpenChange = vi.fn()
    render(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Supprimer ?"
        icon={<svg data-testid="icon" />}
        size="sm"
        confirmText="OUI"
        labels={{ typeToConfirm: (t) => `Tapez ${t}`, pending: 'En cours…' }}
        confirmLabel="Supprimer"
        cancelLabel="Annuler"
      >
        <p>12 lignes</p>
      </ConfirmDialog>,
    )
    expect(screen.getByTestId('icon')).toBeTruthy()
    expect(screen.getByText('12 lignes')).toBeTruthy()
    expect(screen.getByRole('textbox', { name: 'Tapez OUI' })).toBeTruthy()
    expect(screen.getByRole('alertdialog').getAttribute('data-size')).toBe('sm')
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    expect(onOpenChange).toHaveBeenLastCalledWith(false)
  })
})

describe('useConfirm', () => {
  function Harness({ onResult }: { onResult: (ok: boolean) => void }) {
    const [confirm, dialog] = useConfirm()
    return (
      <>
        <button
          type="button"
          onClick={async () =>
            onResult(await confirm({ title: 'Discard draft?', confirmLabel: 'Discard' }))
          }
        >
          Ask
        </button>
        {dialog}
      </>
    )
  }

  it('resolves true on confirm and false on cancel', async () => {
    const onResult = vi.fn()
    render(<Harness onResult={onResult} />)
    fireEvent.click(screen.getByRole('button', { name: 'Ask' }))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Discard' })))
    expect(onResult).toHaveBeenLastCalledWith(true)
    fireEvent.click(screen.getByRole('button', { name: 'Ask' }))
    expect(screen.getByRole('alertdialog', { name: 'Discard draft?' })).toBeTruthy()
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Cancel' })))
    expect(onResult).toHaveBeenLastCalledWith(false)
    expect(onResult).toHaveBeenCalledTimes(2)
  })
})
