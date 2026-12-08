import type { ParsedTable } from './types'

export interface BuildTableOptions {
  /** Treat the first non-blank record as headers (default true). When false: "Column 1"… */
  hasHeaders?: boolean
  /** Stored on the table as-is; parsers without a delimiter (Excel) pass "". */
  delimiter: string
}

/**
 * Turns raw records into a ParsedTable. Shared by every parser so CSV and Excel files produce
 * identical tables: blank (whitespace-only) records are dropped, headers are named and
 * de-duplicated ("Email", "Email (2)"), and every row is padded to the widest record.
 *
 * @param records raw cell values, one array per record (row)
 * @param lines   for each record, the 1-based line/row in the source file it came from
 */
export function buildTable(
  records: string[][],
  lines: number[],
  options: BuildTableOptions,
): ParsedTable {
  const { hasHeaders = true, delimiter } = options

  const kept: string[][] = []
  const keptLines: number[] = []
  records.forEach((record, i) => {
    if (isBlank(record)) return
    kept.push(record)
    keptLines.push(lines[i] ?? 0)
  })

  if (kept.length === 0) {
    return { headers: [], rows: [], rowNumbers: [], delimiter }
  }

  // A loop, not Math.max(...): spreading one argument per row overflows V8's stack past ~120k rows.
  let width = 0
  for (const record of kept) width = Math.max(width, record.length)
  const headers = hasHeaders
    ? normalizeHeaders(kept[0] ?? [], width)
    : Array.from({ length: width }, (_, i) => `Column ${i + 1}`)

  const start = hasHeaders ? 1 : 0
  return {
    headers,
    rows: kept.slice(start).map((r) => padRow(r, headers.length)),
    rowNumbers: keptLines.slice(start),
    delimiter,
  }
}

/** Nothing but whitespace (same rule as Papa's `skipEmptyLines: 'greedy'`). */
function isBlank(record: string[]): boolean {
  return record.every((field) => field.trim() === '')
}

function normalizeHeaders(raw: string[], width: number): string[] {
  const seen = new Map<string, number>()
  return Array.from({ length: width }, (_, i) => {
    const base = (raw[i] ?? '').trim() || `Column ${i + 1}`
    const count = seen.get(base) ?? 0
    seen.set(base, count + 1)
    // de-duplicate: "Email", "Email (2)"
    return count === 0 ? base : `${base} (${count + 1})`
  })
}

function padRow(row: string[], width: number): string[] {
  if (row.length === width) return row
  if (row.length > width) return row.slice(0, width)
  return [...row, ...Array<string>(width - row.length).fill('')]
}
