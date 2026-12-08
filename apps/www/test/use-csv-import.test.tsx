import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { useCsvImport } from '@/hooks/use-csv-import'
import type { ParsedTable, TargetField } from '@/lib/importer'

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
})
