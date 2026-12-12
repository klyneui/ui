import { normalizeDate, type DateOptions } from './date'
import { normalizeEmail, type EmailOptions } from './email'
import { normalizeName, type NameOptions } from './name'
import { normalizePhone, type PhoneOptions } from './phone'
import type { CleanResult, CleanupKind } from './types'
import { normalizeWhitespace } from './whitespace'

export { detectKind } from './detect'
export { normalizeDate, type DateOptions } from './date'
export { EMAIL_DOMAIN_TYPOS, normalizeEmail, type EmailOptions } from './email'
export { NAME_PARTICLES, normalizeName, type NameOptions } from './name'
export { normalizePhone, type PhoneOptions, type PhoneResult } from './phone'
export type { CleanResult, CleanupKind } from './types'
export { normalizeWhitespace } from './whitespace'

export interface NormalizeOptions {
  email?: EmailOptions
  phone?: PhoneOptions
  name?: NameOptions
  date?: DateOptions
}

/** Runs the normaliser for `kind`. `text` only tidies whitespace. */
export function normalize(
  value: string,
  kind: CleanupKind,
  options: NormalizeOptions = {},
): CleanResult {
  switch (kind) {
    case 'email':
      return normalizeEmail(value, options.email)
    case 'phone':
      return normalizePhone(value, options.phone)
    case 'name':
      return normalizeName(value, options.name)
    case 'date':
      return normalizeDate(value, options.date)
    default:
      return normalizeWhitespace(value)
  }
}

export interface NormalizeSummary {
  results: CleanResult[]
  /** How many values changed. */
  changed: number
  /** How many values couldn't be read as `kind`. */
  invalid: number
}

/** Normalises a whole column and counts what changed and what couldn't be read. */
export function normalizeValues(
  values: readonly string[],
  kind: CleanupKind,
  options: NormalizeOptions = {},
): NormalizeSummary {
  const results = values.map((v) => normalize(v, kind, options))
  return {
    results,
    changed: results.filter((r) => r.changed).length,
    invalid: results.filter((r) => !r.valid).length,
  }
}
