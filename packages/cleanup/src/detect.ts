import { normalizeDate } from './date'
import type { CleanupKind } from './types'

const HEADER: [CleanupKind, RegExp][] = [
  ['email', /e-?mail/i],
  ['phone', /phone|mobile|cell|\btel\b|fax|whatsapp/i],
  ['date', /date|\bdob\b|birth|born|joined|created|updated|_at$|\bday\b/i],
  ['name', /^(?!.*(company|file|user|product|domain|business|brand|host)).*\bname\b/i],
]

const EMAIL = /^\S+@\S+\.\S+$/
const PHONE = /^\+?[\d\s().-]+$/

/**
 * Guesses what a column holds: from its header first, then from its values
 * (when at least 80% of the non-empty values look like one kind).
 */
export function detectKind(header: string, values: readonly string[]): CleanupKind {
  for (const [kind, pattern] of HEADER) if (pattern.test(header)) return kind
  const sample = values
    .map((v) => v.trim())
    .filter(Boolean)
    .slice(0, 50)
  if (sample.length === 0) return 'text'
  const share = (test: (v: string) => boolean) => sample.filter(test).length / sample.length >= 0.8
  if (share((v) => EMAIL.test(v))) return 'email'
  if (share((v) => normalizeDate(v, { excelSerial: false }).valid)) return 'date'
  if (share((v) => PHONE.test(v) && (v.match(/\d/g)?.length ?? 0) >= 7)) return 'phone'
  return 'text'
}
