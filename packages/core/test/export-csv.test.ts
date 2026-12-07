import { readFixture } from '@klyneui/fixtures'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import {
  autoMap,
  parseCsv,
  toCleanCsv,
  toCsv,
  toRejectedCsv,
  validateRows,
  type TargetField,
} from '../src'

const fields: TargetField[] = [
  { key: 'name', label: 'Full name', required: true },
  { key: 'email', label: 'Email', required: true, schema: z.email('Not a valid email') },
  { key: 'signup', label: 'Signup date', schema: z.iso.date('Use YYYY-MM-DD') },
]

async function messyResult() {
  const table = parseCsv(readFixture('messyContacts'))
  const { mapping } = autoMap(table.headers, fields)
  return { table, result: await validateRows(table, mapping, fields) }
}

describe('toCsv', () => {
  it('quotes delimiters, quotes, newlines and edge spaces (RFC 4180, CRLF)', () => {
    expect(
      toCsv(
        ['a', 'b'],
        [
          ['x,y', 'say "hi"'],
          ['line\nbreak', ' pad '],
        ],
      ),
    ).toBe('a,b\r\n"x,y","say ""hi"""\r\n"line\nbreak"," pad "')
  })

  it('round-trips through parseCsv', () => {
    const rows = [
      ['José', '12,50', 'multi\nline'],
      ['', '"q"', ''],
    ]
    const t = parseCsv(toCsv(['a', 'b', 'c'], rows))
    expect(t.headers).toEqual(['a', 'b', 'c'])
    expect(t.rows).toEqual(rows)
  })
})

describe('toCleanCsv', () => {
  it('writes valid rows only, one column per field key', async () => {
    const { result } = await messyResult()
    expect(toCleanCsv(result, fields)).toBe(
      [
        'name,email,signup',
        'Ada Lovelace,ada@example.com,2024-01-05',
        'Grace Hopper,grace@example.com,2024-02-29',
      ].join('\r\n'),
    )
  })

  it('serialises schema output: numbers, dates, objects, and blanks for missing values', () => {
    const typed: TargetField[] = [
      { key: 'qty', label: 'Qty' },
      { key: 'at', label: 'At' },
      { key: 'tags', label: 'Tags' },
      { key: 'note', label: 'Note' },
    ]
    const csv = toCleanCsv(
      {
        valid: [
          {
            row: 0,
            line: 2,
            data: { qty: 42, at: new Date('2024-01-05T00:00:00Z'), tags: ['a', 'b'] },
          },
        ],
        errors: [],
      },
      typed,
    )
    expect(csv).toBe('qty,at,tags,note\r\n42,2024-01-05T00:00:00.000Z,"[""a"",""b""]",')
  })
})

describe('toRejectedCsv', () => {
  it('keeps the original columns and adds the file line and every error message', async () => {
    const { table, result } = await messyResult()
    const csv = toRejectedCsv(table, result, fields)
    expect(parseCsv(csv)).toMatchObject({
      headers: ['Full name', 'Email Address', 'Phone', 'Signup date', 'Line', 'Errors'],
      rows: [
        [
          'No Email',
          '',
          '555-0100',
          '05/01/2024',
          '3',
          'Email: Email is required; Signup date: Use YYYY-MM-DD',
        ],
        [
          'Bad Email',
          'not-an-email',
          '',
          '2024-13-40',
          '4',
          'Email: Not a valid email; Signup date: Use YYYY-MM-DD',
        ],
      ],
    })
  })

  it('can be re-imported: the original headers still auto-map', async () => {
    const { table, result } = await messyResult()
    const again = parseCsv(toRejectedCsv(table, result, fields))
    expect(autoMap(again.headers, fields).mapping).toEqual(autoMap(table.headers, fields).mapping)
  })

  it('writes just the header row when nothing was rejected', () => {
    const table = parseCsv('name\nAda')
    expect(toRejectedCsv(table, { valid: [], errors: [] }, fields)).toBe('name,Line,Errors')
  })
})
