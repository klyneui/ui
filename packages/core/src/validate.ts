import type { CellError, ColumnMapping, ParsedTable, TargetField, ValidationResult } from './types'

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

  for (let row = 0; row < table.rows.length; row++) {
    const source = table.rows[row] ?? []
    // Fallback only matters for hand-built tables without rowNumbers: assume a header line.
    const line = table.rowNumbers?.[row] ?? row + 2
    const record: Record<string, unknown> = {}
    const rowErrors: CellError[] = []

    for (const field of fields) {
      const column = mapping[field.key]
      const raw = column == null ? '' : (source[column] ?? '').trim()

      if (raw === '') {
        if (field.required) {
          rowErrors.push({ row, line, field: field.key, message: `${field.label} is required` })
        }
        continue
      }

      if (!field.schema) {
        record[field.key] = raw
        continue
      }

      const result = await field.schema['~standard'].validate(raw)
      if (result.issues) {
        rowErrors.push({
          row,
          line,
          field: field.key,
          message: result.issues[0]?.message ?? 'Invalid value',
        })
      } else {
        record[field.key] = result.value
      }
    }

    if (rowErrors.length) errors.push(...rowErrors)
    else valid.push({ row, line, data: record as T })
  }

  return { valid, errors }
}
