import type { CleanResult } from './types'

export interface EmailOptions {
  /** Lowercase the whole address. The domain is always lowercased. Default true. */
  lowercase?: boolean
  /** Fix common domain typos such as gmial.com and .con. Default true. */
  fixTypos?: boolean
  /** Extra typo fixes, merged over the built-in list: `{ 'acme.cmo': 'acme.com' }`. */
  typos?: Record<string, string>
  /** For Gmail addresses, drop dots and +tags from the local part. Default false. */
  gmail?: boolean
}

/** Common misspellings of popular domains. */
export const EMAIL_DOMAIN_TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'hotmial.com': 'hotmail.com',
  'hotmal.com': 'hotmail.com',
  'hotmai.com': 'hotmail.com',
  'yahooo.com': 'yahoo.com',
  'yaho.com': 'yahoo.com',
  'yhaoo.com': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'outloo.com': 'outlook.com',
  'iclod.com': 'icloud.com',
  'icoud.com': 'icloud.com',
}

const TLD_TYPOS: Record<string, string> = {
  con: 'com',
  cmo: 'com',
  ocm: 'com',
  vom: 'com',
  xom: 'com',
  comm: 'com',
  nte: 'net',
  ogr: 'org',
}

const VALID = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/

/** Cleans an email address: trims, strips `mailto:` and `<>`, removes spaces, lowercases, fixes domain typos. */
export function normalizeEmail(input: string, options: EmailOptions = {}): CleanResult {
  const { lowercase = true, fixTypos = true, typos, gmail = false } = options
  let text = input.trim()
  if (!text) return { value: input, changed: false, valid: true }
  text = text
    .replace(/^mailto:/i, '')
    .replace(/^<(.*)>$/, '$1')
    .replace(/\s+/g, '')
  const at = text.lastIndexOf('@')
  if (at <= 0) return { value: input, changed: false, valid: false }
  let local = text.slice(0, at)
  let domain = text.slice(at + 1).toLowerCase()
  if (lowercase) local = local.toLowerCase()

  let reason: string | undefined
  if (fixTypos) {
    const map = { ...EMAIL_DOMAIN_TYPOS, ...typos }
    let fixed = map[domain]
    if (!fixed) {
      const dot = domain.lastIndexOf('.')
      const tld = TLD_TYPOS[domain.slice(dot + 1)]
      if (dot > 0 && tld) fixed = `${domain.slice(0, dot)}.${tld}`
    }
    if (fixed && fixed !== domain) {
      reason = `Fixed ${domain} to ${fixed}`
      domain = fixed
    }
  }
  if (gmail && (domain === 'gmail.com' || domain === 'googlemail.com')) {
    local = local.replace(/\+.*$/, '').replace(/\./g, '')
  }

  const value = `${local}@${domain}`
  if (!VALID.test(value)) return { value: input, changed: false, valid: false }
  return { value, changed: value !== input, valid: true, ...(reason ? { reason } : {}) }
}
