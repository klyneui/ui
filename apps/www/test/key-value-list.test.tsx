import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { KeyValueList } from '@/components/key-value-list'

afterEach(cleanup)

const items = [
  { label: 'Key ID', value: 'key_123', copyValue: 'key_123' },
  { label: 'Region', value: 'eu-west-1' },
  { label: <b>Secret</b>, value: '••••', copyValue: 'sk_live' },
]

describe('KeyValueList', () => {
  it('renders a dl with dt/dd pairs', () => {
    const { container } = render(<KeyValueList items={items} />)
    expect(container.querySelector('dl')).toBeTruthy()
    expect(container.querySelectorAll('dt')).toHaveLength(3)
    expect(container.querySelectorAll('dd')).toHaveLength(3)
    expect(screen.getByText('Region').tagName).toBe('DT')
    expect(screen.getByText('eu-west-1').closest('dd')).toBeTruthy()
  })

  it('copy button only for items with copyValue', () => {
    render(<KeyValueList items={items.slice(0, 2)} />)
    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Copy Key ID' })).toBeTruthy()
  })

  it('falls back to "Copy value" when the label is not a string', () => {
    render(<KeyValueList items={[items[2]]} />)
    expect(screen.getByRole('button', { name: 'Copy value' })).toBeTruthy()
  })

  it('stacked layout has no side-by-side grid class', () => {
    const { container, rerender } = render(<KeyValueList items={items} />)
    expect(container.querySelector('dl > div')!.className).toContain('@sm:grid-cols')
    rerender(<KeyValueList items={items} layout="stacked" />)
    expect(container.innerHTML).not.toContain('@sm:grid-cols')
  })
})
