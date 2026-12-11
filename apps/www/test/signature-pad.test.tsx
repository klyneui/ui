import * as React from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { SignaturePad, type SignaturePadHandle } from '@/components/signature-pad'

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never
  HTMLCanvasElement.prototype.getContext = (() => null) as never
  HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,AAAA'
})
afterEach(cleanup)

const canvas = () => screen.getByRole('img', { name: 'Signature' })
const draw = (points: [number, number][]) => {
  const [first, ...rest] = points
  fireEvent.pointerDown(canvas(), {
    clientX: first[0],
    clientY: first[1],
    pointerId: 1,
    buttons: 1,
  })
  for (const [x, y] of rest)
    fireEvent.pointerMove(canvas(), { clientX: x, clientY: y, pointerId: 1, buttons: 1 })
  fireEvent.pointerUp(canvas(), { pointerId: 1 })
}
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement

describe('SignaturePad', () => {
  it('starts empty with a placeholder, a guideline and disabled controls', () => {
    render(<SignaturePad />)
    expect(canvas()).toBeTruthy()
    expect(screen.getByText('Sign here')).toBeTruthy()
    expect(document.querySelector('[data-slot="signature-guideline"]')).toBeTruthy()
    expect(button('Clear').disabled).toBe(true)
    expect(button('Undo').disabled).toBe(true)
  })

  it('records strokes from pointer events and undoes them', () => {
    const onChange = vi.fn()
    render(<SignaturePad onChange={onChange} />)
    draw([
      [10, 10],
      [20, 15],
      [30, 25],
    ])
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ isEmpty: false }))
    expect(onChange.mock.lastCall?.[0].strokes).toHaveLength(1)
    expect(onChange.mock.lastCall?.[0].strokes[0].points).toHaveLength(3)
    expect(screen.queryByText('Sign here')).toBeNull()
    draw([
      [40, 40],
      [50, 50],
    ])
    expect(onChange.mock.lastCall?.[0].strokes).toHaveLength(2)
    fireEvent.click(button('Undo'))
    expect(onChange.mock.lastCall?.[0].strokes).toHaveLength(1)
    fireEvent.click(button('Clear'))
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ isEmpty: true }))
  })

  it('exports through the ref', () => {
    const ref = React.createRef<SignaturePadHandle>()
    render(<SignaturePad ref={ref} penColor="#112233" penWidth={3} height={120} />)
    expect(ref.current?.isEmpty()).toBe(true)
    draw([
      [10, 10],
      [20, 20],
    ])
    expect(ref.current?.isEmpty()).toBe(false)
    const svg = ref.current!.toSVG()
    expect(svg).toContain('<svg')
    expect(svg).toContain('M10 10')
    expect(svg).toContain('stroke="#112233"')
    expect(svg).toContain('stroke-width="3"')
    expect(ref.current!.toDataURL()).toBe('data:image/png;base64,AAAA')
    expect(ref.current!.getStrokes()).toHaveLength(1)
    ref.current!.clear()
    expect(ref.current!.isEmpty()).toBe(true)
  })

  it('draws a single tap as a dot', () => {
    const ref = React.createRef<SignaturePadHandle>()
    render(<SignaturePad ref={ref} penColor="#000" />)
    draw([[15, 15]])
    expect(ref.current!.toSVG()).toContain('<circle')
  })

  it('starts from defaultStrokes and ignores input when disabled', () => {
    const onChange = vi.fn()
    const strokes = [
      {
        points: [
          { x: 1, y: 1 },
          { x: 9, y: 9 },
        ],
        color: '#000',
        width: 2,
      },
    ]
    render(<SignaturePad defaultStrokes={strokes} disabled onChange={onChange} />)
    expect(screen.queryByText('Sign here')).toBeNull()
    draw([
      [10, 10],
      [20, 20],
    ])
    expect(onChange).not.toHaveBeenCalled()
    expect(button('Clear').disabled).toBe(true)
  })

  it('lets people type their name instead with allowTyped', () => {
    const ref = React.createRef<SignaturePadHandle>()
    const onChange = vi.fn()
    render(<SignaturePad ref={ref} allowTyped onChange={onChange} />)
    fireEvent.click(screen.getByRole('tab', { name: 'Type' }))
    const field = screen.getByRole('textbox', { name: 'Type your name' })
    fireEvent.change(field, { target: { value: 'Ada Lovelace' } })
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ isEmpty: false, typed: 'Ada Lovelace' }),
    )
    expect(ref.current!.toSVG()).toContain('>Ada Lovelace</text>')
    fireEvent.click(screen.getByRole('tab', { name: 'Draw' }))
    expect(ref.current!.isEmpty()).toBe(true)
  })

  it('hides the guideline and controls when asked', () => {
    render(<SignaturePad guideline={false} showControls={false} placeholder="Draw here" />)
    expect(document.querySelector('[data-slot="signature-guideline"]')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull()
    expect(screen.getByText('Draw here')).toBeTruthy()
  })
})
