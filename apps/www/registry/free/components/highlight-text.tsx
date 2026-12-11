import * as React from 'react'
import { cn } from 'cn'

export interface HighlightRange {
  start: number
  end: number
}

export interface HighlightOptions {
  /**
   * `contains` (default): anywhere. `word-start`: at the start of a word, as in "pa" finding
   * "payment" but not "unpaid". `exact-word`: whole words only.
   */
  match?: 'contains' | 'word-start' | 'exact-word'
  /** Match each word of the query on its own. Default true. */
  splitWords?: boolean
  caseSensitive?: boolean
  /** "cafe" finds "café". Default true. */
  ignoreAccents?: boolean
}

const WORD_CHAR = /[\p{L}\p{N}_]/u

function fold(text: string, caseSensitive: boolean, ignoreAccents: boolean) {
  let out = ignoreAccents ? text.normalize('NFD').replace(/\p{M}/gu, '') : text
  if (!caseSensitive) out = out.toLowerCase()
  return out
}

/**
 * Finds the parts of `text` that match `query`, as ranges in the original text, sorted and with
 * overlapping ranges merged.
 */
export function findHighlights(
  text: string,
  query: string | string[],
  {
    match = 'contains',
    splitWords = true,
    caseSensitive = false,
    ignoreAccents = true,
  }: HighlightOptions = {},
): HighlightRange[] {
  const terms = (Array.isArray(query) ? query : [query])
    .flatMap((term) => (splitWords ? term.split(/\s+/) : [term.trim()]))
    .map((term) => fold(term, caseSensitive, ignoreAccents))
    .filter(Boolean)
  if (!text || terms.length === 0) return []

  // Fold the text character by character, remembering where each folded character came from.
  let folded = ''
  const from: number[] = []
  const to: number[] = []
  for (let i = 0; i < text.length;) {
    const char = String.fromCodePoint(text.codePointAt(i)!)
    const piece = fold(char, caseSensitive, ignoreAccents)
    for (let k = 0; k < piece.length; k++) {
      from.push(i)
      to.push(i + char.length)
    }
    folded += piece
    i += char.length
  }

  const isWordAt = (index: number) =>
    index >= 0 && index < folded.length && WORD_CHAR.test(folded[index])
  const ranges: HighlightRange[] = []
  for (const term of terms) {
    for (let at = folded.indexOf(term); at !== -1; at = folded.indexOf(term, at + 1)) {
      const end = at + term.length
      if (match !== 'contains' && isWordAt(at - 1)) continue
      if (match === 'exact-word' && isWordAt(end)) continue
      ranges.push({ start: from[at], end: to[end - 1] })
    }
  }

  ranges.sort((a, b) => a.start - b.start || a.end - b.end)
  const merged: HighlightRange[] = []
  for (const range of ranges) {
    const last = merged[merged.length - 1]
    if (last && range.start <= last.end) last.end = Math.max(last.end, range.end)
    else merged.push({ ...range })
  }
  return merged
}

const variantClass = {
  mark: 'rounded-[2px] bg-primary/15 text-inherit',
  underline:
    'bg-transparent text-inherit underline decoration-primary decoration-2 underline-offset-2',
  bold: 'bg-transparent font-semibold text-inherit',
}

export interface HighlightTextProps
  extends HighlightOptions, Omit<React.ComponentProps<'span'>, 'children'> {
  text: string
  query: string | string[]
  /** `mark` (tinted, default), `underline` or `bold`. */
  variant?: keyof typeof variantClass
  highlightClassName?: string
  /** Draw a match yourself instead of the `<mark>`. */
  renderHighlight?: (part: string, index: number) => React.ReactNode
  /** Mark only the first n matches. */
  maxHighlights?: number
  /**
   * Show only this many characters each side of the first match, with "…" where text is cut. For
   * search results. Without a match, shows the start of the text.
   */
  snippet?: number
}

/** Text with the parts that match a search marked. */
export function HighlightText({
  text,
  query,
  match,
  splitWords,
  caseSensitive,
  ignoreAccents,
  variant = 'mark',
  highlightClassName,
  renderHighlight,
  maxHighlights,
  snippet,
  className,
  ...props
}: HighlightTextProps) {
  let ranges = findHighlights(text, query, { match, splitWords, caseSensitive, ignoreAccents })
  if (maxHighlights !== undefined) ranges = ranges.slice(0, Math.max(0, maxHighlights))

  let from = 0
  let to = text.length
  if (snippet !== undefined) {
    const first = ranges[0]
    from = first ? Math.max(0, first.start - snippet) : 0
    to = first ? Math.min(text.length, first.end + snippet) : Math.min(text.length, snippet * 2)
    while (from < to && /\s/.test(text[from])) from++
    while (to > from && /\s/.test(text[to - 1])) to--
  }

  const parts: React.ReactNode[] = []
  let cursor = from
  ranges.forEach((range, index) => {
    const start = Math.max(range.start, from)
    const end = Math.min(range.end, to)
    if (start >= end) return
    if (start > cursor) parts.push(text.slice(cursor, start))
    const part = text.slice(start, end)
    parts.push(
      renderHighlight ? (
        <React.Fragment key={index}>{renderHighlight(part, index)}</React.Fragment>
      ) : (
        <mark key={index} className={cn(variantClass[variant], highlightClassName)}>
          {part}
        </mark>
      ),
    )
    cursor = end
  })
  if (cursor < to) parts.push(text.slice(cursor, to))

  return (
    <span data-slot="highlight-text" data-variant={variant} className={className} {...props}>
      {from > 0 && '…'}
      {parts}
      {to < text.length && '…'}
    </span>
  )
}
