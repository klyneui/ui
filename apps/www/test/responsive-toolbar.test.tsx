import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { CopyIcon, DownloadIcon, PencilIcon, TrashIcon } from 'lucide-react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { fitToolbar, ResponsiveToolbar, type ToolbarItem } from '@/components/responsive-toolbar'

// jsdom has no layout: give elements widths from their data attributes.
let rootWidth = 1000
const widths: Record<string, number> = { full: 80, icon: 32, more: 32, separator: 9 }
const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth')
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
    configurable: true,
    get(this: HTMLElement) {
      if (this.dataset.slot === 'responsive-toolbar') return rootWidth
      return widths[this.dataset.measure ?? ''] ?? 0
    },
  })
  globalThis.ResizeObserver = class {
    constructor(private callback: ResizeObserverCallback) {}
    observe() {
      this.callback([], this as never)
    }
    unobserve() {}
    disconnect() {}
  } as never
  Element.prototype.scrollIntoView ??= () => {}
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= () => {}
})
afterAll(() => {
  if (original) Object.defineProperty(HTMLElement.prototype, 'offsetWidth', original)
})
afterEach(cleanup)

describe('fitToolbar', () => {
  const m = (priority = 0, pinned = false) => ({ width: 80, iconWidth: 32, priority, pinned })

  it('shows everything when it fits', () => {
    expect(fitToolbar([m(), m(), m()], 248, { moreWidth: 32, gap: 4 })).toEqual({
      shown: [true, true, true],
      iconsOnly: false,
    })
  })

  it('folds the lowest priority first, ties from the end, never pinned', () => {
    // Room for the More button plus two items: 2*80 + 4 + 4 + 32 = 200.
    expect(fitToolbar([m(), m(), m(), m()], 200, { moreWidth: 32, gap: 4 }).shown).toEqual([
      true,
      true,
      false,
      false,
    ])
    expect(fitToolbar([m(0), m(5), m(1), m(0)], 200, { moreWidth: 32, gap: 4 }).shown).toEqual([
      false,
      true,
      true,
      false,
    ])
    expect(fitToolbar([m(0, true), m(5), m(9)], 100, { moreWidth: 32, gap: 4 }).shown).toEqual([
      true,
      false,
      false,
    ])
  })

  it('collapse="icons" drops labels before folding', () => {
    expect(fitToolbar([m(), m(), m()], 110, { moreWidth: 32, gap: 4, collapse: 'icons' })).toEqual({
      shown: [true, true, true],
      iconsOnly: true,
    })
    expect(
      fitToolbar([m(), m(), m()], 80, { moreWidth: 32, gap: 4, collapse: 'icons' }).shown,
    ).toEqual([true, false, false])
  })

  it('drops separators left at an edge or next to each other', () => {
    const sep = { width: 9, separator: true }
    expect(fitToolbar([m(9), sep, m(0), m(0)], 130, { moreWidth: 32, gap: 4 }).shown).toEqual([
      true,
      false,
      false,
      false,
    ])
  })
})

const items = (onSelect = vi.fn()): ToolbarItem[] => [
  { id: 'edit', label: 'Edit', icon: <PencilIcon />, onSelect, pinned: true },
  { id: 'copy', label: 'Duplicate', icon: <CopyIcon />, onSelect },
  { type: 'separator', id: 'sep' },
  { id: 'export', label: 'Export', icon: <DownloadIcon />, onSelect },
  { id: 'delete', label: 'Delete', icon: <TrashIcon />, onSelect, variant: 'destructive' },
]

function renderToolbar(
  width: number,
  props: Partial<React.ComponentProps<typeof ResponsiveToolbar>> = {},
) {
  rootWidth = width
  const onSelect = vi.fn()
  const view = render(
    <ResponsiveToolbar aria-label="Row actions" items={items(onSelect)} {...props} />,
  )
  return { ...view, onSelect, toolbar: screen.getByRole('toolbar', { name: 'Row actions' }) }
}

describe('ResponsiveToolbar', () => {
  it('shows every action when wide, without a More button', () => {
    const { toolbar } = renderToolbar(1000)
    expect(within(toolbar).getByRole('button', { name: 'Delete' })).toBeTruthy()
    expect(within(toolbar).queryByRole('button', { name: 'More actions' })).toBeNull()
    expect(within(toolbar).getByRole('separator')).toBeTruthy()
  })

  it('folds actions into the More menu, which runs them', async () => {
    const { toolbar, onSelect } = renderToolbar(200)
    expect(within(toolbar).getByRole('button', { name: 'Edit' })).toBeTruthy()
    expect(within(toolbar).queryByRole('button', { name: 'Delete' })).toBeNull()
    const more = within(toolbar).getByRole('button', { name: 'More actions' })
    await act(async () => {
      fireEvent.keyDown(more, { key: 'ArrowDown' })
    })
    const menu = screen.getByRole('menu')
    const item = within(menu).getByRole('menuitem', { name: 'Delete' })
    expect(item.getAttribute('data-variant')).toBe('destructive')
    await act(async () => {
      fireEvent.click(item)
    })
    expect(onSelect).toHaveBeenCalledTimes(1)
  })

  it('collapse="icons" keeps actions as labelled icon buttons', () => {
    const { toolbar } = renderToolbar(160, { collapse: 'icons' })
    const button = within(toolbar).getByRole('button', { name: 'Export' })
    expect(button.textContent).toBe('')
    expect(within(toolbar).queryByRole('button', { name: 'More actions' })).toBeNull()
  })

  it('arrow keys move focus with one tab stop', () => {
    const { toolbar } = renderToolbar(1000)
    const buttons = within(toolbar).getAllByRole('button')
    expect(buttons.map((b) => b.tabIndex)).toEqual([0, -1, -1, -1])
    act(() => buttons[0].focus())
    fireEvent.keyDown(buttons[0], { key: 'ArrowRight' })
    expect(document.activeElement).toBe(buttons[1])
    fireEvent.keyDown(buttons[1], { key: 'End' })
    expect(document.activeElement).toBe(buttons[3])
    fireEvent.keyDown(buttons[3], { key: 'ArrowRight' })
    expect(document.activeElement).toBe(buttons[0])
  })

  it('custom More label', () => {
    const { toolbar } = renderToolbar(200, { moreLabel: 'Plus' })
    expect(within(toolbar).getByRole('button', { name: 'Plus' })).toBeTruthy()
  })
})
