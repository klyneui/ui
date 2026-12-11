import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { findHighlights, HighlightText } from '@/components/highlight-text'

afterEach(cleanup)

const marks = (container: HTMLElement) =>
  [...container.querySelectorAll('mark')].map((m) => m.textContent)

describe('findHighlights', () => {
  it('finds every match, case-insensitive by default', () => {
    expect(findHighlights('Ada and ada', 'ada')).toEqual([
      { start: 0, end: 3 },
      { start: 8, end: 11 },
    ])
    expect(findHighlights('Ada and ada', 'ada', { caseSensitive: true })).toEqual([
      { start: 8, end: 11 },
    ])
  })

  it('ignores accents, keeping offsets in the original text', () => {
    expect(findHighlights('Café Noël', 'cafe noel')).toEqual([
      { start: 0, end: 4 },
      { start: 5, end: 9 },
    ])
    expect(findHighlights('Café', 'cafe', { ignoreAccents: false })).toEqual([])
  })

  it('splits words, merges overlaps, or keeps the phrase', () => {
    expect(findHighlights('new york city', 'york new')).toEqual([
      { start: 0, end: 3 },
      { start: 4, end: 8 },
    ])
    expect(findHighlights('abcdef', ['abc', 'cde'])).toEqual([{ start: 0, end: 5 }])
    expect(findHighlights('new york, york new', 'york new', { splitWords: false })).toEqual([
      { start: 10, end: 18 },
    ])
  })

  it('word-start and exact-word matching', () => {
    expect(findHighlights('paid unpaid payment', 'pa', { match: 'word-start' })).toEqual([
      { start: 0, end: 2 },
      { start: 12, end: 14 },
    ])
    expect(findHighlights('paid unpaid payment', 'paid', { match: 'exact-word' })).toEqual([
      { start: 0, end: 4 },
    ])
  })

  it('empty query and regex characters are safe', () => {
    expect(findHighlights('anything', '')).toEqual([])
    expect(findHighlights('a (b) c', '(b)')).toEqual([{ start: 2, end: 5 }])
  })
})

describe('HighlightText', () => {
  it('marks matches and keeps the rest as text', () => {
    const { container } = render(<HighlightText text="Invoice for Ada Lovelace" query="ada" />)
    expect(marks(container)).toEqual(['Ada'])
    expect(container.textContent).toBe('Invoice for Ada Lovelace')
  })

  it('variants and maxHighlights', () => {
    const { container } = render(
      <HighlightText text="a b a b a" query="a" variant="underline" maxHighlights={2} />,
    )
    expect(marks(container)).toEqual(['a', 'a'])
    expect(container.querySelector('[data-variant="underline"]')).toBeTruthy()
  })

  it('renderHighlight replaces the mark', () => {
    render(
      <HighlightText
        text="Order 42"
        query="42"
        renderHighlight={(part) => <strong data-testid="hit">{part}</strong>}
      />,
    )
    expect(screen.getByTestId('hit').textContent).toBe('42')
  })

  it('snippet shows the text around the first match', () => {
    const text = 'The quick brown fox jumps over the lazy dog near the river bank'
    const { container } = render(<HighlightText text={text} query="lazy" snippet={10} />)
    expect(container.textContent).toBe('…over the lazy dog near…')
    expect(marks(container)).toEqual(['lazy'])
  })

  it('snippet without a match shows the start', () => {
    const { container } = render(<HighlightText text="abcdefghijklmnop" query="zz" snippet={3} />)
    expect(container.textContent).toBe('abcdef…')
  })
})
