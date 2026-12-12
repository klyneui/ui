/** A column to export: a key of the row, or a computed value, with its header and format. */
export interface ExportColumn<T> {
  /** Read this key from each row. */
  key?: keyof T & string
  /** Or compute the value. Wins over `key`. */
  value?: (row: T, index: number) => unknown
  /** Header text. Defaults to the key. */
  header?: string
  /** Turn the value into the cell text yourself. */
  format?: (value: unknown, row: T) => string
}

export type ColumnInput<T> = ExportColumn<T> | (keyof T & string)

export interface CellOptions {
  /** Written for `null` and `undefined`. Default `''`. */
  nullValue?: string
  /** Text for true and false. Default `['true', 'false']`. */
  booleans?: [string, string]
  /** `iso` (default) for the full timestamp, `date` for the local calendar date, or your function. */
  dates?: 'iso' | 'date' | ((date: Date) => string)
}

export interface CsvOptions extends CellOptions {
  /** Default `,`. Use `;` for European Excel or `\t` for tab-separated. */
  delimiter?: string
  /** Default `\r\n`, as RFC 4180 and Excel expect. */
  newline?: '\r\n' | '\n'
  /** Start with a UTF-8 byte-order mark so Excel reads accents correctly. Default false. */
  bom?: boolean
  /** `auto` (default) quotes only cells that need it; `all` quotes every cell. */
  quote?: 'auto' | 'all'
  /** Write the header row. Default true. */
  header?: boolean
  /**
   * Prefix text cells that start with `=`, `+`, `-`, `@`, tab or CR with `'`, so spreadsheets show
   * them instead of running them as formulas (CSV injection). Numbers are left alone. Default true.
   */
  sanitize?: boolean
}

const pad = (n: number) => String(n).padStart(2, '0')
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** The text a value is written as, before quoting. */
export function formatCell(value: unknown, options: CellOptions = {}): string {
  const { nullValue = '', booleans = ['true', 'false'], dates = 'iso' } = options
  if (value === null || value === undefined) return nullValue
  if (typeof value === 'string') return value
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : ''
  if (typeof value === 'bigint') return value.toString()
  if (typeof value === 'boolean') return value ? booleans[0] : booleans[1]
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return ''
    if (typeof dates === 'function') return dates(value)
    return dates === 'date' ? localDate(value) : value.toISOString()
  }
  if (Array.isArray(value)) return value.map((v) => formatCell(v, options)).join(', ')
  return JSON.stringify(value)
}

const FORMULA = /^[=+\-@\t\r]/

/** A column ready to read: its header, how to read a row, and an optional formatter. */
export interface ResolvedColumn<T> {
  header: string
  read: (row: T, index: number) => unknown
  format?: (value: unknown, row: T) => string
}

/** Turns column inputs (keys or column objects) into readers. Shared by every export format. */
export function resolveColumns<T>(columns: ColumnInput<T>[]): ResolvedColumn<T>[] {
  return columns.map((c) => {
    const col: ExportColumn<T> = typeof c === 'string' ? { key: c } : c
    const key = col.key
    return {
      header: col.header ?? key ?? '',
      read: col.value ?? ((row: T) => (key ? (row as Record<string, unknown>)[key] : undefined)),
      format: col.format,
    }
  })
}

/** Every key of the rows, in the order first seen: the default columns. */
export function keysOf<T>(rows: Iterable<T>): ColumnInput<T>[] {
  const keys = new Set<string>()
  for (const row of rows) for (const key of Object.keys(row as object)) keys.add(key)
  return [...keys] as ColumnInput<T>[]
}

function makeWriter<T>(columns: ColumnInput<T>[], options: CsvOptions) {
  const { delimiter = ',', quote = 'auto', sanitize = true } = options
  const cols = resolveColumns(columns)
  const lone = cols.length === 1

  const escape = (text: string) => {
    const needs =
      quote === 'all' ||
      text.includes(delimiter) ||
      text.includes('"') ||
      text.includes('\n') ||
      text.includes('\r') ||
      text.startsWith(' ') ||
      text.endsWith(' ') ||
      // A lone empty cell would be a blank line, which readers skip.
      (lone && text === '')
    return needs ? `"${text.replaceAll('"', '""')}"` : text
  }

  return {
    header: () => cols.map((c) => escape(c.header)).join(delimiter),
    row: (row: T, index: number) =>
      cols
        .map((c) => {
          const raw = c.read(row, index)
          let text = c.format ? c.format(raw, row) : formatCell(raw, options)
          if (sanitize && typeof raw !== 'number' && typeof raw !== 'bigint' && FORMULA.test(text))
            text = `'${text}`
          return escape(text)
        })
        .join(delimiter),
  }
}

/**
 * The CSV a line at a time: the header first, then one entry per row, each after the first
 * starting with the newline. Joined, they make the file. Without `columns`, a row array uses
 * every key; any other iterable uses the first row's keys.
 */
export function* csvLines<T>(
  rows: Iterable<T>,
  columns?: ColumnInput<T>[],
  options: CsvOptions = {},
): Generator<string> {
  const { newline = '\r\n', bom = false, header = true } = options
  let source: Iterable<T> = rows
  let cols: ColumnInput<T>[]
  if (columns) cols = columns
  else {
    if (Array.isArray(rows)) cols = keysOf<T>(rows)
    else {
      const it = rows[Symbol.iterator]()
      const first = it.next()
      if (first.done) return
      cols = keysOf<T>([first.value])
      source = (function* () {
        yield first.value
        yield* { [Symbol.iterator]: () => it }
      })()
    }
  }
  if (cols.length === 0) return
  const writer = makeWriter(cols, options)
  let started = false
  const emit = (line: string) => {
    const out = started ? newline + line : (bom ? '﻿' : '') + line
    started = true
    return out
  }
  if (header) yield emit(writer.header())
  let i = 0
  for (const row of source) yield emit(writer.row(row, i++))
}

/** Rows to CSV text. No trailing newline. */
export function toCsv<T>(
  rows: readonly T[] | T[],
  columns?: ColumnInput<T>[],
  options: CsvOptions = {},
): string {
  let out = ''
  for (const line of csvLines(rows as T[], columns, options)) out += line
  return out
}

/**
 * Rows to a stream of UTF-8 bytes, for a server route: `new Response(toCsvStream(rows))`.
 * Rows may come from an async source, such as a database cursor, and are written as they arrive.
 * Without `columns`, the first row's keys are used.
 */
export function toCsvStream<T>(
  rows: Iterable<T> | AsyncIterable<T>,
  columns?: ColumnInput<T>[],
  options: CsvOptions = {},
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder()
  const { newline = '\r\n', bom = false, header = true } = options

  async function* lines(): AsyncGenerator<string> {
    let cols = columns
    let writer: ReturnType<typeof makeWriter<T>> | undefined
    let started = false
    const emit = (line: string) => {
      const out = started ? newline + line : (bom ? '﻿' : '') + line
      started = true
      return out
    }
    let i = 0
    for await (const item of rows as AsyncIterable<T>) {
      const row = item as T
      if (!writer) {
        cols ??= keysOf<T>([row])
        writer = makeWriter(cols, options)
        if (header) yield emit(writer.header())
      }
      yield emit(writer.row(row, i++))
    }
    if (!writer && cols && cols.length && header) yield emit(makeWriter(cols, options).header())
  }

  const it = lines()
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { value, done } = await it.next()
      if (done) controller.close()
      else controller.enqueue(encoder.encode(value))
    },
    async cancel() {
      await it.return(undefined)
    },
  })
}
