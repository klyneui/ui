import type { CleanResult } from './types'

export interface NameOptions {
  /** Leave words like "DeShawn" or "McKenzie" as written. Default true. */
  keepMixedCase?: boolean
  /** Words kept lowercase when they aren't first (van, von, de…). Replaces the built-in list. */
  particles?: string[]
}

export const NAME_PARTICLES = [
  'van',
  'von',
  'der',
  'den',
  'de',
  'del',
  'della',
  'di',
  'da',
  'du',
  'la',
  'le',
  'dos',
  'das',
  'bin',
  'binti',
  'al',
  'ibn',
]
const ROMAN = /^(ii|iii|iv|vi|vii|viii|ix)$/i
const SUFFIX: Record<string, string> = { jr: 'Jr', 'jr.': 'Jr.', sr: 'Sr', 'sr.': 'Sr.' }

const cap = (word: string) => (word ? word[0]!.toUpperCase() + word.slice(1).toLowerCase() : word)

function capitalise(word: string): string {
  return word
    .split('-')
    .map((part) => {
      const apostrophe = part.match(/^([a-z])['’](.+)$/i)
      if (apostrophe) return `${apostrophe[1]!.toUpperCase()}'${cap(apostrophe[2]!)}`
      if (/^mc./i.test(part) && part.length > 3) return `Mc${cap(part.slice(2))}`
      return cap(part)
    })
    .join('-')
}

const isMixed = (word: string) => /[a-z]/.test(word) && /[A-Z]/.test(word.slice(1))

/** Fixes the capitalisation and spacing of a person's name: "ronald mcdonald" → "Ronald McDonald". */
export function normalizeName(input: string, options: NameOptions = {}): CleanResult {
  const { keepMixedCase = true, particles = NAME_PARTICLES } = options
  const words = input.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean)
  if (words.length === 0) return { value: input, changed: false, valid: true }
  const lowerParticles = new Set(particles.map((p) => p.toLowerCase()))
  const value = words
    .map((word, i) => {
      const lower = word.toLowerCase()
      if (keepMixedCase && isMixed(word)) return word
      if (i > 0 && lowerParticles.has(lower)) return lower
      if (i > 0 && ROMAN.test(word)) return word.toUpperCase()
      if (i > 0 && SUFFIX[lower]) return SUFFIX[lower]
      return capitalise(word)
    })
    .join(' ')
  return { value, changed: value !== input, valid: true }
}
