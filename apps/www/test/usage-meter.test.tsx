import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { UsageMeter } from '@/components/usage-meter'

afterEach(cleanup)

const format = (n: number) => new Intl.NumberFormat('en-US').format(n)

describe('UsageMeter', () => {
  it('shows used / limit and the progress value', () => {
    const { container } = render(
      <UsageMeter
        label="Rows"
        used={8200}
        limit={10000}
        unit="rows"
        warnAt={0.9}
        format={format}
      />,
    )
    expect(screen.getByText('8,200 / 10,000 rows')).toBeTruthy()
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('82')
    expect(container.querySelector('[data-state="normal"]')).toBeTruthy()
  })

  it('warns at 80% by default', () => {
    const { container } = render(<UsageMeter label="Rows" used={8000} limit={10000} />)
    expect(screen.getByText('Nearly at your limit')).toBeTruthy()
    expect(container.querySelector('[data-state="warning"]')).toBeTruthy()
  })

  it('reports how far over the limit', () => {
    const { container } = render(
      <UsageMeter label="Rows" used={11200} limit={10000} format={format} />,
    )
    expect(screen.getByText('1,200 over limit')).toBeTruthy()
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100')
    expect(container.querySelector('[data-state="over"]')).toBeTruthy()
  })

  it('treats limit 0 as unlimited', () => {
    render(<UsageMeter label="Rows" used={8200} limit={0} unit="rows" format={format} />)
    expect(screen.queryByRole('progressbar')).toBeNull()
    expect(screen.getByText('8,200 rows')).toBeTruthy()
  })
})
