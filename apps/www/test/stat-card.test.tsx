import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { Sparkline, StatCard, StatGroup } from '@/components/stat-card'

afterEach(cleanup)

describe('StatCard', () => {
  it('shows the label and the formatted value', () => {
    render(
      <StatCard
        label="Revenue"
        value={48210.5}
        format={{ style: 'currency', currency: 'USD', maximumFractionDigits: 0 }}
      />,
    )
    expect(screen.getByText('Revenue')).toBeTruthy()
    expect(screen.getByText('$48,211')).toBeTruthy()
  })

  it('a format function and a string value', () => {
    const { unmount } = render(
      <StatCard label="Uptime" value={0.9991} format={(v) => `${v * 100}%`} />,
    )
    expect(screen.getByText('99.91%')).toBeTruthy()
    unmount()
    render(<StatCard label="Plan" value="Team" />)
    expect(screen.getByText('Team')).toBeTruthy()
  })

  it('a rising delta is good by default, with screen-reader text', () => {
    const { container } = render(
      <StatCard label="Signups" value={1200} delta={0.12} deltaLabel="vs last month" />,
    )
    const delta = container.querySelector('[data-slot="stat-card-delta"]')!
    expect(delta.getAttribute('data-trend')).toBe('up')
    expect(delta.getAttribute('data-tone')).toBe('positive')
    expect(delta.textContent).toContain('+12%')
    expect(screen.getByText('vs last month')).toBeTruthy()
    expect(screen.getByText('Up 12% vs last month')).toBeTruthy()
  })

  it('goodDirection="down" makes a rise negative; number deltas; zero is neutral', () => {
    const { container, unmount } = render(
      <StatCard label="Churn" value={40} delta={5} deltaFormat="number" goodDirection="down" />,
    )
    let delta = container.querySelector('[data-slot="stat-card-delta"]')!
    expect(delta.getAttribute('data-tone')).toBe('negative')
    expect(delta.textContent).toContain('+5')
    unmount()
    const second = render(<StatCard label="Churn" value={40} delta={0} />)
    delta = second.container.querySelector('[data-slot="stat-card-delta"]')!
    expect(delta.getAttribute('data-trend')).toBe('flat')
    expect(delta.getAttribute('data-tone')).toBe('neutral')
  })

  it('works out the delta from previousValue', () => {
    const { container } = render(<StatCard label="Orders" value={150} previousValue={120} />)
    expect(container.querySelector('[data-slot="stat-card-delta"]')!.textContent).toContain('+25%')
  })

  it('loading shows skeletons and hides the value', () => {
    const { container } = render(<StatCard label="Revenue" value={100} delta={0.1} loading />)
    expect(container.querySelector('[data-slot="stat-card"]')!.getAttribute('aria-busy')).toBe(
      'true',
    )
    expect(container.querySelector('[data-slot="skeleton"]')).toBeTruthy()
    expect(screen.queryByText('100')).toBeNull()
  })

  it('size, variant, icon, description and footer', () => {
    const { container } = render(
      <StatCard
        label="Seats"
        value={12}
        size="sm"
        variant="muted"
        icon={<svg data-testid="icon" />}
        description="of 20 included"
        footer={<a href="#seats">Manage seats</a>}
      />,
    )
    const card = container.querySelector('[data-slot="stat-card"]')!
    expect(card.getAttribute('data-size')).toBe('sm')
    expect(card.getAttribute('data-variant')).toBe('muted')
    expect(screen.getByTestId('icon')).toBeTruthy()
    expect(screen.getByText('of 20 included')).toBeTruthy()
    expect(screen.getByText('Manage seats')).toBeTruthy()
  })
})

describe('Sparkline', () => {
  it('line and area draw a path, with a summary label', () => {
    const { container } = render(<Sparkline data={[10, 12, 11, 18]} />)
    const svg = screen.getByRole('img')
    expect(svg.getAttribute('aria-label')).toBe('Trend over 4 points, from 10 to 18')
    expect(container.querySelector('path')!.getAttribute('d')).not.toContain('NaN')
  })

  it('bar draws one bar per value; flat and single-value data stay finite', () => {
    const { container, unmount } = render(<Sparkline data={[3, 5, 2]} variant="bar" />)
    expect(container.querySelectorAll('rect')).toHaveLength(3)
    unmount()
    const flat = render(<Sparkline data={[5, 5, 5]} variant="area" />)
    flat.container
      .querySelectorAll('path')
      .forEach((p) => expect(p.getAttribute('d')).not.toContain('NaN'))
    flat.unmount()
    const single = render(<Sparkline data={[7]} />)
    expect(single.container.innerHTML).not.toContain('NaN')
  })

  it('inside a card, sparkline variant and custom labels', () => {
    render(
      <StatCard
        label="Visits"
        value={900}
        sparkline={[1, 2, 3]}
        sparklineVariant="bar"
        labels={{ sparkline: (n, first, last) => `${n}: ${first}→${last}` }}
      />,
    )
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('3: 1→3')
  })
})

describe('StatCard variants and layouts', () => {
  it('outline, ghost and accent variants; accent follows the trend', () => {
    const { container } = render(
      <>
        <StatCard label="A" value={1} variant="outline" />
        <StatCard label="B" value={1} variant="ghost" />
        <StatCard label="C" value={1} variant="accent" delta={-0.2} />
      </>,
    )
    const cards = [...container.querySelectorAll('[data-slot="stat-card"]')]
    expect(cards.map((c) => c.getAttribute('data-variant'))).toEqual(['outline', 'ghost', 'accent'])
    expect(cards[2].getAttribute('data-tone')).toBe('negative')
  })

  it('split layout puts the sparkline beside the value', () => {
    const { container } = render(
      <StatCard label="Visits" value={900} sparkline={[1, 2, 3]} layout="split" />,
    )
    const card = container.querySelector('[data-slot="stat-card"]')!
    expect(card.getAttribute('data-layout')).toBe('split')
    const side = container.querySelector('[data-slot="stat-card-side"]')!
    expect(side.querySelector('[data-slot="sparkline"]')).toBeTruthy()
  })

  it('icon layout shows the icon in a tile', () => {
    const { container } = render(
      <StatCard label="Users" value={12} layout="icon" icon={<svg data-testid="users" />} />,
    )
    const tile = container.querySelector('[data-slot="stat-card-icon"]')!
    expect(tile.contains(screen.getByTestId('users'))).toBe(true)
  })

  it('target shows progress toward a goal', () => {
    render(
      <StatCard
        label="Revenue"
        value={43200}
        target={60000}
        format={{ style: 'currency', currency: 'USD', maximumFractionDigits: 0 }}
      />,
    )
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('72')
    expect(screen.getByText('72% of $60,000 goal')).toBeTruthy()
  })

  it('showPrevious shows the earlier value', () => {
    render(<StatCard label="Orders" value={150} previousValue={120} showPrevious />)
    expect(screen.getByText('from 120')).toBeTruthy()
  })
})

describe('StatGroup', () => {
  it('puts several stats in one card, without their own card chrome', () => {
    const { container } = render(
      <StatGroup columns={3}>
        <StatCard label="Revenue" value={1} />
        <StatCard label="Orders" value={2} />
        <StatCard label="Refunds" value={3} />
      </StatGroup>,
    )
    const group = container.querySelector('[data-slot="stat-group"]')!
    expect(group.getAttribute('data-columns')).toBe('3')
    const cards = [...group.querySelectorAll('[data-slot="stat-card"]')]
    expect(cards).toHaveLength(3)
    expect(cards.every((c) => c.getAttribute('data-variant') === 'ghost')).toBe(true)
  })
})
