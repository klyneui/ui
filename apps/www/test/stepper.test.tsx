import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { Stepper } from '@/components/stepper'

afterEach(cleanup)

const steps = [
  { id: 'upload', label: 'Upload' },
  { id: 'map', label: 'Match columns' },
  { id: 'review', label: 'Review' },
]

describe('Stepper', () => {
  it('marks earlier steps done and the current one', () => {
    render(<Stepper steps={steps} current="map" aria-label="Progress" />)
    const items = screen.getAllByRole('listitem')
    expect(items[0].querySelector('svg')).toBeTruthy()
    expect(items[0].getAttribute('aria-current')).toBeNull()
    expect(items[1].getAttribute('aria-current')).toBe('step')
    expect(items[1].querySelector('svg')).toBeNull()
    expect(items[2].querySelector('svg')).toBeNull()
    expect(screen.getByRole('list', { name: 'Progress' })).toBeTruthy()
  })

  it('complete marks every step done and none current', () => {
    render(<Stepper steps={steps} current="review" complete />)
    const items = screen.getAllByRole('listitem')
    for (const item of items) {
      expect(item.querySelector('svg')).toBeTruthy()
      expect(item.getAttribute('aria-current')).toBeNull()
    }
  })

  it('complete makes every connector primary even if current is not last', () => {
    const { container } = render(<Stepper steps={steps} current="upload" complete />)
    const connectors = container.querySelectorAll('li > span[aria-hidden]')
    expect(connectors).toHaveLength(2)
    for (const c of connectors) {
      expect(c.className).toContain('bg-primary')
      expect(c.className).not.toContain('bg-border')
    }
  })
})
