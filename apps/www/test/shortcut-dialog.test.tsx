import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import {
  formatShortcut,
  Shortcut,
  ShortcutDialog,
  type ShortcutItem,
} from '@/components/shortcut-dialog'

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never
  Element.prototype.scrollIntoView ??= () => {}
})
afterEach(cleanup)

const shortcuts: ShortcutItem[] = [
  { keys: 'mod+k', description: 'Open command menu', group: 'General' },
  { keys: '?', description: 'Show keyboard shortcuts', group: 'General' },
  { keys: 'g i', description: 'Go to invoices', group: 'Navigation' },
  { keys: ['j', 'arrowdown'], description: 'Next row', group: 'Table' },
]

const press = (key: string, init: KeyboardEventInit = {}, target: Element = document.body) =>
  act(() => {
    fireEvent.keyDown(target, { key, ...init })
  })

describe('formatShortcut', () => {
  it('shows modifiers for the platform', () => {
    expect(formatShortcut('mod+k', 'mac')).toEqual([['⌘', 'K']])
    expect(formatShortcut('mod+k', 'other')).toEqual([['Ctrl', 'K']])
    expect(formatShortcut('shift+arrowup', 'mac')).toEqual([['⇧', '↑']])
    expect(formatShortcut('alt+enter', 'other')).toEqual([['Alt', 'Enter']])
  })

  it('splits sequences on spaces', () => {
    expect(formatShortcut('g i', 'other')).toEqual([['G'], ['I']])
  })
})

describe('Shortcut', () => {
  it('renders keys with a spoken name', () => {
    const { container } = render(<Shortcut keys="mod+shift+p" platform="mac" />)
    expect([...container.querySelectorAll('[data-slot="kbd"]')].map((k) => k.textContent)).toEqual([
      '⌘',
      '⇧',
      'P',
    ])
    expect(screen.getByText('Command Shift P')).toBeTruthy()
  })

  it('sequences and alternatives', () => {
    render(<Shortcut keys={['g i', 'mod+i']} platform="other" />)
    expect(screen.getByText('G then I, or Control I')).toBeTruthy()
  })
})

describe('ShortcutDialog', () => {
  it('opens with "?" and lists shortcuts by group', () => {
    render(<ShortcutDialog shortcuts={shortcuts} platform="other" />)
    expect(screen.queryByRole('dialog')).toBeNull()
    press('?', { shiftKey: true })
    const dialog = screen.getByRole('dialog', { name: 'Keyboard shortcuts' })
    expect(
      within(dialog)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(['General', 'Navigation', 'Table'])
    expect(within(dialog).getByText('Go to invoices')).toBeTruthy()
  })

  it('ignores the hotkey while typing in a field', () => {
    render(
      <>
        <input aria-label="Notes" />
        <ShortcutDialog shortcuts={shortcuts} />
      </>,
    )
    press('?', { shiftKey: true }, screen.getByLabelText('Notes'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('a custom hotkey, or none', () => {
    const { unmount } = render(
      <ShortcutDialog shortcuts={shortcuts} hotkey="mod+/" platform="other" />,
    )
    press('?', { shiftKey: true })
    expect(screen.queryByRole('dialog')).toBeNull()
    press('/', { ctrlKey: true })
    expect(screen.getByRole('dialog')).toBeTruthy()
    unmount()
    render(<ShortcutDialog shortcuts={shortcuts} hotkey={false} />)
    press('?', { shiftKey: true })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('search filters by description, group or key', () => {
    render(<ShortcutDialog shortcuts={shortcuts} defaultOpen platform="other" />)
    const search = screen.getByRole('searchbox', { name: 'Search shortcuts' })
    fireEvent.change(search, { target: { value: 'invoice' } })
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByText('invoice').tagName).toBe('MARK')
    fireEvent.change(search, { target: { value: 'table' } })
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    fireEvent.change(search, { target: { value: 'zzz' } })
    expect(screen.getByText('No shortcuts found.')).toBeTruthy()
  })

  it('a trigger, a title and no search box', () => {
    render(
      <ShortcutDialog
        shortcuts={shortcuts}
        trigger={<button type="button">Shortcuts</button>}
        title="Raccourcis"
        search={false}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Shortcuts' }))
    expect(screen.getByRole('dialog', { name: 'Raccourcis' })).toBeTruthy()
    expect(screen.queryByRole('searchbox')).toBeNull()
  })
})

describe('ShortcutDialog palette variant', () => {
  const run = vi.fn()
  const items: ShortcutItem[] = [
    { keys: 'mod+k', description: 'Open command menu', group: 'General', onSelect: run },
    {
      keys: 'g i',
      description: 'Go to invoices',
      group: 'Navigation',
      keywords: ['billing'],
      icon: <svg data-testid="invoice-icon" />,
    },
    { keys: ['j', 'arrowdown'], description: 'Next row', group: 'Table' },
  ]

  it('opens with a focused search box and lists shortcuts as options', () => {
    render(<ShortcutDialog shortcuts={items} variant="palette" platform="other" />)
    press('?', { shiftKey: true })
    const dialog = screen.getByRole('dialog', { name: 'Keyboard shortcuts' })
    const search = within(dialog).getByRole('combobox', { name: 'Search shortcuts' })
    expect(document.activeElement).toBe(search)
    expect(within(dialog).getAllByRole('option')).toHaveLength(3)
    expect(within(dialog).getByTestId('invoice-icon')).toBeTruthy()
    expect(dialog.querySelector('[data-slot="shortcut-dialog-footer"]')!.textContent).toContain(
      'Navigate',
    )
    // The results scroll in a shadcn ScrollArea, not in the list itself.
    const list = dialog.querySelector('[data-slot="command-list"]')!
    expect(list.closest('[data-slot="scroll-area-viewport"]')).toBeTruthy()
  })

  it('typing filters by description, keywords and keys, with highlights', () => {
    render(<ShortcutDialog shortcuts={items} variant="palette" defaultOpen platform="other" />)
    const search = screen.getByRole('combobox', { name: 'Search shortcuts' })
    fireEvent.change(search, { target: { value: 'invo' } })
    expect(screen.getAllByRole('option')).toHaveLength(1)
    expect(screen.getByText('invo').tagName).toBe('MARK')
    fireEvent.change(search, { target: { value: 'billing' } })
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      expect.stringContaining('Go to invoices'),
    ])
    fireEvent.change(search, { target: { value: 'ctrl' } })
    expect(screen.getAllByRole('option')).toHaveLength(1)
    fireEvent.change(search, { target: { value: 'zzz' } })
    expect(screen.getByText('No shortcuts found.')).toBeTruthy()
  })

  it('Enter runs the selected shortcut and closes', () => {
    run.mockClear()
    const onOpenChange = vi.fn()
    render(
      <ShortcutDialog
        shortcuts={items}
        variant="palette"
        defaultOpen
        onOpenChange={onOpenChange}
        platform="other"
      />,
    )
    const search = screen.getByRole('combobox', { name: 'Search shortcuts' })
    fireEvent.change(search, { target: { value: 'command' } })
    fireEvent.keyDown(search, { key: 'Enter' })
    expect(run).toHaveBeenCalledTimes(1)
    expect(onOpenChange).toHaveBeenLastCalledWith(false)
  })
})
