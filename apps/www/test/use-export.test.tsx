import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useExport, type ExportColumnDef } from '@/hooks/use-export'

const downloadFile = vi.fn()
vi.mock('@/lib/export', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  downloadFile: (...args: unknown[]) => downloadFile(...args),
}))

interface Row {
  id: number
  name: string
  email: string
}

const rows: Row[] = [
  { id: 1, name: 'Ada', email: 'ada@example.com' },
  { id: 2, name: 'Grace', email: 'grace@example.com' },
]

const columns: ExportColumnDef<Row>[] = [
  { id: 'id', key: 'id', header: 'ID' },
  { id: 'name', key: 'name', header: 'Name' },
  { id: 'email', key: 'email', header: 'Email', defaultVisible: false },
]

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 12, 10))
})
afterEach(() => {
  vi.useRealTimers()
  downloadFile.mockReset()
})

describe('useExport', () => {
  it('exports the visible columns and downloads a dated file', async () => {
    const onExported = vi.fn()
    const { result } = renderHook(() => useExport({ columns, fileName: 'Contacts', onExported }))
    expect(result.current.columnState).toEqual([
      { id: 'id', visible: true },
      { id: 'name', visible: true },
      { id: 'email', visible: false },
    ])
    let out: Awaited<ReturnType<typeof result.current.run>>
    await act(async () => {
      out = await result.current.run(rows)
    })
    expect(out!.csv).toBe('ID,Name\r\n1,Ada\r\n2,Grace')
    expect(downloadFile).toHaveBeenCalledWith(
      'ID,Name\r\n1,Ada\r\n2,Grace',
      'contacts-2026-12-12.csv',
      'text/csv;charset=utf-8',
    )
    expect(onExported).toHaveBeenCalledWith(
      expect.objectContaining({ rowCount: 2, fileName: 'contacts-2026-12-12.csv' }),
    )
    expect(result.current.status).toBe('done')
  })

  it('follows the column picker: order, visibility and its props', async () => {
    const { result } = renderHook(() => useExport({ columns }))
    const picker = result.current.getColumnPickerProps()
    expect(picker.columns.map((c) => c.label)).toEqual(['ID', 'Name', 'Email'])
    act(() =>
      picker.onChange([
        { id: 'email', visible: true },
        { id: 'name', visible: true },
        { id: 'id', visible: false },
      ]),
    )
    let csv = ''
    await act(async () => {
      csv = (await result.current.run(rows, { download: false }))!.csv
    })
    expect(csv).toBe('Email,Name\r\nada@example.com,Ada\r\ngrace@example.com,Grace')
    expect(downloadFile).not.toHaveBeenCalled()
    act(() => result.current.resetColumns())
    expect(result.current.columnState.map((c) => c.visible)).toEqual([true, true, false])
  })

  it('exports every field when no columns are given', async () => {
    const { result } = renderHook(() => useExport<Row>({}))
    let csv = ''
    await act(async () => {
      csv = (await result.current.run(rows, { download: false }))!.csv
    })
    expect(csv).toBe('id,name,email\r\n1,Ada,ada@example.com\r\n2,Grace,grace@example.com')
  })

  it('applies CSV options', async () => {
    const { result } = renderHook(() => useExport({ columns, options: { delimiter: ';' } }))
    act(() => result.current.setOptions({ bom: true }))
    expect(result.current.options).toEqual({ delimiter: ';', bom: true })
    let csv = ''
    await act(async () => {
      csv = (await result.current.run(rows, { download: false }))!.csv
    })
    expect(csv).toBe('﻿ID;Name\r\n1;Ada\r\n2;Grace')
  })

  it('pages through an async source and reports progress', async () => {
    const pages = [rows.slice(0, 1), rows.slice(1)]
    const source = vi.fn(async ({ page }: { page: number }) => ({
      rows: pages[page] ?? [],
      done: page === pages.length - 1,
      total: 2,
    }))
    const { result } = renderHook(() => useExport({ columns }))
    let csv = ''
    await act(async () => {
      csv = (await result.current.run(source, { download: false }))!.csv
    })
    expect(source).toHaveBeenCalledTimes(2)
    expect(source.mock.calls[1][0]).toEqual(expect.objectContaining({ page: 1 }))
    expect(csv).toBe('ID,Name\r\n1,Ada\r\n2,Grace')
    expect(result.current.progress).toEqual({ rows: 2, total: 2 })
  })

  it('can be cancelled while loading', async () => {
    let release: () => void = () => {}
    let signal: AbortSignal | undefined
    const source = ({ signal: s }: { page: number; signal: AbortSignal }) => {
      signal = s
      return new Promise<{ rows: Row[]; done: boolean }>((resolve) => {
        release = () => resolve({ rows, done: true })
      })
    }
    const { result } = renderHook(() => useExport({ columns }))
    let pending!: Promise<unknown>
    act(() => {
      pending = result.current.run(source)
    })
    expect(result.current.status).toBe('running')
    act(() => result.current.cancel())
    expect(signal?.aborted).toBe(true)
    await act(async () => {
      release()
      expect(await pending).toBeUndefined()
    })
    expect(result.current.status).toBe('cancelled')
    expect(downloadFile).not.toHaveBeenCalled()
  })

  it('reports errors from the source', async () => {
    const onError = vi.fn()
    const { result } = renderHook(() => useExport({ columns, onError }))
    await act(async () => {
      await result.current.run(() => Promise.reject(new Error('Server said no')))
    })
    expect(result.current.status).toBe('error')
    expect(result.current.error?.message).toBe('Server said no')
    expect(onError).toHaveBeenCalled()
    act(() => result.current.reset())
    expect(result.current.status).toBe('idle')
  })

  it('narrows rows with prepare and writes another format with write', async () => {
    const onExported = vi.fn()
    const { result } = renderHook(() => useExport({ columns, fileName: 'contacts', onExported }))
    const write = vi.fn((picked: Row[], cols) => ({
      content: new Blob([picked.map((r) => r.name).join('|')]),
      extension: 'xlsx',
      type: 'application/test',
      columns: cols,
    }))
    let out: Awaited<ReturnType<typeof result.current.run>>
    await act(async () => {
      out = await result.current.run(rows, {
        prepare: (all) => all.filter((r) => r.id === 2),
        write,
      })
    })
    expect(write).toHaveBeenCalledTimes(1)
    expect(write.mock.calls[0]![0]).toEqual([rows[1]])
    expect(write.mock.calls[0]![1].map((c: { id: string }) => c.id)).toEqual(['id', 'name'])
    expect(out!.rowCount).toBe(1)
    expect(out!.fileName).toBe('contacts-2026-12-12.xlsx')
    expect(out!.csv).toBe('')
    expect(out!.content).toBeInstanceOf(Blob)
    expect(downloadFile).toHaveBeenCalledWith(
      out!.content,
      'contacts-2026-12-12.xlsx',
      'application/test',
    )
    expect(onExported).toHaveBeenCalledWith(out!)
  })

  it('reports errors thrown while writing', async () => {
    const onError = vi.fn()
    const { result } = renderHook(() => useExport({ columns, onError }))
    await act(async () => {
      await result.current.run(rows, {
        write: () => Promise.reject(new Error('PDF failed')),
      })
    })
    expect(result.current.status).toBe('error')
    expect(result.current.error?.message).toBe('PDF failed')
  })
})
