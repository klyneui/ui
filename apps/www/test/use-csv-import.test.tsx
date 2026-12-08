import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { useCsvImport } from '@/hooks/use-csv-import'
import { parseCsvFile, type ParsedTable, type TargetField } from '@/lib/importer'

const fields: TargetField[] = [
  { key: 'name', label: 'Name', required: true },
  { key: 'email', label: 'Email' },
]

const csv = (text: string, name = 'people.csv') => new File([text], name, { type: 'text/csv' })

describe('useCsvImport', () => {
  it('parses CSV by default and suggests a mapping', async () => {
    const { result } = renderHook(() => useCsvImport(fields))
    await act(() => result.current.loadFile(csv('Name,E-mail\nAda,ada@example.com\n')))

    expect(result.current.status).toBe('mapping')
    expect(result.current.table?.headers).toEqual(['Name', 'E-mail'])
    expect(result.current.mapping).toEqual({ name: 0, email: 1 })
  })

  it('uses the parse option instead of the CSV parser', async () => {
    const table: ParsedTable = {
      headers: ['Email', 'Full name'],
      rows: [['ada@example.com', 'Ada']],
      rowNumbers: [2],
      delimiter: '',
    }
    const seen: File[] = []
    const parse = async (file: File) => {
      seen.push(file)
      return table
    }
    const file = csv('not used', 'people.xlsx')

    const { result } = renderHook(() => useCsvImport(fields, { parse }))
    await act(() => result.current.loadFile(file))

    expect(seen).toEqual([file])
    expect(result.current.table).toBe(table)
    expect(result.current.mapping).toEqual({ name: 1, email: 0 })
  })

  it('accepts a parser that takes its own options, such as parseCsvFile', async () => {
    const { result } = renderHook(() => useCsvImport(fields, { parse: parseCsvFile }))
    await act(() => result.current.loadFile(csv('Name\nAda\n')))
    expect(result.current.table?.rows).toEqual([['Ada']])
  })

  it('shows the parse error message and goes to the error state', async () => {
    const parse = async () => {
      throw new Error('This is not an .xlsx file.')
    }
    const { result } = renderHook(() => useCsvImport(fields, { parse }))
    await act(() => result.current.loadFile(csv('x', 'broken.xlsx')))

    expect(result.current.status).toBe('error')
    expect(result.current.error).toBe('This is not an .xlsx file.')
    expect(result.current.table).toBeNull()
  })

  it('uses the latest parse function after a re-render', async () => {
    const tableFor = (header: string): ParsedTable => ({
      headers: [header],
      rows: [['x']],
      rowNumbers: [2],
      delimiter: '',
    })
    const { result, rerender } = renderHook(
      ({ header }) => useCsvImport(fields, { parse: async () => tableFor(header) }),
      { initialProps: { header: 'First' } },
    )
    rerender({ header: 'Second' })
    await act(() => result.current.loadFile(csv('x')))

    expect(result.current.table?.headers).toEqual(['Second'])
  })

  describe('cancelling a parse (large files take a while)', () => {
    /** A parse that waits until the test resolves it, and records the signal it was given. */
    function controllableParse() {
      const calls: { file: File; signal: AbortSignal; resolve: (t: ParsedTable) => void }[] = []
      const parse = (file: File, { signal }: { signal: AbortSignal }) =>
        new Promise<ParsedTable>((resolve, reject) => {
          calls.push({ file, signal, resolve })
          signal.addEventListener('abort', () =>
            reject(new DOMException('Parsing was cancelled', 'AbortError')),
          )
        })
      return { calls, parse }
    }
    const tableNamed = (header: string): ParsedTable => ({
      headers: [header],
      rows: [['x']],
      rowNumbers: [2],
      delimiter: ',',
    })

    it('aborts the previous parse when another file is loaded, and keeps the newer file', async () => {
      const { calls, parse } = controllableParse()
      const { result } = renderHook(() => useCsvImport(fields, { parse }))

      let first!: Promise<void>
      act(() => {
        first = result.current.loadFile(csv('a', 'first.csv'))
      })
      let second!: Promise<void>
      act(() => {
        second = result.current.loadFile(csv('b', 'second.csv'))
      })
      expect(calls[0]?.signal.aborted).toBe(true)

      await act(async () => {
        calls[1]?.resolve(tableNamed('Second'))
        await Promise.all([first, second])
      })
      expect(result.current.status).toBe('mapping')
      expect(result.current.table?.headers).toEqual(['Second'])
      expect(result.current.error).toBeNull()
    })

    it('ignores a result that arrives after a newer file was loaded', async () => {
      // A parse function that doesn't listen to the signal and finishes anyway.
      const resolvers: ((t: ParsedTable) => void)[] = []
      const parse = () => new Promise<ParsedTable>((resolve) => resolvers.push(resolve))
      const { result } = renderHook(() => useCsvImport(fields, { parse }))

      act(() => void result.current.loadFile(csv('a', 'first.csv')))
      act(() => void result.current.loadFile(csv('b', 'second.csv')))
      await act(async () => resolvers[1]?.(tableNamed('Second')))
      await act(async () => resolvers[0]?.(tableNamed('First')))

      expect(result.current.table?.headers).toEqual(['Second'])
    })

    it('cancel() stops the running parse and goes back to idle without an error', async () => {
      const { calls, parse } = controllableParse()
      const { result } = renderHook(() => useCsvImport(fields, { parse }))

      let loading!: Promise<void>
      act(() => {
        loading = result.current.loadFile(csv('a'))
      })
      expect(result.current.status).toBe('parsing')

      await act(async () => {
        result.current.cancel()
        await loading
      })
      expect(calls[0]?.signal.aborted).toBe(true)
      expect(result.current.status).toBe('idle')
      expect(result.current.error).toBeNull()
    })

    it('aborts the running parse when the component unmounts', () => {
      const { calls, parse } = controllableParse()
      const { result, unmount } = renderHook(() => useCsvImport(fields, { parse }))

      act(() => void result.current.loadFile(csv('a')))
      unmount()

      expect(calls[0]?.signal.aborted).toBe(true)
    })
  })
})
