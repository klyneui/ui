'use client'

import * as React from 'react'

import {
  autoMap,
  omitRows,
  parseCsvFile,
  replaceRowResult,
  validateRow,
  validateRows,
  type ColumnMapping,
  type ParsedTable,
  type TargetField,
  type ValidationResult,
} from '@/lib/importer'

type Status = 'idle' | 'parsing' | 'mapping' | 'validating' | 'done' | 'error'

export interface UseCsvImportOptions {
  /**
   * Turns the picked file into a table. Default: `parseCsvFile`. Pass your own to accept other
   * formats, e.g. `parseSpreadsheetFile` (Pro) for CSV and Excel, or `parseFileInWorker` (Pro)
   * to keep large files from freezing the page. A thrown Error's message is shown as
   * `importer.error`.
   *
   * `signal` aborts when the parse is no longer wanted: another file was loaded, `cancel()` or
   * `reset()` was called, or the component unmounted. Stop work when it fires (optional: a
   * late result is ignored either way).
   */
  parse?: (file: File, options: { signal: AbortSignal }) => Promise<ParsedTable>
}

/**
 * Headless state machine for a CSV import: file → parse → auto-map → validate.
 * Bring your own UI, or use <ColumnMapper /> from the registry.
 */
export function useCsvImport<T = Record<string, unknown>>(
  fields: TargetField[],
  options: UseCsvImportOptions = {},
) {
  const [status, setStatus] = React.useState<Status>('idle')
  const [table, setTable] = React.useState<ParsedTable | null>(null)
  const [mapping, setMapping] = React.useState<ColumnMapping>({})
  const [confidence, setConfidence] = React.useState<Record<string, number>>({})
  const [result, setResult] = React.useState<ValidationResult<T> | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [edited, setEdited] = React.useState<ReadonlySet<string>>(() => new Set())
  const [removed, setRemoved] = React.useState<ReadonlySet<number>>(() => new Set())
  const [pendingChecks, setPendingChecks] = React.useState(0)

  // Mirrors of the state above that async work reads. They are updated together with the state
  // (not after the next render) so quick successive edits and late checks see the latest values.
  const tableRef = React.useRef<ParsedTable | null>(null)
  const mappingRef = React.useRef<ColumnMapping>({})
  const resultRef = React.useRef<ValidationResult<T> | null>(null)
  const removedRef = React.useRef<ReadonlySet<number>>(removed)
  // Per row: the number of the latest check started for it. An older check's outcome is dropped.
  const checkSeq = React.useRef(new Map<number, number>())
  // Bumped whenever running checks stop mattering (new file, mapping change, reset).
  const checkEpoch = React.useRef(0)
  // Epoch of the validate() run in progress (-1: none). Edits wait for it, so the result it
  // computes from a snapshot of the table cannot disagree with the table afterwards.
  const validatingEpoch = React.useRef(-1)

  const commitTable = React.useCallback((next: ParsedTable | null) => {
    tableRef.current = next
    setTable(next)
  }, [])
  const commitMapping = React.useCallback((next: ColumnMapping) => {
    mappingRef.current = next
    setMapping(next)
  }, [])
  const commitResult = React.useCallback((next: ValidationResult<T> | null) => {
    resultRef.current = next
    setResult(next)
  }, [])
  const commitRemoved = React.useCallback((next: ReadonlySet<number>) => {
    removedRef.current = next
    setRemoved(next)
  }, [])
  /** Ignore any check still running (their outcome would be for an outdated table or mapping). */
  const dropChecks = React.useCallback(() => {
    checkEpoch.current++
    checkSeq.current.clear()
    setPendingChecks(0)
  }, [])
  /** Forget edits and removed rows (a different file, or starting over). */
  const clearEdits = React.useCallback(() => {
    dropChecks()
    setEdited(new Set())
    commitRemoved(new Set())
  }, [dropChecks, commitRemoved])

  // Callers usually pass an inline function; keep the latest one without re-creating loadFile.
  const parseRef = React.useRef(options.parse ?? parseCsvFile)
  React.useEffect(() => {
    parseRef.current = options.parse ?? parseCsvFile
  })

  // The parse in progress, if any. Starting another (or cancelling) aborts it.
  const parsing = React.useRef<AbortController | null>(null)
  const abortParse = React.useCallback(() => {
    parsing.current?.abort()
    parsing.current = null
  }, [])
  React.useEffect(() => abortParse, [abortParse])

  const loadFile = React.useCallback(
    async (file: File) => {
      abortParse()
      const controller = new AbortController()
      parsing.current = controller
      setStatus('parsing')
      setError(null)
      commitResult(null)
      clearEdits()
      try {
        const parsed = await parseRef.current(file, { signal: controller.signal })
        // Another file was loaded, or the parse was cancelled, while this one ran.
        if (controller.signal.aborted) return
        parsing.current = null
        const suggestion = autoMap(parsed.headers, fields)
        commitTable(parsed)
        commitMapping(suggestion.mapping)
        setConfidence(suggestion.confidence)
        setStatus('mapping')
      } catch (e) {
        if (controller.signal.aborted) return
        parsing.current = null
        setError(e instanceof Error ? e.message : 'Could not read file')
        setStatus('error')
      }
    },
    [fields, abortParse, commitResult, commitTable, commitMapping, clearEdits],
  )

  /** Stop parsing the current file and go back to the start (e.g. a "Cancel" button). */
  const cancel = React.useCallback(() => {
    if (!parsing.current) return
    abortParse()
    setStatus('idle')
  }, [abortParse])

  const setColumn = React.useCallback(
    (fieldKey: string, column: number | null) => {
      commitMapping({ ...mappingRef.current, [fieldKey]: column })
      // A result computed with the old mapping is stale; make the user validate again.
      dropChecks()
      commitResult(null)
      setStatus((s) => (s === 'done' || s === 'validating' ? 'mapping' : s))
    },
    [commitMapping, commitResult, dropChecks],
  )

  const validate = React.useCallback(async () => {
    const current = tableRef.current
    if (!current) return null
    // Checks from before this run are covered by it; the new epoch also lets us notice a
    // reset, a new file or a mapping change that happens while it runs.
    dropChecks()
    const epoch = checkEpoch.current
    validatingEpoch.current = epoch
    setStatus('validating')
    try {
      const r = omitRows(
        await validateRows<T>(current, mappingRef.current, fields),
        removedRef.current,
      )
      if (epoch !== checkEpoch.current) return null
      commitResult(r)
      setStatus('done')
      return r
    } catch (e) {
      if (epoch !== checkEpoch.current) return null
      setError(e instanceof Error ? e.message : 'Could not check the rows')
      setStatus('error')
      return null
    } finally {
      if (validatingEpoch.current === epoch) validatingEpoch.current = -1
    }
  }, [fields, dropChecks, commitResult])

  /** Drop the validation result and go back to the mapping step (e.g. a "Back" button). */
  const clearResult = React.useCallback(() => {
    dropChecks()
    commitResult(null)
    setStatus((s) => (s === 'done' || s === 'validating' ? 'mapping' : s))
  }, [dropChecks, commitResult])

  /**
   * Check one row again and merge the outcome into `result`. Only the newest check of a row may
   * apply, and never to a row that was removed or after the file/mapping changed meanwhile.
   */
  const checkRow = React.useCallback(
    async (row: number) => {
      const current = tableRef.current
      if (!current) return
      const epoch = checkEpoch.current
      const seq = (checkSeq.current.get(row) ?? 0) + 1
      checkSeq.current.set(row, seq)
      setPendingChecks((n) => n + 1)
      try {
        const rowResult = await validateRow<T>(current, row, mappingRef.current, fields)
        if (epoch !== checkEpoch.current || checkSeq.current.get(row) !== seq) return
        if (removedRef.current.has(row) || !resultRef.current) return
        commitResult(replaceRowResult(resultRef.current, row, rowResult))
      } finally {
        // dropChecks() already reset the counter for checks from an earlier epoch.
        if (epoch === checkEpoch.current) setPendingChecks((n) => n - 1)
      }
    },
    [fields, commitResult],
  )

  /**
   * Change one cell (`row`/`column` are 0-based indexes into `table.rows`) and check that row
   * again. Does nothing until the rows were validated, or for a removed row.
   */
  const editCell = React.useCallback(
    async (row: number, column: number, value: string) => {
      const current = tableRef.current
      const source = current?.rows[row]
      if (!current || !source || !resultRef.current || removedRef.current.has(row)) return
      if (validatingEpoch.current === checkEpoch.current) return // rows are being checked
      // Copy on write: the table is state that others (mapper, downloads) may be holding.
      const nextRow = source.slice()
      nextRow[column] = value
      const rows = current.rows.slice()
      rows[row] = nextRow
      commitTable({ ...current, rows })
      setEdited((prev) => new Set(prev).add(`${row}:${column}`))
      await checkRow(row)
    },
    [commitTable, checkRow],
  )

  /** Leave a row out of the import (and out of `result`). Undo with `restoreRows()`. */
  const removeRow = React.useCallback(
    (row: number) => {
      if (removedRef.current.has(row)) return
      commitRemoved(new Set(removedRef.current).add(row))
      if (resultRef.current) commitResult(omitRows(resultRef.current, removedRef.current))
    },
    [commitRemoved, commitResult],
  )

  /**
   * Bring removed rows back and check them again. With no argument every removed row comes back;
   * with `rows`, only those indexes come back and the others stay removed. Rows that are not
   * removed are ignored.
   */
  const restoreRows = React.useCallback(
    (rows?: number[]) => {
      const removed = removedRef.current
      // Anything that is not an array (e.g. a click event passed straight from onClick) means "all".
      const targets = Array.isArray(rows) ? rows.filter((row) => removed.has(row)) : [...removed]
      if (targets.length === 0 || validatingEpoch.current === checkEpoch.current) return
      const next = new Set(removed)
      for (const row of targets) next.delete(row)
      commitRemoved(next)
      if (!resultRef.current) return
      for (const row of targets) void checkRow(row)
    },
    [commitRemoved, checkRow],
  )

  const reset = React.useCallback(() => {
    abortParse()
    setStatus('idle')
    commitTable(null)
    commitMapping({})
    setConfidence({})
    commitResult(null)
    clearEdits()
    setError(null)
  }, [abortParse, commitTable, commitMapping, commitResult, clearEdits])

  return {
    status,
    table,
    mapping,
    confidence,
    result,
    error,
    edited,
    removed,
    /** True while edited or restored rows are being checked; wait for it before importing. */
    checking: pendingChecks > 0,
    loadFile,
    cancel,
    setColumn,
    validate,
    editCell,
    removeRow,
    restoreRows,
    clearResult,
    reset,
  }
}
