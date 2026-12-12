import { parseCsv } from '@verdeui/core'
import { readFixture } from '@verdeui/fixtures'
import { describe, expect, it, vi } from 'vitest'

import {
  csvLines,
  downloadFile,
  exportFileName,
  formatCell,
  toCsv,
  toCsvStream,
  type ExportColumn,
} from '../src'

const people = [
  { id: 1, name: 'Ada Lovelace', email: 'ada@example.com' },
  { id: 2, name: 'Grace Hopper', email: 'grace@example.com' },
]

const quoting = [
  { note: 'Hello, world' },
  { note: 'She said "hi"' },
  { note: 'two\nlines' },
  { note: ' padded ' },
  { note: '' },
]

describe('toCsv fixtures', () => {
  it('writes plain rows with CRLF and no trailing newline', () => {
    expect(toCsv(people)).toBe(readFixture('exportBasic'))
  })

  it('quotes only cells that need it, and a lone empty cell', () => {
    expect(toCsv(quoting)).toBe(readFixture('exportQuoting'))
  })

  it('writes a European Excel file with a BOM and semicolons', () => {
    const rows = [
      { name: 'Zoë Ångström', city: 'Malmö' },
      { name: 'A; B', city: 'Köln' },
    ]
    expect(toCsv(rows, undefined, { delimiter: ';', bom: true })).toBe(readFixture('exportExcel'))
  })

  it('neutralises cells that would run as formulas, but not numbers', () => {
    const rows = ['=SUM(A1:A2)', '+1', '-2', '@cmd', '\tx', -5, 'safe'].map((v) => ({ v }))
    expect(toCsv(rows)).toBe(readFixture('exportFormulas'))
  })

  it('reads back through the importer unchanged', () => {
    // The importer skips rows with every cell empty, so leave the lone empty row out here.
    const rows = quoting.filter((r) => r.note !== '')
    const table = parseCsv(toCsv(rows))
    expect(table.headers).toEqual(['note'])
    expect(table.rows.map((r) => r[0])).toEqual(rows.map((r) => r.note))
  })
})

describe('columns', () => {
  it('picks, renames, computes and formats columns', () => {
    const columns: ExportColumn<(typeof people)[number]>[] = [
      { key: 'name', header: 'Full name' },
      { header: 'Domain', value: (row) => row.email.split('@')[1] },
      { key: 'id', header: 'ID', format: (v) => `#${String(v).padStart(3, '0')}` },
      { header: 'Row', value: (_, i) => i + 1 },
    ]
    expect(toCsv(people, columns, { newline: '\n' })).toBe(
      'Full name,Domain,ID,Row\nAda Lovelace,example.com,#001,1\nGrace Hopper,example.com,#002,2',
    )
  })

  it('accepts plain keys and uses every key in the order first seen', () => {
    expect(toCsv(people, ['email'], { newline: '\n' })).toBe(
      'email\nada@example.com\ngrace@example.com',
    )
    expect(toCsv([{ a: 1 }, { b: 2, a: 3 }], undefined, { newline: '\n' })).toBe('a,b\n1,\n3,2')
  })

  it('leaves the header out and can quote everything', () => {
    expect(toCsv(people.slice(0, 1), ['id', 'name'], { header: false, quote: 'all' })).toBe(
      '"1","Ada Lovelace"',
    )
  })

  it('writes nothing but the header for no rows', () => {
    expect(toCsv([], ['a', 'b'])).toBe('a,b')
    expect(toCsv([])).toBe('')
  })
})

describe('formatCell', () => {
  const date = new Date(2026, 11, 12, 12, 30)

  it('formats each kind of value', () => {
    expect(formatCell(null)).toBe('')
    expect(formatCell(undefined, { nullValue: 'N/A' })).toBe('N/A')
    expect(formatCell(3.5)).toBe('3.5')
    expect(formatCell(Number.NaN)).toBe('')
    expect(formatCell(Infinity)).toBe('')
    expect(formatCell(10n)).toBe('10')
    expect(formatCell(true)).toBe('true')
    expect(formatCell(false, { booleans: ['Yes', 'No'] })).toBe('No')
    expect(formatCell(['a', 1, null])).toBe('a, 1, ')
    expect(formatCell({ a: 1 })).toBe('{"a":1}')
  })

  it('formats dates as ISO, a calendar date or your way', () => {
    expect(formatCell(date)).toBe(date.toISOString())
    expect(formatCell(date, { dates: 'date' })).toBe('2026-12-12')
    expect(formatCell(date, { dates: (d) => String(d.getFullYear()) })).toBe('2026')
    expect(formatCell(new Date('nope'))).toBe('')
  })

  it('can turn formula protection off', () => {
    expect(toCsv([{ v: '=1+1' }], undefined, { sanitize: false })).toBe('v\r\n=1+1')
  })
})

describe('streaming', () => {
  it('yields the header first, then a line per row', () => {
    expect([...csvLines(people, ['id'], { newline: '\n', bom: true })]).toEqual([
      '﻿id',
      '\n1',
      '\n2',
    ])
  })

  it('streams async rows as UTF-8 bytes', async () => {
    async function* rows() {
      yield { id: 1, name: 'Zoë' }
      yield { id: 2, name: 'Ada' }
    }
    const text = await new Response(toCsvStream(rows(), ['id', 'name'])).text()
    expect(text).toBe('id,name\r\n1,Zoë\r\n2,Ada')
  })

  it('takes columns from the first row when streaming without columns', async () => {
    const text = await new Response(toCsvStream(people)).text()
    expect(text).toBe(readFixture('exportBasic'))
  })
})

describe('files', () => {
  it('builds a dated, safe file name', () => {
    const date = new Date(2026, 11, 12)
    expect(exportFileName('Contacts', { date })).toBe('contacts-2026-12-12.csv')
    expect(exportFileName('Q4 report: “Sales”!', { date, extension: 'txt' })).toBe(
      'q4-report-sales-2026-12-12.txt',
    )
    expect(exportFileName('', { date })).toBe('export-2026-12-12.csv')
    expect(exportFileName('People', { date: false })).toBe('people.csv')
  })

  it('downloads through a temporary link', () => {
    const click = vi.fn()
    const link = { click, href: '', download: '', remove: vi.fn(), style: {} }
    const doc = {
      createElement: vi.fn(() => link),
      body: { append: vi.fn() },
    }
    const createObjectURL = vi.fn(() => 'blob:1')
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('document', doc)
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }))
    vi.useFakeTimers()
    downloadFile('a,b', 'x.csv')
    expect(link.download).toBe('x.csv')
    expect(link.href).toBe('blob:1')
    expect(click).toHaveBeenCalled()
    vi.runAllTimers()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:1')
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
})
