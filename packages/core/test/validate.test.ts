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

    expect(valid.map((v) => v.data)).toEqual([
      { name: 'Ada Lovelace', email: 'ada@example.com', signup: '2024-01-05' },
      { name: 'Grace Hopper', email: 'grace@example.com', signup: '2024-02-29' },
    ])

    expect(errors).toEqual([
      { row: 1, field: 'email', message: 'Email is required' },
      { row: 1, field: 'signup', message: 'Use YYYY-MM-DD' },
      { row: 2, field: 'email', message: 'Not a valid email' },
      { row: 2, field: 'signup', message: 'Use YYYY-MM-DD' },
    ])
  })

  it('uses the schema output, so coercion works', async () => {
    const table = parseCsv('qty\n 42 ')
    const qty: TargetField = { key: 'qty', label: 'Qty', schema: z.coerce.number().int() }
    const { valid } = await validateRows(table, { qty: 0 }, [qty])
    expect(valid[0]?.data).toEqual({ qty: 42 })
  })
})
