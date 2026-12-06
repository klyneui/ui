import type { MappingSuggestion, TargetField } from './types'

export interface AutoMapOptions {
  /** Minimum similarity (0..1) for a fuzzy match to be suggested. Default 0.6 */
  threshold?: number
}

/** "First_Name " → "firstname", "E-Mail" → "email", "Café" → "cafe" */
export function normalizeHeader(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

/** Sørensen–Dice similarity on character bigrams (0..1). */
export function similarity(a: string, b: string): number {
  if (a === b) return 1
  if (a.length < 2 || b.length < 2) return 0
  const bigrams = (s: string) => {
    const map = new Map<string, number>()
    for (let i = 0; i < s.length - 1; i++) {
      const g = s.slice(i, i + 2)
      map.set(g, (map.get(g) ?? 0) + 1)
    }
    return map
  }
  const aa = bigrams(a)
  const bb = bigrams(b)
  let overlap = 0
  for (const [g, n] of aa) overlap += Math.min(n, bb.get(g) ?? 0)
  return (2 * overlap) / (a.length - 1 + (b.length - 1))
}

/**
 * Fuzzy similarity, boosted when one name contains the other
 * ("emailaddress" ⊃ "email") — common in real exports.
 */
function matchScore(header: string, name: string): number {
  const base = similarity(header, name)
  if (!name || !header) return base
  const [short, long] = header.length < name.length ? [header, name] : [name, header]
  if (short.length >= 3 && long.includes(short)) {
    return Math.max(base, 0.6 + 0.4 * (short.length / long.length))
  }
  return base
}

/**
 * Suggest which source column feeds each target field.
 * Exact matches on key/label/aliases win; otherwise the best fuzzy match above the
 * threshold. Each source column is used at most once (greedy, highest score first).
 */
export function autoMap(
  headers: string[],
  fields: TargetField[],
  options: AutoMapOptions = {},
): MappingSuggestion {
  const threshold = options.threshold ?? 0.6
  const normHeaders = headers.map(normalizeHeader)

  const candidates: { field: string; column: number; score: number }[] = []
  for (const field of fields) {
    const names = [field.key, field.label, ...(field.aliases ?? [])].map(normalizeHeader)
    normHeaders.forEach((h, column) => {
      if (!h) return
      const score = Math.max(...names.map((n) => matchScore(h, n)))
      if (score >= threshold) candidates.push({ field: field.key, column, score })
    })
  }
  candidates.sort((x, y) => y.score - x.score)

  const mapping: MappingSuggestion['mapping'] = Object.fromEntries(fields.map((f) => [f.key, null]))
  const confidence: MappingSuggestion['confidence'] = {}
  const usedColumns = new Set<number>()

  for (const c of candidates) {
    if (mapping[c.field] !== null || usedColumns.has(c.column)) continue
    mapping[c.field] = c.column
    confidence[c.field] = c.score
    usedColumns.add(c.column)
  }

  return { mapping, confidence }
}
