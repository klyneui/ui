import type { CleanResult } from './types'

export interface DateOptions {
  /** How to read dates like 03/04/2026 where either part could be the month. Default 'DMY'. */
  order?: 'DMY' | 'MDY'
  /** Output: 'iso' (YYYY-MM-DD, default), 'dmy' (DD/MM/YYYY), 'mdy' (MM/DD/YYYY) or your own function. */
  output?: 'iso' | 'dmy' | 'mdy' | ((date: Date) => string)
  /** Read plain numbers such as 46368 as Excel date serials. Default true. */
  excelSerial?: boolean
  /** Two-digit years below this become 20xx, the rest 19xx. Default 70. */
  centuryPivot?: number
}

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
]
const WEEKDAY = /^(mon|tue|wed|thu|fri|sat|sun)[a-z]*$/i

/** 1-12 for a month name or its abbreviation of three letters or more ("Dec", "Sept"), else 0. */
const monthOf = (token: string) => {
  const t = token.toLowerCase()
  if (t.length < 3) return 0
  return MONTHS.findIndex((name) => name.startsWith(t)) + 1
}

interface Parts {
  y: number
  m: number
  d: number
  guessed?: boolean
}

const pad = (n: number) => String(n).padStart(2, '0')

function real({ y, m, d }: Parts): boolean {
  if (m < 1 || m > 12 || d < 1 || y < 1000 || y > 9999) return false
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}

function read(text: string, options: DateOptions): Parts | undefined {
  const { order = 'DMY', excelSerial = true, centuryPivot = 70 } = options
  const year = (s: string) => {
    const n = Number(s)
    return s.length <= 2 ? (n < centuryPivot ? 2000 + n : 1900 + n) : n
  }

  let m = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/)
  if (m) return { y: +m[1]!, m: +m[2]!, d: +m[3]! }

  m = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/)
  if (m) {
    const a = +m[1]!
    const b = +m[2]!
    const y = year(m[3]!)
    if (a > 12) return { y, m: b, d: a }
    if (b > 12) return { y, m: a, d: b }
    const guessed = a !== b
    return order === 'MDY' ? { y, m: a, d: b, guessed } : { y, m: b, d: a, guessed }
  }

  m = text.match(/^(\d{4})(\d{2})(\d{2})$/)
  if (m) return { y: +m[1]!, m: +m[2]!, d: +m[3]! }

  if (excelSerial && /^\d{1,7}(\.\d+)?$/.test(text)) {
    const serial = Math.floor(Number(text))
    if (serial < 1 || serial > 2958465) return undefined
    const date = new Date(Date.UTC(1899, 11, 30) + serial * 86_400_000)
    return { y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate() }
  }

  const tokens = text.split(/[\s,./-]+/).filter((t) => t && !WEEKDAY.test(t))
  if (tokens.length !== 3) return undefined
  const mi = tokens.findIndex((t) => monthOf(t) > 0)
  if (mi < 0) return undefined
  const month = monthOf(tokens[mi]!)
  const rest = tokens.filter((_, i) => i !== mi).map((t) => t.replace(/(st|nd|rd|th)$/i, ''))
  if (!rest.every((t) => /^\d+$/.test(t))) return undefined
  // The year is the four-digit number, or the last one when both are short.
  const yi = rest[0]!.length === 4 ? 0 : 1
  return { y: year(rest[yi]!), m: month, d: +rest[1 - yi]! }
}

/** Reads a date written in any common way and writes it in one format (YYYY-MM-DD by default). */
export function normalizeDate(input: string, options: DateOptions = {}): CleanResult {
  const text = input.trim()
  if (!text) return { value: input, changed: false, valid: true }
  const parts = read(text, options)
  if (!parts || !real(parts)) return { value: input, changed: false, valid: false }
  const { y, m, d } = parts
  const out = options.output ?? 'iso'
  const value =
    typeof out === 'function'
      ? out(new Date(y, m - 1, d))
      : out === 'dmy'
        ? `${pad(d)}/${pad(m)}/${y}`
        : out === 'mdy'
          ? `${pad(m)}/${pad(d)}/${y}`
          : `${y}-${pad(m)}-${pad(d)}`
  const reason = parts.guessed
    ? options.order === 'MDY'
      ? 'Read as month/day/year'
      : 'Read as day/month/year'
    : undefined
  return { value, changed: value !== input, valid: true, ...(reason ? { reason } : {}) }
}
