import { act, renderHook } from '@testing-library/react'
import * as z from 'zod'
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
  describe('editing', () => {
    const editFields: TargetField[] = [
      { key: 'name', label: 'Name', required: true },
      { key: 'email', label: 'Email', schema: z.email() },
    ]
    const people = 'Name,Email\nAda,ada@example.com\n,grace@example.com\n'

    async function loaded(fieldList: TargetField[] = editFields, text = people) {
      const hook = renderHook(() => useCsvImport(fieldList))
      await act(() => hook.result.current.loadFile(csv(text)))
      await act(async () => void (await hook.result.current.validate()))
      return hook
    }

    it('fixes an invalid row: the record moves to valid and its error goes', async () => {
      const { result } = await loaded()
      expect(result.current.result?.valid).toHaveLength(1)
      expect(result.current.result?.errors).toHaveLength(1)

      await act(() => result.current.editCell(1, 0, 'Grace'))

      expect(result.current.result?.valid).toHaveLength(2)
      expect(result.current.result?.valid[1]?.data).toEqual({
        name: 'Grace',
        email: 'grace@example.com',
      })
      expect(result.current.result?.errors).toEqual([])
      expect(result.current.edited.has('1:0')).toBe(true)
      expect(result.current.table?.rows[1]).toEqual(['Grace', 'grace@example.com'])
    })

    it('breaks a valid row when a required cell is cleared', async () => {
      const { result } = await loaded()
      await act(() => result.current.editCell(0, 0, '  '))

      expect(result.current.result?.valid.map((v) => v.row)).toEqual([])
      expect(result.current.result?.errors.map((e) => [e.row, e.message])).toEqual([
        [0, 'Name is required'],
        [1, 'Name is required'],
      ])
    })

    it('does not modify the previous table object', async () => {
      const { result } = await loaded()
      const before = result.current.table!
      await act(() => result.current.editCell(1, 0, 'Grace'))
      expect(before.rows[1]).toEqual(['', 'grace@example.com'])
      expect(result.current.table).not.toBe(before)
    })

    it('does nothing before the rows were validated', async () => {
      const { result } = renderHook(() => useCsvImport(editFields))
      await act(() => result.current.loadFile(csv(people)))
      await act(() => result.current.editCell(1, 0, 'Grace'))
      expect(result.current.table?.rows[1]).toEqual(['', 'grace@example.com'])
      expect(result.current.edited.size).toBe(0)
    })

    describe('slow checks', () => {
      /** A schema whose answer for chosen values waits until the test releases it. */
      function gatedSchema() {
        const gates = new Map<string, () => void>()
        const waiting = new Map<string, Promise<void>>()
        const schema = {
          '~standard': {
            version: 1 as const,
            vendor: 'test',
            validate: async (value: unknown) => {
              await waiting.get(String(value))
              return { value }
            },
          },
        }
        const hold = (value: string) => {
          waiting.set(value, new Promise<void>((r) => gates.set(value, r)))
        }
        return { schema, hold, release: (value: string) => gates.get(value)?.() }
      }

      it('ignores an older check when the same row is edited again', async () => {
        const { schema, hold, release } = gatedSchema()
        const { result } = await loaded([
          { key: 'name', label: 'Name', required: true, schema },
          { key: 'email', label: 'Email' },
        ])
        hold('First')
        hold('Second')

        let a!: Promise<void>
        let b!: Promise<void>
        act(() => {
          a = result.current.editCell(1, 0, 'First')
        })
        act(() => {
          b = result.current.editCell(1, 0, 'Second')
        })
        await act(async () => {
          release('Second')
          await b
        })
        await act(async () => {
          release('First')
          await a
        })

        expect(result.current.result?.valid[1]?.data).toMatchObject({ name: 'Second' })
        expect(result.current.checking).toBe(false)
      })

      it('reports checking while an edit is being checked', async () => {
        const { schema, hold, release } = gatedSchema()
        const { result } = await loaded([
          { key: 'name', label: 'Name', required: true, schema },
          { key: 'email', label: 'Email' },
        ])
        hold('Grace')
        expect(result.current.checking).toBe(false)

        let pending!: Promise<void>
        act(() => {
          pending = result.current.editCell(1, 0, 'Grace')
        })
        expect(result.current.checking).toBe(true)

        await act(async () => {
          release('Grace')
          await pending
        })
        expect(result.current.checking).toBe(false)
      })

      it('keeps a removed row out of the result when its check finishes later', async () => {
        const { schema, hold, release } = gatedSchema()
        const { result } = await loaded([
          { key: 'name', label: 'Name', required: true, schema },
          { key: 'email', label: 'Email' },
        ])
        hold('Grace')

        let pending!: Promise<void>
        act(() => {
          pending = result.current.editCell(1, 0, 'Grace')
        })
        act(() => result.current.removeRow(1))
        await act(async () => {
          release('Grace')
          await pending
        })

        expect(result.current.result?.valid.map((v) => v.row)).toEqual([0])
        expect(result.current.result?.errors).toEqual([])
        expect(result.current.checking).toBe(false)
      })

      it('applies edits to different rows that finish out of order', async () => {
        const { schema, hold, release } = gatedSchema()
        const { result } = await loaded(
          [
            { key: 'name', label: 'Name', required: true, schema },
            { key: 'email', label: 'Email' },
          ],
          'Name,Email\nAda,a@example.com\n,b@example.com\n',
        )
        hold('Slow')
        let slow!: Promise<void>
        act(() => {
          slow = result.current.editCell(0, 0, 'Slow')
        })
        await act(() => result.current.editCell(1, 0, 'Fast'))
        await act(async () => {
          release('Slow')
          await slow
        })

        expect(
          result.current.result?.valid.map((v) => [v.row, (v.data as { name: string }).name]),
        ).toEqual([
          [0, 'Slow'],
          [1, 'Fast'],
        ])
      })
    })

    describe('validate() while it is already running', () => {
      function holdNameAda() {
        let release!: () => void
        const gate = new Promise<void>((r) => (release = r))
        let hold = false
        const schema = {
          '~standard': {
            version: 1 as const,
            vendor: 'test',
            validate: async (value: unknown) => {
              if (hold && value === 'Ada') await gate
              return { value }
            },
          },
        }
        return { schema, release, start: () => void (hold = true) }
      }
      const slowFields = (schema: (typeof editFields)[number]['schema']): TargetField[] => [
        { key: 'name', label: 'Name', required: true, schema },
        { key: 'email', label: 'Email' },
      ]

      it('keeps the table and the result in agreement when a cell is edited meanwhile', async () => {
        const { schema, release, start } = holdNameAda()
        const { result } = await loaded(slowFields(schema))
        start()

        let validating!: Promise<unknown>
        act(() => {
          validating = result.current.validate()
        })
        await act(() => result.current.editCell(1, 0, 'Grace'))
        await act(async () => {
          release()
          await validating
        })

        const name = (row: number) => result.current.table?.rows[row]?.[0]
        const inResult = result.current.result?.valid.find((v) => v.row === 1)
        expect(name(1) === 'Grace').toBe(inResult !== undefined)
        expect(result.current.checking).toBe(false)
      })

      it('goes back to mapping when the mapping changes meanwhile', async () => {
        const { schema, release, start } = holdNameAda()
        const { result } = await loaded(slowFields(schema))
        start()

        let validating!: Promise<unknown>
        act(() => {
          validating = result.current.validate()
        })
        act(() => result.current.setColumn('email', null))
        await act(async () => {
          release()
          await validating
        })

        expect(result.current.status).toBe('mapping')
        expect(result.current.result).toBeNull()
      })

      it('goes to the error state when checking the rows throws', async () => {
        const schema = {
          '~standard': {
            version: 1 as const,
            vendor: 'test',
            validate: async (): Promise<never> => {
              throw new Error('schema exploded')
            },
          },
        }
        const { result } = renderHook(() => useCsvImport(slowFields(schema)))
        await act(() => result.current.loadFile(csv(people)))
        await act(async () => void (await result.current.validate().catch(() => null)))

        expect(result.current.status).toBe('error')
        expect(result.current.error).toBe('schema exploded')
      })

      it('ignores the outcome when reset() is called meanwhile', async () => {
        const { schema, release, start } = holdNameAda()
        const { result } = await loaded(slowFields(schema))
        start()

        let validating!: Promise<unknown>
        act(() => {
          validating = result.current.validate()
        })
        act(() => result.current.reset())
        await act(async () => {
          release()
          await validating
        })

        expect(result.current.result).toBeNull()
        expect(result.current.status).toBe('idle')
      })
    })

    it('removeRow leaves the row out of the result, restoreRows brings it back', async () => {
      const { result } = await loaded()

      act(() => result.current.removeRow(0))
      expect(result.current.removed).toEqual(new Set([0]))
      expect(result.current.result?.valid).toEqual([])
      expect(result.current.result?.errors).toHaveLength(1)

      act(() => result.current.removeRow(1))
      expect(result.current.result?.errors).toEqual([])

      await act(async () => result.current.restoreRows())
      expect(result.current.removed.size).toBe(0)
      expect(result.current.result?.valid.map((v) => v.row)).toEqual([0])
      expect(result.current.result?.errors.map((e) => e.row)).toEqual([1])
    })

    it('restores only the listed rows', async () => {
      const { result } = await loaded()

      act(() => result.current.removeRow(0))
      act(() => result.current.removeRow(1))
      expect(result.current.removed).toEqual(new Set([0, 1]))

      await act(async () => result.current.restoreRows([1]))
      expect(result.current.removed).toEqual(new Set([0]))
      expect(result.current.result?.errors.map((e) => e.row)).toEqual([1])
      expect(result.current.result?.valid).toEqual([])
    })

    it('does not edit a removed row', async () => {
      const { result } = await loaded()
      act(() => result.current.removeRow(1))
      await act(() => result.current.editCell(1, 0, 'Grace'))
      expect(result.current.table?.rows[1]).toEqual(['', 'grace@example.com'])
      expect(result.current.result?.valid.map((v) => v.row)).toEqual([0])
    })

    it('keeps edits when the mapping changes and the rows are checked again', async () => {
      const { result } = await loaded()
      await act(() => result.current.editCell(1, 0, 'Grace'))

      act(() => result.current.setColumn('email', null))
      act(() => result.current.setColumn('email', 1))
      expect(result.current.result).toBeNull()
      await act(async () => void (await result.current.validate()))

      expect(result.current.result?.valid.map((v) => v.data)).toEqual([
        { name: 'Ada', email: 'ada@example.com' },
        { name: 'Grace', email: 'grace@example.com' },
      ])
      expect(result.current.edited.has('1:0')).toBe(true)
    })

    it('validate() leaves removed rows out', async () => {
      const { result } = await loaded()
      act(() => result.current.removeRow(0))
      await act(async () => void (await result.current.validate()))
      expect(result.current.result?.valid).toEqual([])
      expect(result.current.result?.errors.map((e) => e.row)).toEqual([1])
    })

    it('loading another file clears edits and removed rows', async () => {
      const { result } = await loaded()
      await act(() => result.current.editCell(1, 0, 'Grace'))
      act(() => result.current.removeRow(0))

      await act(() => result.current.loadFile(csv('Name\nBob\n', 'other.csv')))
      expect(result.current.edited.size).toBe(0)
      expect(result.current.removed.size).toBe(0)
    })

    it('reset clears edits and removed rows', async () => {
      const { result } = await loaded()
      await act(() => result.current.editCell(1, 0, 'Grace'))
      act(() => result.current.removeRow(0))

      act(() => result.current.reset())
      expect(result.current.edited.size).toBe(0)
      expect(result.current.removed.size).toBe(0)
      expect(result.current.checking).toBe(false)
    })
  })
})
