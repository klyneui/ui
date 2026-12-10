import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { UploadQueue } from '@/components/upload-queue'
import { useUploadQueue } from '@/hooks/use-upload-queue'

afterEach(cleanup)

interface Call {
  file: File
  onProgress: (fraction: number) => void
  resolve: () => void
  reject: (error: unknown) => void
}

const calls: Call[] = []

function upload(file: File, ctx: { signal: AbortSignal; onProgress: (f: number) => void }) {
  return new Promise<void>((resolve, reject) => {
    calls.push({ file, onProgress: ctx.onProgress, resolve, reject })
  })
}

function Harness({ maxSize, accept }: { maxSize?: number; accept?: string[] | '*' }) {
  const queue = useUploadQueue({ upload, concurrency: 1 })
  return <UploadQueue queue={queue} maxSize={maxSize} accept={accept} />
}

function addFiles(container: HTMLElement, files: File[]) {
  const input = container.querySelector('input[type="file"]') as HTMLInputElement
  fireEvent.change(input, { target: { files } })
}

function row(name: string) {
  return screen.getByText(name).closest('li') as HTMLElement
}

describe('UploadQueue', () => {
  afterEach(() => {
    calls.length = 0
  })

  it('each row shows name, size, status text and progress', () => {
    const { container } = render(<Harness />)
    addFiles(container, [
      new File(['x'.repeat(2048)], 'a.csv', { type: 'text/csv' }),
      new File(['x'], 'b.png', { type: 'image/png' }),
    ])
    expect(screen.getByRole('list', { name: 'Uploads' })).toBeTruthy()

    const a = row('a.csv')
    expect(within(a).getByText('2 KB')).toBeTruthy()
    expect(within(a).getByText('Uploading 0%')).toBeTruthy()
    act(() => calls[0]!.onProgress(0.42))
    expect(within(a).getByText('Uploading 42%')).toBeTruthy()
    const bar = within(a).getByRole('progressbar', { name: 'a.csv' })
    expect(bar.getAttribute('aria-valuenow')).toBe('42')

    const b = row('b.png')
    expect(within(b).getByText('1 B')).toBeTruthy()
    expect(within(b).getByText('Queued')).toBeTruthy()
  })

  it('Retry only on failed rows, Cancel only on queued/uploading, Remove on finished rows', async () => {
    const { container } = render(<Harness />)
    addFiles(container, [
      new File(['x'], 'a.csv', { type: 'text/csv' }),
      new File(['x'], 'b.csv', { type: 'text/csv' }),
      new File(['x'], 'c.csv', { type: 'text/csv' }),
    ])
    // a uploading, b and c queued
    expect(screen.getByRole('button', { name: 'Cancel a.csv' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Cancel b.csv' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Retry a.csv' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Remove a.csv' })).toBeNull()

    await act(async () => {
      calls[0]!.reject(new Error('Server said no'))
      await Promise.resolve()
    })
    expect(within(row('a.csv')).getByText('Failed: Server said no')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Retry a.csv' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remove a.csv' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Cancel a.csv' })).toBeNull()

    await act(async () => {
      calls[1]!.resolve()
      await Promise.resolve()
    })
    expect(within(row('b.csv')).getByText('Done')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Retry b.csv' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Cancel b.csv' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Remove b.csv' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Cancel c.csv' }))
    expect(within(row('c.csv')).getByText('Cancelled')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remove c.csv' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Retry c.csv' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Retry a.csv' }))
    expect(within(row('a.csv')).getByText('Uploading 0%')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Remove b.csv' }))
    expect(screen.queryByText('b.csv')).toBeNull()
  })

  it('shows rejected files as an alert above the list, not as queue items', async () => {
    const { container } = render(<Harness accept={['.csv']} maxSize={10} />)
    await act(async () => {
      addFiles(container, [
        new File(['x'], 'a.csv', { type: 'text/csv' }),
        new File(['x'], 'b.pdf', { type: 'application/pdf' }),
        new File(['x'.repeat(20)], 'big.csv', { type: 'text/csv' }),
      ])
      await Promise.resolve()
    })
    const alert = screen.getByRole('alert')
    expect(within(alert).getByText(/b\.pdf isn't a supported file/)).toBeTruthy()
    expect(within(alert).getByText('big.csv is 20 B. The limit is 10 B.')).toBeTruthy()
    const list = screen.getByRole('list', { name: 'Uploads' })
    expect(within(list).queryByText('b.pdf')).toBeNull()
    expect(within(list).getByText('a.csv')).toBeTruthy()

    // The next drop replaces the old messages.
    await act(async () => {
      addFiles(container, [new File(['x'], 'd.csv', { type: 'text/csv' })])
      await Promise.resolve()
    })
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
