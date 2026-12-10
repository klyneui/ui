import { readFixture } from '@verdeui/fixtures'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import {
  autoMap,
  parseCsv,
  validateRow,
  validateRows,
  type CellError,
  type TargetField,
  type ValidRow,
} from '../src'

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

describe('validateRow', () => {
  const mapping = { name: 0, email: 1 }

  it('returns the typed record for a valid row', async () => {
    const t = parseCsv('Name,Email\nAda,ada@example.com')
    expect(await validateRow(t, 0, mapping, fields)).toEqual({
      valid: { row: 0, line: 2, data: { name: 'Ada', email: 'ada@example.com' } },
      errors: [],
    })
  })

  it('returns every error of an invalid row and no record', async () => {
    const t = parseCsv('Name,Email\n,nope')
    const result = await validateRow(t, 0, mapping, fields)
    expect(result.valid).toBeUndefined()
    expect(result.errors).toEqual([
      { row: 0, line: 2, field: 'name', message: 'Full name is required' },
      { row: 0, line: 2, field: 'email', message: 'Not a valid email' },
    ])
  })

  it('treats a whitespace-only required cell as missing', async () => {
    const t = parseCsv('Name,Email\n"   ",a@b.co')
    const result = await validateRow(t, 0, mapping, fields)
    expect(result.errors).toEqual([
      { row: 0, line: 2, field: 'name', message: 'Full name is required' },
    ])
  })

  it('validateRows gives the same result as validateRow on every row', async () => {
    const table = parseCsv(readFixture('messyContacts'))
    const { mapping: m } = autoMap(table.headers, fields)
    const expected = { valid: [] as ValidRow[], errors: [] as CellError[] }
    for (let row = 0; row < table.rows.length; row++) {
      const r = await validateRow(table, row, m, fields)
      if (r.valid) expected.valid.push(r.valid)
      expected.errors.push(...r.errors)
    }
    expect(await validateRows(table, m, fields)).toEqual(expected)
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
