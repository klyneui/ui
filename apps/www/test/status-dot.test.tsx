import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { StatusDot } from '@/components/status-dot'

afterEach(cleanup)

describe('StatusDot', () => {
  it('default label is the status name', () => {
    render(<StatusDot status="syncing" />)
    expect(screen.getByText('Syncing')).toBeTruthy()
  })

  it('uses a custom label', () => {
    render(<StatusDot status="online" label="Connected" />)
    expect(screen.getByText('Connected')).toBeTruthy()
  })

  it('hideLabel keeps the label for screen readers', () => {
    render(<StatusDot status="failed" hideLabel />)
    expect(screen.getByText('Failed').className).toContain('sr-only')
  })

  it('syncing pulses by default and pulse={false} removes it', () => {
    const { container, rerender } = render(<StatusDot status="syncing" />)
    const dot = () => container.querySelector('[aria-hidden="true"]')!
    expect(dot().className).toContain('motion-safe:animate-pulse')
    rerender(<StatusDot status="syncing" pulse={false} />)
    expect(dot().className).not.toContain('motion-safe:animate-pulse')
  })

  it('other statuses do not pulse unless asked', () => {
    const { container, rerender } = render(<StatusDot status="online" />)
    const dot = () => container.querySelector('[aria-hidden="true"]')!
    expect(dot().className).not.toContain('animate-pulse')
    rerender(<StatusDot status="online" pulse />)
    expect(dot().className).toContain('motion-safe:animate-pulse')
  })

  it('accepts a custom status, with a readable default label', () => {
    render(<StatusDot status="in-review" />)
    expect(screen.getByText('In review')).toBeTruthy()
  })

  it('a custom status without a colour gets the muted colour', () => {
    const { container } = render(<StatusDot status="paused" />)
    expect(container.querySelector('[aria-hidden="true"]')!.className).toContain(
      'bg-muted-foreground',
    )
  })

  it('color sets the dot colour and overrides a built-in one', () => {
    const { container, rerender } = render(<StatusDot status="in-review" color="#7c3aed" />)
    const dot = () => container.querySelector<HTMLElement>('[aria-hidden="true"]')!
    expect(dot().style.backgroundColor).toBe('rgb(124, 58, 237)')
    rerender(<StatusDot status="online" color="var(--chart-2)" />)
    expect(dot().style.backgroundColor).toBe('var(--chart-2)')
    expect(dot().className).not.toContain('bg-primary')
  })

  it('custom statuses pulse when asked', () => {
    const { container } = render(<StatusDot status="deploying" pulse />)
    expect(container.querySelector('[aria-hidden="true"]')!.className).toContain(
      'motion-safe:animate-pulse',
    )
  })
})
