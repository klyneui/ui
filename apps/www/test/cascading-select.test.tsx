import * as React from 'react'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { CascadingSelect, type CascadeOption } from '@/components/cascading-select'

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never
  Element.prototype.scrollIntoView ??= () => {}
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= () => {}
})
afterEach(cleanup)

const options: CascadeOption[] = [
  {
    value: 'bd',
    label: 'Bangladesh',
    children: [
      {
        value: 'dhaka',
        label: 'Dhaka',
        children: [
          { value: 'gulshan', label: 'Gulshan' },
          { value: 'banani', label: 'Banani' },
        ],
      },
      { value: 'ctg', label: 'Chattogram', children: [{ value: 'agrabad', label: 'Agrabad' }] },
    ],
  },
  { value: 'np', label: 'Nepal', children: [{ value: 'ktm', label: 'Kathmandu' }] },
]

const levels = [{ label: 'Country' }, { label: 'Division' }, { label: 'Area' }]

const pick = (combobox: string, option: string) => {
  fireEvent.click(screen.getByRole('combobox', { name: combobox }))
  fireEvent.click(screen.getByRole('option', { name: option }))
}

describe('CascadingSelect (selects layout)', () => {
  it('enables each level once the one before is chosen and reports the path', () => {
    const onValueChange = vi.fn()
    render(<CascadingSelect options={options} levels={levels} onValueChange={onValueChange} />)
    expect((screen.getByRole('combobox', { name: 'Division' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
    pick('Country', 'Bangladesh')
    expect(onValueChange).toHaveBeenLastCalledWith(
      ['bd'],
      expect.objectContaining({ complete: false }),
    )
    pick('Division', 'Dhaka')
    pick('Area', 'Gulshan')
    expect(onValueChange).toHaveBeenLastCalledWith(
      ['bd', 'dhaka', 'gulshan'],
      expect.objectContaining({ complete: true }),
    )
    expect(onValueChange.mock.lastCall?.[1].options.map((o: CascadeOption) => o.label)).toEqual([
      'Bangladesh',
      'Dhaka',
      'Gulshan',
    ])
  })

  it('resets later levels when an earlier one changes', () => {
    const onValueChange = vi.fn()
    render(
      <CascadingSelect
        options={options}
        levels={levels}
        defaultValue={['bd', 'dhaka', 'gulshan']}
        onValueChange={onValueChange}
      />,
    )
    expect(screen.getByRole('combobox', { name: 'Area' }).textContent).toContain('Gulshan')
    pick('Division', 'Chattogram')
    expect(onValueChange).toHaveBeenLastCalledWith(['bd', 'ctg'], expect.anything())
    expect(screen.getByRole('combobox', { name: 'Area' }).textContent).not.toContain('Gulshan')
  })

  it('adds levels as the tree goes deeper when levels are not given', () => {
    render(<CascadingSelect options={options} />)
    expect(screen.getAllByRole('combobox')).toHaveLength(1)
    pick('Level 1', 'Nepal')
    expect(screen.getAllByRole('combobox')).toHaveLength(2)
    pick('Level 2', 'Kathmandu')
    expect(screen.getAllByRole('combobox')).toHaveLength(2)
  })

  it('loads options for each level with loadOptions', async () => {
    const loadOptions = vi.fn(async (path: string[]) => {
      if (path.length === 0) return [{ value: 'np', label: 'Nepal' }]
      return [{ value: 'ktm', label: 'Kathmandu', isLeaf: true }]
    })
    const onValueChange = vi.fn()
    render(
      <CascadingSelect loadOptions={loadOptions} levels={levels} onValueChange={onValueChange} />,
    )
    await vi.waitFor(() =>
      expect(
        (screen.getByRole('combobox', { name: 'Country' }) as HTMLButtonElement).disabled,
      ).toBe(false),
    )
    fireEvent.click(screen.getByRole('combobox', { name: 'Country' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Nepal' }))
    expect(loadOptions).toHaveBeenCalledWith(['np'])
    await vi.waitFor(() =>
      expect(
        (screen.getByRole('combobox', { name: 'Division' }) as HTMLButtonElement).disabled,
      ).toBe(false),
    )
    fireEvent.click(screen.getByRole('combobox', { name: 'Division' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Kathmandu' }))
    expect(onValueChange).toHaveBeenLastCalledWith(
      ['np', 'ktm'],
      expect.objectContaining({ complete: true }),
    )
  })
})

describe('CascadingSelect (menu layout)', () => {
  const openMenu = () => fireEvent.click(screen.getByRole('button', { name: /Choose/ }))

  it('drills through columns and commits a leaf', () => {
    const onValueChange = vi.fn()
    render(
      <CascadingSelect
        layout="menu"
        options={options}
        levels={levels}
        placeholder="Choose a place"
        onValueChange={onValueChange}
      />,
    )
    openMenu()
    fireEvent.click(screen.getByRole('option', { name: 'Bangladesh' }))
    expect(onValueChange).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('option', { name: 'Dhaka' }))
    const area = screen.getByRole('listbox', { name: 'Area' })
    fireEvent.click(within(area).getByRole('option', { name: 'Banani' }))
    expect(onValueChange).toHaveBeenCalledWith(
      ['bd', 'dhaka', 'banani'],
      expect.objectContaining({ complete: true }),
    )
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(screen.getByRole('button', { name: /Bangladesh \/ Dhaka \/ Banani/ })).toBeTruthy()
  })

  it('moves through columns with the arrow keys', () => {
    render(<CascadingSelect layout="menu" options={options} placeholder="Choose" />)
    openMenu()
    const first = screen.getByRole('option', { name: 'Bangladesh' })
    first.focus()
    fireEvent.keyDown(first, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(screen.getByRole('option', { name: 'Nepal' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(screen.getByRole('option', { name: 'Kathmandu' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(screen.getByRole('option', { name: 'Nepal' }))
  })

  it('commits a path that stops early with allowPartial', () => {
    const onValueChange = vi.fn()
    render(
      <CascadingSelect
        layout="menu"
        options={options}
        placeholder="Choose"
        allowPartial
        onValueChange={onValueChange}
      />,
    )
    openMenu()
    fireEvent.click(screen.getByRole('option', { name: 'Bangladesh' }))
    expect(onValueChange).toHaveBeenLastCalledWith(
      ['bd'],
      expect.objectContaining({ complete: false }),
    )
  })

  it('searches every path when searchable', () => {
    const onValueChange = vi.fn()
    render(
      <CascadingSelect
        layout="menu"
        options={options}
        placeholder="Choose"
        searchable
        onValueChange={onValueChange}
      />,
    )
    openMenu()
    fireEvent.change(screen.getByRole('textbox', { name: 'Search' }), {
      target: { value: 'agra' },
    })
    fireEvent.click(screen.getByRole('option', { name: 'Bangladesh / Chattogram / Agrabad' }))
    expect(onValueChange).toHaveBeenCalledWith(['bd', 'ctg', 'agrabad'], expect.anything())
  })

  it('clears with clearable and uses displayValue', () => {
    const onValueChange = vi.fn()
    render(
      <CascadingSelect
        layout="menu"
        options={options}
        placeholder="Choose"
        defaultValue={['np', 'ktm']}
        clearable
        displayValue={(labels) => labels.at(-1)}
        onValueChange={onValueChange}
      />,
    )
    expect(screen.getByRole('button', { name: 'Kathmandu' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(onValueChange).toHaveBeenCalledWith([], expect.objectContaining({ complete: false }))
    expect(screen.getByRole('button', { name: /Choose/ })).toBeTruthy()
  })
})
