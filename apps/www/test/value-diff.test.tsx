import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { diffTokens, ValueDiff, ValueDiffList } from '@/components/value-diff'

afterEach(cleanup)

describe('diffTokens', () => {
  it('diffs words, keeping spaces with the unchanged text', () => {
    expect(diffTokens('The quick brown fox', 'The slow brown fox', 'words')).toEqual([
      { type: 'same', text: 'The ' },
      { type: 'removed', text: 'quick' },
      { type: 'added', text: 'slow' },
      { type: 'same', text: ' brown fox' },
    ])
  })

  it('diffs characters and handles empty sides', () => {
    expect(diffTokens('colour', 'color', 'chars')).toEqual([
      { type: 'same', text: 'colo' },
      { type: 'removed', text: 'u' },
      { type: 'same', text: 'r' },
    ])
    expect(diffTokens('', 'new', 'words')).toEqual([{ type: 'added', text: 'new' }])
    expect(diffTokens('same', 'same', 'words')).toEqual([{ type: 'same', text: 'same' }])
  })
})

describe('ValueDiff', () => {
  it('value mode: old value deleted, new value inserted, with screen-reader text', () => {
    const { container } = render(<ValueDiff before="Draft" after="Paid" />)
    expect(container.querySelector('del')!.textContent).toBe('Draft')
    expect(container.querySelector('ins')!.textContent).toBe('Paid')
    expect(screen.getByText('Changed from Draft to Paid')).toBeTruthy()
  })

  it('empty values show a label', () => {
    const { container } = render(<ValueDiff before={null} after="ada@example.com" />)
    expect(container.querySelector('del')!.textContent).toBe('empty')
    expect(screen.getByText('Changed from empty to ada@example.com')).toBeTruthy()
  })

  it('unchanged values show plainly', () => {
    const { container } = render(<ValueDiff before={42} after={42} />)
    expect(container.querySelector('del')).toBeNull()
    expect(container.querySelector('ins')).toBeNull()
    expect(container.textContent).toContain('42')
    expect(container.querySelector('[data-changed="false"]')).toBeTruthy()
  })

  it('words mode marks only the changed words', () => {
    const { container } = render(
      <ValueDiff before="Net 30 days" after="Net 60 days" mode="words" />,
    )
    expect([...container.querySelectorAll('del')].map((d) => d.textContent)).toEqual(['30'])
    expect([...container.querySelectorAll('ins')].map((d) => d.textContent)).toEqual(['60'])
  })

  it('auto mode uses words for text with spaces, value otherwise', () => {
    const { container, unmount } = render(<ValueDiff before="Net 30 days" after="Net 60 days" />)
    expect(container.querySelector('del')!.textContent).toBe('30')
    unmount()
    const second = render(<ValueDiff before="draft" after="paid" />)
    expect(second.container.querySelector('del')!.textContent).toBe('draft')
  })

  it('format, layout and labels', () => {
    const usd = (v: unknown) =>
      new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v as number)
    const { container } = render(
      <ValueDiff
        before={1200}
        after={1350.5}
        format={usd}
        layout="stacked"
        labels={{ changed: (a, b) => `De ${a} à ${b}`, empty: 'vide' }}
      />,
    )
    expect(container.querySelector('del')!.textContent).toBe('$1,200.00')
    expect(container.querySelector('ins')!.textContent).toBe('$1,350.50')
    expect(screen.getByText('De $1,200.00 à $1,350.50')).toBeTruthy()
    expect(container.querySelector('[data-layout="stacked"]')).toBeTruthy()
  })
})

describe('ValueDiffList', () => {
  const fields = [
    { label: 'Status', before: 'Draft', after: 'Paid' },
    { label: 'Amount', before: 100, after: 100 },
    { label: 'Email', before: '', after: 'ada@example.com' },
  ]

  it('lists every field with a summary', () => {
    render(<ValueDiffList fields={fields} />)
    expect(screen.getByText('Status')).toBeTruthy()
    expect(screen.getByText('Amount')).toBeTruthy()
    expect(screen.getByText('2 of 3 fields changed')).toBeTruthy()
  })

  it('changedOnly hides unchanged fields; custom summary', () => {
    render(
      <ValueDiffList fields={fields} changedOnly labels={{ summary: (c, t) => `${c}/${t}` }} />,
    )
    expect(screen.queryByText('Amount')).toBeNull()
    expect(screen.getByText('2/3')).toBeTruthy()
  })
})
