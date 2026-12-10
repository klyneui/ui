import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { ExpandableText } from '@/components/expandable-text'

afterEach(cleanup)

function stubSizes(scrollHeight: number, clientHeight: number) {
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
    configurable: true,
    get: () => scrollHeight,
  })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get: () => clientHeight,
  })
}

describe('ExpandableText', () => {
  it('no button when text fits', () => {
    stubSizes(40, 40)
    render(<ExpandableText>Short</ExpandableText>)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('toggles when it overflows', () => {
    stubSizes(120, 40)
    render(<ExpandableText lines={2}>Long text</ExpandableText>)
    const text = screen.getByText('Long text')
    expect(text.style.webkitLineClamp).toBe('2')
    const button = screen.getByRole('button', { name: 'Show more' })
    expect(button.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(button)
    const less = screen.getByRole('button', { name: 'Show less' })
    expect(less.getAttribute('aria-expanded')).toBe('true')
    expect(text.style.webkitLineClamp).toBe('')
    fireEvent.click(less)
    expect(screen.getByRole('button', { name: 'Show more' })).toBeTruthy()
  })

  it('ignores a 1px rounding difference', () => {
    stubSizes(41, 40)
    render(<ExpandableText>Fits</ExpandableText>)
    expect(screen.queryByRole('button')).toBeNull()
  })
})
