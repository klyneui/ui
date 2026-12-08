import { readFixture } from '@klyneui/fixtures'
import { describe, expect, it } from 'vitest'

import { parseCsv, parseCsvFile } from '../src'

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
    expect(parseCsv('')).toMatchObject({ headers: [], rows: [], rowNumbers: [] })
  })
})

describe('parseCsv rowNumbers (1-based line in the original file where each row starts)', () => {
  it('skips the header line', () => {
    expect(parseCsv(readFixture('bomCrlf')).rowNumbers).toEqual([2, 3])
  })

  it('counts blank and all-empty lines that were dropped', () => {
    // header=1, Ada=2, No Email=3, Bad Email=4, blank=5, ",,,"=6, Grace=7
    expect(parseCsv(readFixture('messyContacts')).rowNumbers).toEqual([2, 3, 4, 7])
  })

  it('counts the extra lines inside quoted multi-line fields', () => {
    expect(parseCsv(readFixture('quotedNewlines')).rowNumbers).toEqual([2, 4])
  })

  it('handles leading blank lines, whitespace-only lines and a 3-line field together', () => {
    const t = parseCsv(readFixture('lineNumbers'))
    expect(t.headers).toEqual(['name', 'notes'])
    expect(t.rows.map((r) => r[0])).toEqual(['Ada', 'Bob', 'Cy'])
    expect(t.rowNumbers).toEqual([3, 5, 9])
  })

  it('counts CRLF and lone CR inside quoted fields as one line break each', () => {
    const t = parseCsv('a,b\r\n1,"x\r\ny\rz"\r\n2,w\r\n')
    expect(t.rows[0]?.[1]).toBe('x\r\ny\rz')
    expect(t.rowNumbers).toEqual([2, 5])
  })

  it('does not count the stray \\r of a CRLF row in an LF file as a line', () => {
    expect(parseCsv('a,b\n1,2\r\n3,4\n').rowNumbers).toEqual([2, 3])
  })

  it('starts at line 1 when there is no header row', () => {
    expect(parseCsv('\n1,2\n3,4', { hasHeaders: false }).rowNumbers).toEqual([2, 3])
  })

  it('stays aligned with rows for a forced delimiter', () => {
    const t = parseCsv('a|b\n\n1|2', { delimiter: '|' })
    expect(t.rows).toEqual([['1', '2']])
    expect(t.rowNumbers).toEqual([3])
  })
})

describe('parseCsvFile with an AbortSignal', () => {
  it('rejects with an AbortError instead of parsing when the signal has aborted', async () => {
    const file = new File(['Name\nAda\n'], 'people.csv')
    await expect(parseCsvFile(file, { signal: AbortSignal.abort() })).rejects.toMatchObject({
      name: 'AbortError',
    })
  })
})
