import type { StandardSchemaV1 } from './standard-schema'

/** A column the developer's app expects (e.g. "email"). */
export interface TargetField {
  /** Key used in the imported objects. */
  key: string
  /** Human label shown in the mapping UI. */
  label: string
  required?: boolean
  /** Extra header names that should auto-map to this field ("e-mail", "mail"). */
  aliases?: string[]
  /** Optional per-cell schema (zod, valibot, arktype…). Receives the trimmed string. */
  schema?: StandardSchemaV1
}

/** Result of parsing a file: one header row + data rows, all raw strings. */
export interface ParsedTable {
  headers: string[]
  rows: string[][]
  /**
   * For each entry in `rows`, the 1-based line in the original file where that row starts
   * (what a user sees in a text editor). Accounts for the header, skipped blank lines and
   * quoted fields that span several lines. Always the same length as `rows`.
   */
  rowNumbers: number[]
  /** Delimiter that was detected, e.g. "," or ";". */
  delimiter: string
}

/** fieldKey → index of the source column, or null when unmapped. */
export type ColumnMapping = Record<string, number | null>

export interface MappingSuggestion {
  mapping: ColumnMapping
  /** fieldKey → 0..1 confidence of the suggested match. */
  confidence: Record<string, number>
}

export interface CellError {
  /** 0-based index into ParsedTable.rows */
  row: number
  /** 1-based line in the original file (ParsedTable.rowNumbers[row]). Show this to users. */
  line: number
  field: string
  message: string
}

export interface ValidRow<T = Record<string, unknown>> {
  /** 0-based index into ParsedTable.rows */
  row: number
  /** 1-based line in the original file (ParsedTable.rowNumbers[row]). */
  line: number
  data: T
}

export interface ValidationResult<T = Record<string, unknown>> {
  valid: ValidRow<T>[]
  errors: CellError[]
}
