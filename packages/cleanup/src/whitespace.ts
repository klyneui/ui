import type { CleanResult } from './types'

const INVISIBLE = new RegExp('[\\u200B-\\u200D\\u2060\\uFEFF\\u00AD]', 'g')
const SPACE = /\s+/g

/** Trims, collapses runs of spaces, tabs and non-breaking spaces, and removes invisible characters. */
export function normalizeWhitespace(input: string): CleanResult {
  const value = input.replace(INVISIBLE, '').replace(SPACE, ' ').trim()
  return { value, changed: value !== input, valid: true }
}
