import Papa from 'papaparse'

import { buildTable } from './build-table'
import type { ParsedTable } from './types'

export interface ParseCsvOptions {
  /** Treat the first row as headers (default true). When false, headers are "Column 1"… */
  hasHeaders?: boolean
  /** Force a delimiter instead of auto-detecting. */
  delimiter?: string
  /** parseCsvFile: stop with an AbortError instead of parsing once this has aborted. */
  signal?: AbortSignal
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
  // line; buildTable drops blank and all-empty records afterwards.
  const { data } = Papa.parse<string[]>(input, { delimiter, skipEmptyLines: false })

  const lines: number[] = []
  let line = 1
  for (const record of data) {
    lines.push(line)
    // A record covers one line plus one per line break inside its (quoted) fields.
    line += 1 + countLineBreaks(record)
  }

  return buildTable(data, lines, { hasHeaders, delimiter })
}

/** Read a browser File/Blob and parse it. */
export async function parseCsvFile(file: Blob, options?: ParseCsvOptions): Promise<ParsedTable> {
  const text = await file.text()
  // Reading can take a while for a large file: skip the parse if it's no longer wanted.
  options?.signal?.throwIfAborted()
  return parseCsv(text, options)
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

function countLineBreaks(record: string[]): number {
  let count = 0
  for (const field of record) count += field.match(LINE_BREAK)?.length ?? 0
  // Mixed line endings: when Papa splits on "\n", a CRLF row leaves a stray "\r" at the end of
  // its last field. That is part of the row terminator, not an extra line.
  if (record.at(-1)?.endsWith('\r')) count -= 1
  return count
}
