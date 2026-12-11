import { cleanup, render, screen, within } from '@testing-library/react'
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

describe('UsageMeter display', () => {
  it('percent, remaining and none', () => {
    const { unmount } = render(
      <UsageMeter label="Rows" used={8200} limit={10000} display="percent" format={format} />,
    )
    expect(screen.getByText('82%')).toBeTruthy()
    unmount()
    const second = render(
      <UsageMeter
        label="Rows"
        used={8200}
        limit={10000}
        unit="rows"
        display="remaining"
        format={format}
      />,
    )
    expect(screen.getByText('1,800 rows left')).toBeTruthy()
    second.unmount()
    render(<UsageMeter label="Rows" used={8200} limit={10000} display="none" format={format} />)
    expect(screen.queryByText(/8,200/)).toBeNull()
  })

  it('labels, showStatus, icon, description and size', () => {
    const { container, unmount } = render(
      <UsageMeter
        label="Lignes"
        used={11200}
        limit={10000}
        format={format}
        size="lg"
        icon={<svg data-testid="icon" />}
        description="Réinitialisé le 1er"
        labels={{ overLimit: (amount) => `${amount} au-delà` }}
      />,
    )
    expect(screen.getByText('1,200 au-delà')).toBeTruthy()
    expect(screen.getByTestId('icon')).toBeTruthy()
    expect(screen.getByText('Réinitialisé le 1er')).toBeTruthy()
    expect(container.querySelector('[data-size="lg"]')).toBeTruthy()
    unmount()
    render(<UsageMeter label="Rows" used={8000} limit={10000} showStatus={false} />)
    expect(screen.queryByText('Nearly at your limit')).toBeNull()
  })

  it('action can depend on the state', () => {
    const action = (state: string) =>
      state === 'normal' ? null : <button type="button">Upgrade</button>
    const { unmount } = render(<UsageMeter label="Rows" used={100} limit={10000} action={action} />)
    expect(screen.queryByRole('button', { name: 'Upgrade' })).toBeNull()
    unmount()
    render(<UsageMeter label="Rows" used={9500} limit={10000} action={action} />)
    expect(screen.getByRole('button', { name: 'Upgrade' })).toBeTruthy()
  })
})

describe('UsageMeter variants', () => {
  it('ring: a meter with the percent in the middle', () => {
    const { container } = render(
      <UsageMeter
        label="Storage"
        used={8600}
        limit={10000}
        unit="MB"
        variant="ring"
        format={format}
      />,
    )
    const meter = screen.getByRole('meter', { name: 'Storage' })
    expect(meter.getAttribute('aria-valuenow')).toBe('86')
    expect(meter.getAttribute('aria-valuetext')).toBe('8,600 of 10,000 MB')
    expect(meter.textContent).toContain('86%')
    expect(container.querySelector('[data-variant="ring"][data-state="warning"]')).toBeTruthy()
  })

  it('segments: one block per unit for small limits, or a set count', () => {
    const { container, unmount } = render(
      <UsageMeter label="Seats" used={7} limit={10} unit="seats" variant="segments" />,
    )
    const meter = screen.getByRole('meter', { name: 'Seats' })
    expect(meter.querySelectorAll('[data-segment]')).toHaveLength(10)
    expect(meter.querySelectorAll('[data-segment="filled"]')).toHaveLength(7)
    expect(container.querySelector('[data-variant="segments"]')).toBeTruthy()
    unmount()
    render(<UsageMeter label="Rows" used={4200} limit={10000} variant="segments" segments={20} />)
    const rows = screen.getByRole('meter', { name: 'Rows' })
    expect(rows.querySelectorAll('[data-segment]')).toHaveLength(20)
    // 42% of 20 blocks: 8 full, the 9th partly filled.
    expect(rows.querySelectorAll('[data-segment="filled"]')).toHaveLength(8)
    expect(rows.querySelectorAll('[data-segment="partial"]')).toHaveLength(1)
  })

  it('inline: one row with a progress bar', () => {
    const { container } = render(
      <UsageMeter label="Rows" used={4200} limit={10000} variant="inline" format={format} />,
    )
    expect(container.querySelector('[data-variant="inline"]')).toBeTruthy()
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('42')
    expect(screen.getByText('4,200 / 10,000')).toBeTruthy()
  })

  it('breakdown: a stacked bar with a legend', () => {
    render(
      <UsageMeter
        label="Storage"
        used={7000}
        limit={10000}
        unit="MB"
        format={format}
        breakdown={[
          { label: 'Images', value: 4000 },
          { label: 'Video', value: 2000 },
          { label: 'Documents', value: 1000, color: 'var(--chart-5)' },
        ]}
      />,
    )
    const meter = screen.getByRole('meter', { name: 'Storage' })
    const parts = [...meter.querySelectorAll<HTMLElement>('[data-part]')]
    expect(parts.map((p) => p.style.width)).toEqual(['40%', '20%', '10%'])
    expect(parts[2].style.getPropertyValue('--part-color')).toBe('var(--chart-5)')
    const legend = screen.getByRole('list', { name: 'Storage breakdown' })
    expect(
      within(legend)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Images4,000 MB', 'Video2,000 MB', 'Documents1,000 MB'])
  })
})
