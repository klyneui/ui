'use client'

import * as React from 'react'

import {
  autoMap,
  parseCsvFile,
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
   * formats, e.g. `parseSpreadsheetFile` (Pro) for CSV and Excel. A thrown Error's message is
   * shown as `importer.error`.
   */
  parse?: (file: File) => Promise<ParsedTable>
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

  // Callers usually pass an inline function; keep the latest one without re-creating loadFile.
  const parseRef = React.useRef(options.parse ?? parseCsvFile)
  React.useEffect(() => {
    parseRef.current = options.parse ?? parseCsvFile
  })

  const loadFile = React.useCallback(
    async (file: File) => {
      setStatus('parsing')
      setError(null)
      setResult(null)
      try {
        const parsed = await parseRef.current(file)
        const suggestion = autoMap(parsed.headers, fields)
        setTable(parsed)
        setMapping(suggestion.mapping)
        setConfidence(suggestion.confidence)
        setStatus('mapping')
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not read file')
        setStatus('error')
      }
    },
    [fields],
  )

  const setColumn = React.useCallback((fieldKey: string, column: number | null) => {
    setMapping((m) => ({ ...m, [fieldKey]: column }))
    // A result computed with the old mapping is stale; make the user validate again.
    setResult(null)
    setStatus((s) => (s === 'done' ? 'mapping' : s))
  }, [])

  const validate = React.useCallback(async () => {
    if (!table) return null
    setStatus('validating')
    const r = await validateRows<T>(table, mapping, fields)
    setResult(r)
    setStatus('done')
    return r
  }, [table, mapping, fields])

  /** Drop the validation result and go back to the mapping step (e.g. a "Back" button). */
  const clearResult = React.useCallback(() => {
    setResult(null)
    setStatus((s) => (s === 'done' ? 'mapping' : s))
  }, [])

  const reset = React.useCallback(() => {
    setStatus('idle')
    setTable(null)
    setMapping({})
    setConfidence({})
    setResult(null)
    setError(null)
  }, [])

  return {
    status,
    table,
    mapping,
    confidence,
    result,
    error,
    loadFile,
    setColumn,
    validate,
    clearResult,
    reset,
  }
}
