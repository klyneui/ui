import Papa from 'papaparse'

import type { ParsedTable, TargetField, ValidationResult } from './types'

/** Serialise a header row + rows to RFC 4180 CSV (CRLF, quotes only where needed). */
export function toCsv(headers: string[], rows: string[][]): string {
  // Unparsing an array of arrays (header first) avoids Papa's trailing newline when rows is empty.
  return Papa.unparse([headers, ...rows], { newline: '\r\n' })
}

/**
 * The rows that passed validation, in your target shape: one column per field key, holding
 * the schema output (so coerced numbers/dates are written, not the raw cell).
 */
export function toCleanCsv<T>(result: ValidationResult<T>, fields: TargetField[]): string {
  const keys = fields.map((f) => f.key)
  const rows = result.valid.map(({ data }) =>
    keys.map((key) => formatValue((data as Record<string, unknown>)[key])),
  )
  return toCsv(keys, rows)
}

/**
 * The rows that failed, exactly as they were in the file, plus a "Line" column (original file
 * line) and an "Errors" column. Users can fix it in Excel and import it again: the original
 * headers are kept, so the columns auto-map the same way.
 */
export function toRejectedCsv<T>(
  table: ParsedTable,
  result: ValidationResult<T>,
  fields: TargetField[],
): string {
  const labels = new Map(fields.map((f) => [f.key, f.label]))
  const byRow = new Map<number, { line: number; messages: string[] }>()
  for (const e of result.errors) {
    const entry = byRow.get(e.row) ?? { line: e.line, messages: [] }
    entry.messages.push(`${labels.get(e.field) ?? e.field}: ${e.message}`)
    byRow.set(e.row, entry)
  }

  const rows = [...byRow.keys()]
    .sort((a, b) => a - b)
    .map((row) => {
      const { line, messages } = byRow.get(row)!
      return [...(table.rows[row] ?? []), String(line), messages.join('; ')]
    })
  return toCsv([...table.headers, 'Line', 'Errors'], rows)
}

function formatValue(value: unknown): string {
  if (value == null) return ''
  if (value instanceof Date) return value.toISOString()
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}
