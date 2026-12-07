import Papa from 'papaparse'

import type { ParsedTable } from './types'

export interface ParseCsvOptions {
  /** Treat the first row as headers (default true). When false, headers are "Column 1"… */
  hasHeaders?: boolean
  /** Force a delimiter instead of auto-detecting. */
  delimiter?: string
}

const BOM = '﻿'
const DELIMITERS = [',', ';', '\t', '|']
const LINE_BREAK = /\r\n|\r|\n/g

/**
 * Parse CSV/TSV text into a table of raw strings.
 * Handles: UTF-8 BOM, CRLF, `,` `;` `\t` `|` delimiters, quoted fields with newlines,
 * blank lines, and ragged rows (padded/trimmed to header width).
 * `rowNumbers` records the original file line of every row, for error messages.
 */
export function parseCsv(text: string, options: ParseCsvOptions = {}): ParsedTable {
  const { hasHeaders = true } = options
  const input = text.startsWith(BOM) ? text.slice(1) : text
  const delimiter = options.delimiter ?? detectDelimiter(input)

  // Keep empty lines here (skipEmptyLines: false) so every record can be traced back to its
  // line; blank and all-empty records are dropped below instead.
  const { data } = Papa.parse<string[]>(input, { delimiter, skipEmptyLines: false })

  const records: string[][] = []
  const lines: number[] = []
  let line = 1
  for (const record of data) {
    if (!isBlank(record)) {
      records.push(record)
      lines.push(line)
    }
    // A record covers one line plus one per line break inside its (quoted) fields.
    line += 1 + countLineBreaks(record)
  }

  if (records.length === 0) {
    return { headers: [], rows: [], rowNumbers: [], delimiter }
  }

  const width = Math.max(...records.map((r) => r.length))
  const headers = hasHeaders
    ? normalizeHeaders(records[0] ?? [], width)
    : Array.from({ length: width }, (_, i) => `Column ${i + 1}`)

  const start = hasHeaders ? 1 : 0
  const rows = records.slice(start).map((r) => padRow(r, headers.length))
  const rowNumbers = lines.slice(start)

  return { headers, rows, rowNumbers, delimiter }
}

/** Read a browser File/Blob and parse it. */
export async function parseCsvFile(file: Blob, options?: ParseCsvOptions): Promise<ParsedTable> {
  return parseCsv(await file.text(), options)
}

/** Papa's guesser only looks at the first rows, so a 1-row preview parse is enough. */
function detectDelimiter(input: string): string {
  return Papa.parse(input, {
    delimiter: '',
    delimitersToGuess: DELIMITERS,
    skipEmptyLines: 'greedy',
    preview: 1,
  }).meta.delimiter
}

/** Same rule as Papa's `skipEmptyLines: 'greedy'`: nothing but whitespace. */
function isBlank(record: string[]): boolean {
  return record.every((field) => field.trim() === '')
}

function countLineBreaks(record: string[]): number {
  let count = 0
  for (const field of record) count += field.match(LINE_BREAK)?.length ?? 0
  // Mixed line endings: when Papa splits on "\n", a CRLF row leaves a stray "\r" at the end of
  // its last field. That is part of the row terminator, not an extra line.
  if (record.at(-1)?.endsWith('\r')) count -= 1
  return count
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
