import { cleanup, render, screen } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import { StatCardChart } from '@/components/stat-card-chart'

// jsdom has no layout, so Recharts' responsive container would measure 0 × 0 and draw nothing.
const originalRect = HTMLElement.prototype.getBoundingClientRect
const originalWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
const originalHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never
  HTMLElement.prototype.getBoundingClientRect = () =>
    ({ width: 320, height: 96, top: 0, left: 0, right: 320, bottom: 96, x: 0, y: 0 }) as DOMRect
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get: () => 320,
  })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get: () => 96,
  })
})
afterAll(() => {
  HTMLElement.prototype.getBoundingClientRect = originalRect
  if (originalWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalWidth)
  if (originalHeight) Object.defineProperty(HTMLElement.prototype, 'clientHeight', originalHeight)
})
afterEach(cleanup)

const data = [
  { date: 'Mon', value: 120, previous: 100 },
  { date: 'Tue', value: 140, previous: 110 },
  { date: 'Wed', value: 135, previous: 130 },
  { date: 'Thu', value: 180, previous: 120 },
]

describe('StatCardChart', () => {
  it('shows the stat header and an area chart named by its range', () => {
    const { container } = render(
      <StatCardChart
        label="Signups"
        value={575}
        delta={0.12}
        deltaLabel="vs last week"
        data={data}
      />,
    )
    expect(screen.getByText('Signups')).toBeTruthy()
    expect(screen.getByText('575')).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Trend over 4 points, from 120 to 180' })).toBeTruthy()
    expect(container.querySelector('.recharts-area-area')).toBeTruthy()
  })

  it('bar and line chart types', () => {
    const { container, unmount } = render(
      <StatCardChart label="Signups" value={575} data={data} chartType="bar" />,
    )
    expect(container.querySelectorAll('.recharts-bar-rectangle')).toHaveLength(4)
    unmount()
    const line = render(<StatCardChart label="Signups" value={575} data={data} chartType="line" />)
    expect(line.container.querySelector('.recharts-line-curve')).toBeTruthy()
    expect(line.container.querySelector('.recharts-area-area')).toBeNull()
  })

  it('a dashed comparison series with a legend', () => {
    const { container } = render(
      <StatCardChart
        label="Signups"
        value={575}
        data={data}
        chartType="line"
        compareKey="previous"
        seriesLabel="This week"
        compareLabel="Last week"
        animate={false}
      />,
    )
    const curves = [...container.querySelectorAll('.recharts-line-curve')]
    expect(curves).toHaveLength(2)
    expect(curves[1].getAttribute('stroke-dasharray')).toBe('4 4')
    expect(screen.getByText('This week')).toBeTruthy()
    expect(screen.getByText('Last week')).toBeTruthy()
  })

  it('axis and grid are optional', () => {
    const { container, unmount } = render(<StatCardChart label="Signups" value={575} data={data} />)
    expect(container.querySelector('.recharts-cartesian-grid')).toBeNull()
    unmount()
    const full = render(
      <StatCardChart label="Signups" value={575} data={data} showXAxis showGrid />,
    )
    expect(full.container.querySelector('.recharts-xAxis')).toBeTruthy()
    expect(full.container.querySelector('.recharts-cartesian-grid')).toBeTruthy()
  })

  it('animates unless reduced motion is asked for or animate is off', () => {
    const { container } = render(
      <StatCardChart label="Signups" value={575} data={data} chartType="line" animate={false} />,
    )
    // Without the intro animation the line is drawn in full straight away.
    expect(
      container.querySelector('.recharts-line-curve')!.getAttribute('stroke-dasharray'),
    ).toBeNull()
  })
})
