'use client'

import * as React from 'react'

import {
  CSV_MIME,
  downloadFile,
  exportFileName,
  toCsv,
  type CsvOptions,
  type ExportColumn,
} from '@/lib/export'

/** An export column with an id, so people can show, hide and reorder it. */
export type ExportColumnDef<T> = ExportColumn<T> & {
  id: string
  /** Shown in a column picker. Defaults to the header. */
  label?: string
  /** Start hidden. */
  defaultVisible?: boolean
  /** Can't be hidden in a column picker. */
  required?: boolean
}

/** The same shape the column picker uses. */
export interface ExportColumnState {
  id: string
  visible: boolean
}

export interface ExportPage<T> {
  rows: T[]
  /** No more pages. A page with no rows also ends the export. */
  done?: boolean
  /** The total row count, if you know it, for progress. */
  total?: number
}

/** Rows, or a function that loads them a page at a time. */
export type ExportSource<T> =
  readonly T[] | ((args: { page: number; signal: AbortSignal }) => Promise<ExportPage<T>>)

export type ExportStatus = 'idle' | 'running' | 'done' | 'error' | 'cancelled'

export interface ExportResult {
  /** The CSV text. Empty when a `write` function made another format. */
  csv: string
  /** What was saved: the CSV text, or what `write` returned. */
  content: string | Blob
  fileName: string
  rowCount: number
}

/** A file made by a `write` function, such as an Excel or PDF writer. */
export interface ExportFile {
  content: string | Blob
  /** File extension without the dot, such as `xlsx`. */
  extension: string
  /** MIME type for the download. */
  type: string
}

export interface ExportRunOptions<T> {
  fileName?: string
  download?: boolean
  options?: CsvOptions
  /** Narrow or reorder the loaded rows before writing, e.g. to apply a filter. */
  prepare?: (rows: T[]) => T[]
  /** Write another format instead of CSV. Gets the rows, the visible columns and the CSV options. */
  write?: (
    rows: T[],
    columns: ExportColumnDef<T>[] | undefined,
    options: CsvOptions,
  ) => ExportFile | Promise<ExportFile>
}

export interface UseExportOptions<T> {
  /** Leave out to export every field of the rows. */
  columns?: ExportColumnDef<T>[]
  /** The file name before the date, such as `contacts`. Default `export`. */
  fileName?: string
  /** Add today's date to the file name. Default true. */
  dateInFileName?: boolean
  /** CSV options to start with. */
  options?: CsvOptions
  /** Save the file when done. Default true. */
  download?: boolean
  onExported?: (result: ExportResult) => void
  onError?: (error: Error) => void
}

const initialState = <T>(columns: ExportColumnDef<T>[]): ExportColumnState[] =>
  columns.map((c) => ({ id: c.id, visible: c.defaultVisible !== false }))

/** Headless export state: which columns, which CSV options, and running the export. */
const noColumns: never[] = []

export function useExport<T>({
  columns = noColumns,
  fileName = 'export',
  dateInFileName = true,
  options: initialOptions,
  download = true,
  onExported,
  onError,
}: UseExportOptions<T>) {
  const [columnState, setColumnState] = React.useState(() => initialState(columns))
  const [options, setOptionsState] = React.useState<CsvOptions>(initialOptions ?? {})
  const [status, setStatus] = React.useState<ExportStatus>('idle')
  const [progress, setProgress] = React.useState<{ rows: number; total?: number }>({ rows: 0 })
  const [error, setError] = React.useState<Error | null>(null)
  const controller = React.useRef<AbortController | null>(null)

  // Columns in the picked order, visible ones only. New columns not in the state yet are added.
  const known = new Set(columnState.map((c) => c.id))
  const state = [
    ...columnState.filter((s) => columns.some((c) => c.id === s.id)),
    ...initialState(columns.filter((c) => !known.has(c.id))),
  ]
  const exportColumns = state
    .filter((s) => s.visible)
    .map((s) => columns.find((c) => c.id === s.id)!)

  const setOptions = (patch: Partial<CsvOptions>) => setOptionsState((o) => ({ ...o, ...patch }))

  const run = async (
    source: ExportSource<T>,
    overrides: ExportRunOptions<T> = {},
  ): Promise<ExportResult | undefined> => {
    controller.current?.abort()
    const ac = new AbortController()
    controller.current = ac
    setStatus('running')
    setError(null)
    setProgress({ rows: 0 })
    try {
      let rows: T[]
      if (typeof source === 'function') {
        rows = []
        for (let page = 0; ; page++) {
          const result = await source({ page, signal: ac.signal })
          if (ac.signal.aborted) break
          rows.push(...result.rows)
          setProgress({ rows: rows.length, total: result.total })
          if (result.done || result.rows.length === 0) break
        }
      } else {
        rows = [...source]
        setProgress({ rows: rows.length, total: rows.length })
      }
      if (ac.signal.aborted) {
        setStatus('cancelled')
        return undefined
      }
      if (overrides.prepare) rows = overrides.prepare(rows)
      const csvOptions = { ...options, ...overrides.options }
      const cols = columns.length ? exportColumns : undefined
      let file: ExportFile
      if (overrides.write) {
        file = await overrides.write(rows, cols, csvOptions)
        if (ac.signal.aborted) {
          setStatus('cancelled')
          return undefined
        }
      } else {
        const tsv = csvOptions.delimiter === '\t'
        file = {
          content: toCsv(rows, cols, csvOptions),
          extension: tsv ? 'tsv' : 'csv',
          type: tsv ? 'text/tab-separated-values;charset=utf-8' : CSV_MIME,
        }
      }
      const name = exportFileName(overrides.fileName ?? fileName, {
        date: dateInFileName ? new Date() : false,
        extension: file.extension,
      })
      if (overrides.download ?? download) downloadFile(file.content, name, file.type)
      const result: ExportResult = {
        csv:
          typeof file.content === 'string' && (file.extension === 'csv' || file.extension === 'tsv')
            ? file.content
            : '',
        content: file.content,
        fileName: name,
        rowCount: rows.length,
      }
      setStatus('done')
      onExported?.(result)
      return result
    } catch (err) {
      if (ac.signal.aborted) {
        setStatus('cancelled')
        return undefined
      }
      const e = err instanceof Error ? err : new Error(String(err))
      setError(e)
      setStatus('error')
      onError?.(e)
      return undefined
    } finally {
      if (controller.current === ac) controller.current = null
    }
  }

  const cancel = () => {
    if (!controller.current) return
    controller.current.abort()
    setStatus('cancelled')
  }

  const reset = () => {
    controller.current?.abort()
    setStatus('idle')
    setError(null)
    setProgress({ rows: 0 })
  }

  return {
    /** Visible columns in order, ready for `toCsv`. */
    exportColumns,
    columnState: state,
    setColumnState,
    resetColumns: () => setColumnState(initialState(columns)),
    /** Spread into `<ColumnPicker>` or `<ColumnPickerPopover>`. */
    getColumnPickerProps: () => ({
      columns: columns.map((c) => ({
        id: c.id,
        label: c.label ?? c.header ?? c.id,
        required: c.required,
      })),
      value: state,
      onChange: setColumnState,
    }),
    options,
    setOptions,
    status,
    progress,
    error,
    run,
    cancel,
    reset,
  }
}
