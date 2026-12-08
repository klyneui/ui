import { describe, expect, it } from 'vitest'

import { buildTable } from '../src'

describe('buildTable (shared by every parser: records + source lines → ParsedTable)', () => {
  it('uses the first record as headers and keeps each row’s source line', () => {
    const t = buildTable(
      [
        ['Name', 'Email'],
        ['Ada', 'ada@example.com'],
        ['Grace', 'grace@example.com'],
      ],
      [1, 2, 5],
      { delimiter: ',' },
    )
    expect(t).toEqual({
      headers: ['Name', 'Email'],
      rows: [
        ['Ada', 'ada@example.com'],
        ['Grace', 'grace@example.com'],
      ],
      rowNumbers: [2, 5],
      delimiter: ',',
    })
  })

  it('drops blank and whitespace-only records together with their line numbers', () => {
    const t = buildTable([[''], ['Name'], ['  ', ''], ['Ada']], [1, 2, 3, 4], { delimiter: ',' })
    expect(t.headers).toEqual(['Name'])
    expect(t.rows).toEqual([['Ada']])
    expect(t.rowNumbers).toEqual([4])
  })

  it('names empty headers, de-duplicates repeats and widens to the longest record', () => {
    const t = buildTable(
      [
        ['Email', '', 'Email'],
        ['a', 'b', 'c', 'd'],
      ],
      [1, 2],
      { delimiter: ',' },
    )
    expect(t.headers).toEqual(['Email', 'Column 2', 'Email (2)', 'Column 4'])
    expect(t.rows).toEqual([['a', 'b', 'c', 'd']])
  })

  it('pads short rows', () => {
    const t = buildTable([['A', 'B', 'C'], ['1']], [1, 2], { delimiter: ',' })
    expect(t.rows).toEqual([['1', '', '']])
  })

  it('generates headers when hasHeaders is false', () => {
    const t = buildTable([['Ada', '36']], [7], { delimiter: ',', hasHeaders: false })
    expect(t.headers).toEqual(['Column 1', 'Column 2'])
    expect(t.rows).toEqual([['Ada', '36']])
    expect(t.rowNumbers).toEqual([7])
  })

  it('returns an empty table when every record is blank', () => {
    expect(buildTable([[''], []], [1, 2], { delimiter: '' })).toEqual({
      headers: [],
      rows: [],
      rowNumbers: [],
      delimiter: '',
    })
  })

  // Math.max(...rows) passes one argument per row, and V8 (Chrome, Node) has an argument
  // limit: tables over ~120k rows crashed with "Maximum call stack size exceeded".
  it('handles 200,000 rows without overflowing the call stack', () => {
    const records = [['Name', 'Email']]
    for (let i = 0; i < 200_000; i++) records.push([`Person ${i}`, `p${i}@example.com`])
    const lines = records.map((_, i) => i + 1)

    const t = buildTable(records, lines, { delimiter: ',' })

    expect(t.rows).toHaveLength(200_000)
    expect(t.rows.at(-1)).toEqual(['Person 199999', 'p199999@example.com'])
  })
})
