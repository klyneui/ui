import { readFixture } from '@klyneui/fixtures'
import { describe, expect, it } from 'vitest'

import { parseCsv } from '../src'

describe('parseCsv', () => {
  it('strips the UTF-8 BOM and handles CRLF', () => {
    const t = parseCsv(readFixture('bomCrlf'))
    expect(t.headers).toEqual(['First Name', 'E-Mail', 'Age'])
    expect(t.rows).toEqual([
      ['Ada', 'ada@example.com', '36'],
      ['Grace', 'grace@example.com', '85'],
    ])
  })

  it('auto-detects ; delimiters and keeps decimal commas intact', () => {
    const t = parseCsv(readFixture('semicolon'))
    expect(t.delimiter).toBe(';')
    expect(t.rows[0]).toEqual(['José', 'jose@example.com', '12,50'])
  })

  it('keeps newlines and escaped quotes inside quoted fields', () => {
    const t = parseCsv(readFixture('quotedNewlines'))
    expect(t.rows[0]?.[1]).toBe('line one\nline two')
    expect(t.rows[1]?.[1]).toBe('says "hi"')
  })

  it('drops blank and all-empty lines', () => {
    const t = parseCsv(readFixture('messyContacts'))
    expect(t.rows).toHaveLength(4)
  })

  it('pads short rows and trims long rows to the header width', () => {
    const t = parseCsv(readFixture('raggedRows'))
    expect(t.headers).toEqual(['a', 'b', 'c', 'Column 4'])
    expect(t.rows[0]).toEqual(['1', '2', '', ''])
    expect(t.rows[1]).toEqual(['1', '2', '3', '4'])
  })

  it('de-duplicates repeated headers', () => {
    const t = parseCsv(readFixture('duplicateHeaders'))
    expect(t.headers).toEqual(['email', 'email (2)', 'name'])
  })

  it('returns an empty table for empty input', () => {
    expect(parseCsv('')).toMatchObject({ headers: [], rows: [] })
  })
})
