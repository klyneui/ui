import type {
  CellError,
  ColumnMapping,
  ParsedTable,
  TargetField,
  ValidationResult,
  ValidRow,
} from './types'

/** Outcome of checking one row: the typed record when it is clean, otherwise its errors. */
export interface RowResult<T = Record<string, unknown>> {
  valid?: ValidRow<T>
  errors: CellError[]
}

/**
 * Turn mapped rows into objects and validate each cell.
 * - Values are trimmed; empty strings become `undefined`.
 * - Required fields with no value produce an error.
 * - If a field has a Standard Schema, its output (e.g. coerced number/date) is used.
 */
export async function validateRows<T = Record<string, unknown>>(
  table: ParsedTable,
  mapping: ColumnMapping,
  fields: TargetField[],
): Promise<ValidationResult<T>> {
  const valid: ValidationResult<T>['valid'] = []
  const errors: CellError[] = []

  let sliceStart = now()
  for (let row = 0; row < table.rows.length; row++) {
    // Large files: give the event loop a turn about once a frame, so the page can repaint
    // (spinners, progress) instead of freezing until every row is checked.
    if (now() - sliceStart > FRAME_MS) {
      await nextTask()
      sliceStart = now()
    }
    const result = await validateRow<T>(table, row, mapping, fields)
    if (result.valid) valid.push(result.valid)
    errors.push(...result.errors)
  }

  return { valid, errors }
}

/**
 * Validate a single row (0-based index into `table.rows`). Same rules as `validateRows`; use it
 * to re-check a row after an edit.
 */
export async function validateRow<T = Record<string, unknown>>(
  table: ParsedTable,
  row: number,
  mapping: ColumnMapping,
  fields: TargetField[],
): Promise<RowResult<T>> {
  const source = table.rows[row] ?? []
  // Fallback only matters for hand-built tables without rowNumbers: assume a header line.
  const line = table.rowNumbers?.[row] ?? row + 2
  const record: Record<string, unknown> = {}
  const errors: CellError[] = []

  for (const field of fields) {
    const column = mapping[field.key]
    const raw = column == null ? '' : (source[column] ?? '').trim()

    if (raw === '') {
      if (field.required) {
        errors.push({ row, line, field: field.key, message: `${field.label} is required` })
      }
      continue
    }

    if (!field.schema) {
      record[field.key] = raw
      continue
    }

    const result = await field.schema['~standard'].validate(raw)
    if (result.issues) {
      errors.push({
        row,
        line,
        field: field.key,
        message: result.issues[0]?.message ?? 'Invalid value',
      })
    } else {
      record[field.key] = result.value
    }
  }

  return errors.length ? { errors } : { valid: { row, line, data: record as T }, errors }
}

const FRAME_MS = 16
const now = () => performance.now()
/**
 * Resolves in a new task, after pending input, timers and rendering (a microtask would not let
 * them run). scheduler.yield() where the browser has it; otherwise a MessageChannel message,
 * which unlike setTimeout(0) isn't clamped to 4 ms when repeated.
 */
function nextTask(): Promise<void> {
  const scheduler = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler
  if (scheduler?.yield) return scheduler.yield()
  return new Promise((resolve) => {
    const channel = new MessageChannel()
    channel.port1.onmessage = () => {
      channel.port1.close()
      resolve()
    }
    channel.port2.postMessage(null)
  })
}
