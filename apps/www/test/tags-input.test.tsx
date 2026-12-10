import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import * as React from 'react'
import { afterEach, describe, expect, it } from 'vitest'

import { TagsInput, type TagsInputProps } from '@/components/tags-input'

afterEach(cleanup)

function Harness({
  initial = [],
  ...props
}: { initial?: string[] } & Partial<Omit<TagsInputProps, 'value' | 'onChange' | 'label'>>) {
  const [value, setValue] = React.useState(initial)
  return <TagsInput label="Emails" value={value} onChange={setValue} {...props} />
}

const input = () => screen.getByRole('textbox', { name: 'Emails' }) as HTMLInputElement
const chips = () =>
  screen.queryAllByRole('button', { name: /^Remove / }).map((b) => b.getAttribute('aria-label'))

function type(value: string) {
  fireEvent.change(input(), { target: { value } })
}
function enter() {
  fireEvent.keyDown(input(), { key: 'Enter' })
}

describe('TagsInput', () => {
  it('Enter adds a trimmed tag', () => {
    render(<Harness />)
    type('  a@x.com  ')
    enter()
    expect(chips()).toEqual(['Remove a@x.com'])
    expect(input().value).toBe('')
  })

  it('ignores Enter while composing (IME)', () => {
    render(<Harness />)
    type('abc')
    fireEvent.keyDown(input(), { key: 'Enter', isComposing: true })
    expect(chips()).toEqual([])
    expect(input().value).toBe('abc')
  })

  it('typing a separator adds a tag', () => {
    render(<Harness />)
    type('a,')
    expect(chips()).toEqual(['Remove a'])
    expect(input().value).toBe('')
  })

  it('paste splits on separators and newlines', () => {
    render(<Harness />)
    fireEvent.paste(input(), {
      clipboardData: { getData: () => 'a@x.com, b@x.com\nc@x.com' },
    })
    expect(chips()).toEqual(['Remove a@x.com', 'Remove b@x.com', 'Remove c@x.com'])
  })

  it('paste keeps invalid parts in the input and adds the valid ones', () => {
    render(<Harness validate={(t) => (t.includes('@') ? undefined : 'Not an email')} />)
    fireEvent.paste(input(), { clipboardData: { getData: () => 'a@x.com, nope, b@x.com' } })
    expect(chips()).toEqual(['Remove a@x.com', 'Remove b@x.com'])
    expect(input().value).toBe('nope')
    expect(screen.getByRole('alert').textContent).toBe('Not an email')
  })

  it('duplicate stays in the input with a message', () => {
    render(<Harness initial={['a']} />)
    type('a')
    enter()
    expect(chips()).toEqual(['Remove a'])
    expect(input().value).toBe('a')
    expect(screen.getByRole('alert').textContent).toContain('already')
    expect(input().getAttribute('aria-invalid')).toBe('true')
    expect(input().getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id)
  })

  it('allows duplicates when asked', () => {
    render(<Harness initial={['a']} allowDuplicates />)
    type('a')
    enter()
    expect(chips()).toEqual(['Remove a', 'Remove a'])
  })

  it('invalid stays with the validate message, cleared on edit', () => {
    render(<Harness validate={(t) => (t.includes('@') ? undefined : 'Not an email')} />)
    type('nope')
    enter()
    expect(chips()).toEqual([])
    expect(screen.getByRole('alert').textContent).toBe('Not an email')
    type('nope2')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(input().getAttribute('aria-invalid')).toBeNull()
  })

  it('max stops adding and says so', () => {
    render(<Harness initial={['a']} max={2} />)
    type('b')
    enter()
    type('c')
    enter()
    expect(chips()).toEqual(['Remove a', 'Remove b'])
    expect(input().value).toBe('c')
    expect(screen.getByRole('alert').textContent).toContain('2')
  })

  it('Backspace in empty input focuses the last chip, second Backspace removes it', () => {
    render(<Harness initial={['a', 'b']} />)
    fireEvent.keyDown(input(), { key: 'Backspace' })
    const last = screen.getByRole('button', { name: 'Remove b' })
    expect(document.activeElement).toBe(last)
    expect(chips()).toEqual(['Remove a', 'Remove b'])
    fireEvent.keyDown(last, { key: 'Backspace' })
    expect(chips()).toEqual(['Remove a'])
    expect(document.activeElement).toBe(input())
  })

  it('Backspace with text in the input does not touch chips', () => {
    render(<Harness initial={['a']} />)
    type('x')
    fireEvent.keyDown(input(), { key: 'Backspace' })
    expect(chips()).toEqual(['Remove a'])
  })

  it('chip remove button is labelled "Remove <tag>" and removes on click', () => {
    render(<Harness initial={['a', 'b']} />)
    fireEvent.click(screen.getByRole('button', { name: 'Remove a' }))
    expect(chips()).toEqual(['Remove b'])
  })

  it('groups the field under its label and focuses the input on wrapper click', () => {
    render(<Harness />)
    const group = screen.getByRole('group', { name: 'Emails' })
    fireEvent.click(group)
    expect(document.activeElement).toBe(input())
  })

  it('Enter after a rejected multi-part paste does not add a combined tag', () => {
    render(<Harness validate={(t) => (t.includes('@') ? undefined : 'Not an email')} />)
    fireEvent.paste(input(), { clipboardData: { getData: () => 'a@x.com, nope, also nope' } })
    expect(input().value).toBe('nope, also nope')
    enter()
    expect(chips()).toEqual(['Remove a@x.com'])
    expect(input().value).toBe('nope, also nope')
  })

  it('semicolon adds a tag by default', () => {
    render(<Harness />)
    type('a;')
    expect(chips()).toEqual(['Remove a'])
  })

  it('Tab adds a non-empty draft and is left alone when empty', () => {
    render(<Harness />)
    expect(fireEvent.keyDown(input(), { key: 'Tab' })).toBe(true)
    type('a')
    expect(fireEvent.keyDown(input(), { key: 'Tab' })).toBe(false)
    expect(chips()).toEqual(['Remove a'])
  })

  it('honours a custom separators prop', () => {
    render(<Harness separators={['|']} />)
    type('a,')
    expect(chips()).toEqual([])
    type('a,b|')
    expect(chips()).toEqual(['Remove a,b'])
  })

  it('Enter on an empty draft is not prevented', () => {
    render(<Harness />)
    expect(fireEvent.keyDown(input(), { key: 'Enter' })).toBe(true)
  })

  it('drops duplicates within one paste', () => {
    render(<Harness />)
    fireEvent.paste(input(), { clipboardData: { getData: () => 'a, b, a' } })
    expect(chips()).toEqual(['Remove a', 'Remove b'])
    expect(input().value).toBe('a')
    expect(screen.getByRole('alert').textContent).toContain('already')
  })

  it('stops at max mid-paste', () => {
    render(<Harness max={2} />)
    fireEvent.paste(input(), { clipboardData: { getData: () => 'a, b, c' } })
    expect(chips()).toEqual(['Remove a', 'Remove b'])
    expect(input().value).toBe('c')
    expect(screen.getByRole('alert').textContent).toContain('2')
  })

  it('ignores whitespace-only entries', () => {
    render(<Harness />)
    type('   ')
    enter()
    fireEvent.paste(input(), { clipboardData: { getData: () => ' , \n ,a' } })
    expect(chips()).toEqual(['Remove a'])
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('paste replaces the selected draft text', () => {
    render(<Harness />)
    type('old')
    const el = input()
    el.setSelectionRange(0, 3)
    fireEvent.paste(el, { clipboardData: { getData: () => 'a, b' } })
    expect(chips()).toEqual(['Remove a', 'Remove b'])
  })

  it('paste is spliced in at the caret', () => {
    render(<Harness />)
    type('xy')
    const el = input()
    el.setSelectionRange(1, 1)
    fireEvent.paste(el, { clipboardData: { getData: () => 'a, b' } })
    expect(chips()).toEqual(['Remove xa', 'Remove by'])
  })
})
