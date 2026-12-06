import Papa from 'papaparse'

import type { ParsedTable } from './types'

export interface ParseCsvOptions {
  /** Treat the first row as headers (default true). When false, headers are "Column 1"… */
  hasHeaders?: boolean
  /** Force a delimiter instead of auto-detecting. */
  delimiter?: string
}

const BOM = '﻿'

/**
 * Parse CSV/TSV text into a table of raw strings.
 * Handles: UTF-8 BOM, CRLF, `,` `;` `\t` `|` delimiters, quoted fields with newlines,
 * blank lines, and ragged rows (padded/trimmed to header width).
 */
export function parseCsv(text: string, options: ParseCsvOptions = {}): ParsedTable {
  const { hasHeaders = true, delimiter } = options
  const input = text.startsWith(BOM) ? text.slice(1) : text

  const result = Papa.parse<string[]>(input, {
    delimiter: delimiter ?? '',
    delimitersToGuess: [',', ';', '\t', '|'],
    skipEmptyLines: 'greedy',
  })

  const data = result.data
  if (data.length === 0) {
    return { headers: [], rows: [], delimiter: result.meta.delimiter }
  }

  const width = Math.max(...data.map((r) => r.length))
  const headers = hasHeaders
    ? normalizeHeaders(data[0] ?? [], width)
    : Array.from({ length: width }, (_, i) => `Column ${i + 1}`)

  const body = hasHeaders ? data.slice(1) : data
  const rows = body.map((r) => padRow(r, headers.length))

  return { headers, rows, delimiter: result.meta.delimiter }
}

/** Read a browser File/Blob and parse it. */
export async function parseCsvFile(file: Blob, options?: ParseCsvOptions): Promise<ParsedTable> {
  return parseCsv(await file.text(), options)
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
