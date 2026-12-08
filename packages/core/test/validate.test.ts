import { readFixture } from '@klyneui/fixtures'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { autoMap, parseCsv, validateRows, type TargetField } from '../src'

// zod v4 implements Standard Schema, so it plugs in directly.
const fields: TargetField[] = [
  { key: 'name', label: 'Full name', required: true },
  { key: 'email', label: 'Email', required: true, schema: z.email('Not a valid email') },
  { key: 'signup', label: 'Signup date', schema: z.iso.date('Use YYYY-MM-DD') },
]

describe('validateRows (end to end on a messy file)', () => {
  it('splits valid rows from row-level errors', async () => {
    const table = parseCsv(readFixture('messyContacts'))
    const { mapping } = autoMap(table.headers, fields)
    const { valid, errors } = await validateRows(table, mapping, fields)

    expect(valid).toEqual([
      {
        row: 0,
        line: 2,
        data: { name: 'Ada Lovelace', email: 'ada@example.com', signup: '2024-01-05' },
      },
      // Grace is on line 7 of the file: the blank and ",,," lines before her were dropped
      {
        row: 3,
        line: 7,
        data: { name: 'Grace Hopper', email: 'grace@example.com', signup: '2024-02-29' },
      },
    ])

    expect(errors).toEqual([
      { row: 1, line: 3, field: 'email', message: 'Email is required' },
      { row: 1, line: 3, field: 'signup', message: 'Use YYYY-MM-DD' },
      { row: 2, line: 4, field: 'email', message: 'Not a valid email' },
      { row: 2, line: 4, field: 'signup', message: 'Use YYYY-MM-DD' },
    ])
  })

  it('reports the line where a multi-line row starts', async () => {
    const table = parseCsv(readFixture('lineNumbers'))
    const name: TargetField = {
      key: 'name',
      label: 'Name',
      schema: z.string().refine((v) => v !== 'Bob', 'Not Bob'),
    }
    const { errors } = await validateRows(table, { name: 0 }, [name])
    expect(errors).toEqual([{ row: 1, line: 5, field: 'name', message: 'Not Bob' }])
  })

  it('uses the schema output, so coercion works', async () => {
    const table = parseCsv('qty\n 42 ')
    const qty: TargetField = { key: 'qty', label: 'Qty', schema: z.coerce.number().int() }
    const { valid } = await validateRows(table, { qty: 0 }, [qty])
    expect(valid[0]?.data).toEqual({ qty: 42 })
  })
})

describe('validateRows on large files', () => {
  // A schema that takes ~1 ms per value, like a real one on a slow phone.
  const slow: TargetField = {
    key: 'name',
    label: 'Name',
    schema: {
      '~standard': {
        version: 1,
        vendor: 'test',
        validate: (value: unknown) => {
          const end = performance.now() + 1
          while (performance.now() < end) {
            // busy: block the thread like real validation work does
          }
          return { value }
        },
      },
    },
  }

  it('lets the browser run timers (and repaint) while it works', async () => {
    const table = {
      headers: ['Name'],
      rows: Array.from({ length: 100 }, (_, i) => [`Person ${i}`]),
      rowNumbers: Array.from({ length: 100 }, (_, i) => i + 2),
      delimiter: ',',
    }
    let timerFired = false
    setTimeout(() => (timerFired = true), 0)

    let firedBeforeEnd = false
    await validateRows(table, { name: 0 }, [slow]).then(() => (firedBeforeEnd = timerFired))

    expect(firedBeforeEnd).toBe(true)
  })
})
