import { act, cleanup, render, renderHook } from '@testing-library/react'
import * as React from 'react'
import { afterEach, describe, expect, it } from 'vitest'

import { useUploadQueue, type UploadItem } from '@/hooks/use-upload-queue'

afterEach(cleanup)

interface Call {
  file: File
  signal: AbortSignal
  onProgress: (fraction: number) => void
  resolve: () => void
  reject: (error: unknown) => void
}

/** An `upload` whose promises the test settles by hand. */
function fakeUpload() {
  const calls: Call[] = []
  const upload = (file: File, ctx: { signal: AbortSignal; onProgress: (f: number) => void }) =>
    new Promise<void>((resolve, reject) => {
      calls.push({ file, signal: ctx.signal, onProgress: ctx.onProgress, resolve, reject })
    })
  return { calls, upload }
}

function files(...names: string[]) {
  return names.map((name) => new File(['x'], name, { type: 'text/csv' }))
}

function statuses(items: UploadItem[]) {
  return items.map((item) => item.status)
}

async function settle(fn: () => void) {
  await act(async () => {
    fn()
    await Promise.resolve()
  })
}

describe('useUploadQueue', () => {
  it('respects concurrency', async () => {
    const { calls, upload } = fakeUpload()
    const { result } = renderHook(() => useUploadQueue({ upload, concurrency: 2 }))
    act(() => result.current.add(files('1.csv', '2.csv', '3.csv', '4.csv', '5.csv')))
    expect(statuses(result.current.items)).toEqual([
      'uploading',
      'uploading',
      'queued',
      'queued',
      'queued',
    ])
    expect(calls).toHaveLength(2)

    await settle(() => calls[0]!.resolve())
    expect(statuses(result.current.items)).toEqual([
      'done',
      'uploading',
      'uploading',
      'queued',
      'queued',
    ])
    expect(calls.map((c) => c.file.name)).toEqual(['1.csv', '2.csv', '3.csv'])

    await settle(() => calls[1]!.reject(new Error('nope')))
    expect(statuses(result.current.items)).toEqual([
      'done',
      'failed',
      'uploading',
      'uploading',
      'queued',
    ])

    act(() => result.current.cancel(result.current.items[2]!.id))
    expect(statuses(result.current.items)).toEqual([
      'done',
      'failed',
      'cancelled',
      'uploading',
      'uploading',
    ])
    expect(calls).toHaveLength(5)
  })

  it('defaults to a concurrency of 3', () => {
    const { calls, upload } = fakeUpload()
    const { result } = renderHook(() => useUploadQueue({ upload }))
    act(() => result.current.add(files('1.csv', '2.csv', '3.csv', '4.csv')))
    expect(calls).toHaveLength(3)
  })

  it('progress updates the item', () => {
    const { calls, upload } = fakeUpload()
    const { result } = renderHook(() => useUploadQueue({ upload }))
    act(() => result.current.add(files('a.csv')))
    expect(result.current.items[0]!.progress).toBe(0)
    act(() => calls[0]!.onProgress(0.42))
    expect(result.current.items[0]!.progress).toBe(0.42)
    act(() => calls[0]!.onProgress(7))
    expect(result.current.items[0]!.progress).toBe(1)
    act(() => calls[0]!.onProgress(-1))
    expect(result.current.items[0]!.progress).toBe(0)
  })

  it('failure sets failed with the error message, retry re-queues and re-runs', async () => {
    const { calls, upload } = fakeUpload()
    const { result } = renderHook(() => useUploadQueue({ upload }))
    act(() => result.current.add(files('a.csv', 'b.csv')))
    await settle(() => calls[0]!.reject(new Error('Server said no')))
    expect(result.current.items[0]).toMatchObject({ status: 'failed', error: 'Server said no' })

    await settle(() => calls[1]!.reject('weird'))
    expect(result.current.items[1]).toMatchObject({ status: 'failed', error: 'Upload failed' })

    act(() => result.current.retry(result.current.items[0]!.id))
    expect(calls).toHaveLength(3)
    expect(calls[2]!.file.name).toBe('a.csv')
    expect(result.current.items[0]).toMatchObject({ status: 'uploading', progress: 0 })
    expect(result.current.items[0]!.error).toBeUndefined()

    // A late event from the first attempt must not touch the new one.
    act(() => calls[0]!.onProgress(0.9))
    expect(result.current.items[0]!.progress).toBe(0)

    await settle(() => calls[2]!.resolve())
    expect(result.current.items[0]!.status).toBe('done')
  })

  it('a synchronous throw from upload is a failure', async () => {
    const upload = () => {
      throw new Error('Bad config')
    }
    const { result } = renderHook(() => useUploadQueue({ upload }))
    await settle(() => result.current.add(files('a.csv')))
    expect(result.current.items[0]).toMatchObject({ status: 'failed', error: 'Bad config' })
  })

  it('cancel aborts the signal and ignores later progress/resolve', async () => {
    const { calls, upload } = fakeUpload()
    const { result } = renderHook(() => useUploadQueue({ upload }))
    act(() => result.current.add(files('a.csv', 'b.csv')))
    act(() => calls[0]!.onProgress(0.3))
    act(() => result.current.cancel(result.current.items[0]!.id))
    expect(calls[0]!.signal.aborted).toBe(true)
    expect(result.current.items[0]!.status).toBe('cancelled')

    act(() => calls[0]!.onProgress(0.8))
    await settle(() => calls[0]!.resolve())
    expect(result.current.items[0]).toMatchObject({ status: 'cancelled', progress: 0.3 })

    // Cancelling a queued item never starts it.
    const fake = fakeUpload()
    const c2 = fake.calls
    const { result: r2 } = renderHook(() => useUploadQueue({ upload: fake.upload, concurrency: 1 }))
    act(() => r2.current.add(files('x.csv', 'y.csv')))
    act(() => r2.current.cancel(r2.current.items[1]!.id))
    await settle(() => c2[0]!.resolve())
    expect(statuses(r2.current.items)).toEqual(['done', 'cancelled'])
    expect(c2).toHaveLength(1)
  })

  it('cancelled items can be retried', async () => {
    const { calls, upload } = fakeUpload()
    const { result } = renderHook(() => useUploadQueue({ upload }))
    act(() => result.current.add(files('a.csv')))
    act(() => result.current.cancel(result.current.items[0]!.id))
    act(() => result.current.retry(result.current.items[0]!.id))
    expect(calls).toHaveLength(2)
    await settle(() => calls[0]!.reject(new Error('aborted')))
    expect(result.current.items[0]!.status).toBe('uploading')
  })

  it('remove of an uploading item cancels it first', async () => {
    const { calls, upload } = fakeUpload()
    const { result } = renderHook(() => useUploadQueue({ upload, concurrency: 1 }))
    act(() => result.current.add(files('a.csv', 'b.csv')))
    act(() => result.current.remove(result.current.items[0]!.id))
    expect(calls[0]!.signal.aborted).toBe(true)
    expect(result.current.items.map((i) => i.file.name)).toEqual(['b.csv'])
    expect(result.current.items[0]!.status).toBe('uploading')
    expect(calls).toHaveLength(2)

    await settle(() => calls[0]!.resolve())
    expect(result.current.items.map((i) => i.file.name)).toEqual(['b.csv'])
  })

  it('autoStart false waits for start()', async () => {
    const { calls, upload } = fakeUpload()
    const { result } = renderHook(() => useUploadQueue({ upload, autoStart: false }))
    act(() => result.current.add(files('a.csv', 'b.csv')))
    expect(statuses(result.current.items)).toEqual(['queued', 'queued'])
    expect(calls).toHaveLength(0)

    act(() => result.current.start())
    expect(statuses(result.current.items)).toEqual(['uploading', 'uploading'])

    // Files added later wait for the next start().
    act(() => result.current.add(files('c.csv')))
    expect(result.current.items[2]!.status).toBe('queued')
    await settle(() => calls[0]!.resolve())
    expect(result.current.items[2]!.status).toBe('queued')
    act(() => result.current.start())
    expect(result.current.items[2]!.status).toBe('uploading')
  })

  it('clear removes done, failed and cancelled but keeps active', async () => {
    const { calls, upload } = fakeUpload()
    const { result } = renderHook(() => useUploadQueue({ upload, concurrency: 4 }))
    act(() =>
      result.current.add(files('done.csv', 'failed.csv', 'cancelled.csv', 'up.csv', 'q.csv')),
    )
    await settle(() => calls[0]!.resolve())
    await settle(() => calls[1]!.reject(new Error('x')))
    act(() => result.current.cancel(result.current.items[2]!.id))
    // done, failed, cancelled finished: up.csv and q.csv are uploading now.
    act(() => result.current.clear())
    expect(result.current.items.map((i) => i.file.name)).toEqual(['up.csv', 'q.csv'])
    expect(statuses(result.current.items)).toEqual(['uploading', 'uploading'])
  })

  it('does not start items twice under StrictMode', () => {
    const { calls, upload } = fakeUpload()
    const { result } = renderHook(() => useUploadQueue({ upload, concurrency: 2 }), {
      wrapper: React.StrictMode,
    })
    act(() => result.current.add(files('1.csv', '2.csv', '3.csv')))
    expect(calls.map((c) => c.file.name)).toEqual(['1.csv', '2.csv'])
  })

  it('reads the latest upload function', async () => {
    const first = fakeUpload()
    const second = fakeUpload()
    const { result, rerender } = renderHook(
      ({ upload }) => useUploadQueue({ upload, concurrency: 1 }),
      { initialProps: { upload: first.upload } },
    )
    act(() => result.current.add(files('a.csv')))
    rerender({ upload: second.upload })
    act(() => result.current.add(files('b.csv')))
    await settle(() => first.calls[0]!.resolve())
    expect(second.calls.map((c) => c.file.name)).toEqual(['b.csv'])
  })

  it('treats a NaN concurrency as the default', () => {
    const { calls, upload } = fakeUpload()
    const { result } = renderHook(() => useUploadQueue({ upload, concurrency: NaN }))
    act(() => result.current.add(files('1.csv', '2.csv', '3.csv', '4.csv')))
    expect(calls).toHaveLength(3)
  })

  it('re-queues running uploads when effects are cleaned up without unmounting', async () => {
    const { calls, upload } = fakeUpload()
    let queue!: ReturnType<typeof useUploadQueue>
    function Probe() {
      queue = useUploadQueue({ upload })
      return null
    }
    function App({ mode }: { mode: 'visible' | 'hidden' }) {
      return (
        <React.Activity mode={mode}>
          <Probe />
        </React.Activity>
      )
    }
    const { rerender } = render(<App mode="visible" />)
    act(() => queue.add(files('a.csv')))
    expect(calls).toHaveLength(1)
    await act(async () => rerender(<App mode="hidden" />))
    expect(calls[0]!.signal.aborted).toBe(true)
    expect(queue.items[0]!.status).toBe('queued')
    expect(queue.items[0]!.progress).toBe(0)
    await act(async () => rerender(<App mode="visible" />))
    expect(calls).toHaveLength(2)
    expect(queue.items[0]!.status).toBe('uploading')
  })
})
