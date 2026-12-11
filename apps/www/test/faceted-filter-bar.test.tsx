import * as React from 'react'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  FacetedFilter,
  FacetedFilterBar,
  facetCounts,
  facetOptions,
  filterRows,
  type FacetFilter,
} from '@/components/faceted-filter-bar'

// Radix popper and cmdk need APIs jsdom lacks.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Element.prototype.scrollIntoView ??= () => {}

afterEach(cleanup)

type Row = { s: string | null; tags: string[] | null }

const rows: Row[] = [
  { s: 'active', tags: ['a', 'b'] },
  { s: 'active', tags: ['b', 'b'] },
  { s: 'paused', tags: [] },
  { s: null, tags: ['a'] },
  { s: '', tags: null },
]
const getters = { s: (r: Row) => r.s, tags: (r: Row) => r.tags }
const indexes = (subset: Row[]) => subset.map((r) => rows.indexOf(r))

describe('helpers', () => {
  it('facetCounts counts values, arrays once per value, skipping empties', () => {
    expect(facetCounts(rows, (r) => r.s)).toEqual({ active: 2, paused: 1 })
    expect(facetCounts(rows, (r) => r.tags)).toEqual({ a: 2, b: 2 })
  })

  it('facetOptions builds options sorted by count, then label', () => {
    expect(facetOptions(rows, (r) => r.s)).toEqual([
      { value: 'active', label: 'active', count: 2 },
      { value: 'paused', label: 'paused', count: 1 },
    ])
    expect(
      facetOptions(
        rows,
        (r) => r.s,
        (v) => v.toUpperCase(),
      ).map((o) => o.label),
    ).toEqual(['ACTIVE', 'PAUSED'])
    expect(facetOptions([{ s: 'b' }, { s: 'a' }], (r) => r.s).map((o) => o.value)).toEqual([
      'a',
      'b',
    ])
  })

  it('filterRows matches every active filter', () => {
    expect(indexes(filterRows(rows, {}, getters))).toEqual([0, 1, 2, 3, 4])
    expect(indexes(filterRows(rows, { s: ['active'] }, getters))).toEqual([0, 1])
    expect(indexes(filterRows(rows, { s: ['active'], tags: ['a'] }, getters))).toEqual([0])
    expect(indexes(filterRows(rows, { tags: ['a', 'zzz'] }, getters))).toEqual([0, 3])
    expect(indexes(filterRows(rows, { s: [] }, getters))).toEqual([0, 1, 2, 3, 4])
    expect(indexes(filterRows(rows, { unknown: ['x'] }, getters))).toEqual([0, 1, 2, 3, 4])
    expect(
      indexes(filterRows(rows, { s: ['paused'], tags: ['a'] }, getters, { except: 'tags' })),
    ).toEqual([2])
  })
})

const status: FacetFilter = {
  id: 'status',
  label: 'Status',
  options: [
    { value: 'active', label: 'Active', count: 12, icon: <svg data-testid="active-icon" /> },
    { value: 'paused', label: 'Paused', count: 3, description: 'On hold' },
    { value: 'archived', label: 'Archived', count: 0 },
  ],
}

const many: FacetFilter = {
  id: 'owner',
  label: 'Owner',
  options: ['Ada', 'Ben', 'Cy', 'Dee', 'Eve', 'Fay', 'Gus', 'Hal'].map((n) => ({
    value: n.toLowerCase(),
    label: n,
  })),
}

// The trigger is the only element that opens a dialog.
const trigger = () =>
  screen.getAllByRole('button').find((b) => b.getAttribute('aria-haspopup') === 'dialog')!
const open = () => fireEvent.click(trigger())
const option = (name: string | RegExp) => screen.getByRole('option', { name })
const badges = () =>
  Array.from(trigger().querySelectorAll('[data-slot="badge"]')).map((b) => b.textContent)

describe('FacetedFilter', () => {
  it('trigger shows the label, and chips for a selection', () => {
    const { rerender } = render(<FacetedFilter filter={status} value={[]} />)
    expect(trigger().textContent).toBe('Status')
    rerender(<FacetedFilter filter={status} value={['active', 'paused']} />)
    expect(badges()).toEqual(['Active', 'Paused'])
    expect(trigger().getAttribute('aria-label')).toBe('Status, Active, Paused')
  })

  it('maxChips and chips modes', () => {
    const all = ['active', 'paused', 'archived']
    const { rerender } = render(<FacetedFilter filter={status} value={all} />)
    expect(badges()).toEqual(['3 selected'])
    expect(trigger().getAttribute('aria-label')).toBe('Status, 3 selected')
    rerender(<FacetedFilter filter={status} value={['active']} chips="count" />)
    expect(badges()).toEqual(['1 selected'])
    rerender(<FacetedFilter filter={status} value={['active']} chips="none" />)
    expect(badges()).toEqual([])
    expect(trigger().getAttribute('aria-label')).toBe('Status, Active')
    rerender(<FacetedFilter filter={status} value={all} maxChips={3} />)
    expect(badges()).toEqual(['Active', 'Paused', 'Archived'])
  })

  it('multi toggles and stays open', () => {
    const spy = vi.fn()
    const { rerender } = render(<FacetedFilter filter={status} value={[]} onValueChange={spy} />)
    open()
    fireEvent.click(option(/Active/))
    expect(spy).toHaveBeenLastCalledWith(['active'])
    expect(screen.queryByRole('listbox')).not.toBeNull()
    rerender(<FacetedFilter filter={status} value={['active']} onValueChange={spy} />)
    fireEvent.click(option(/Active/))
    expect(spy).toHaveBeenLastCalledWith([])
  })

  it('single replaces and closes', () => {
    const single = { ...status, multiple: false }
    const spy = vi.fn()
    const { unmount } = render(
      <FacetedFilter filter={single} value={['active']} onValueChange={spy} />,
    )
    open()
    fireEvent.click(option(/Paused/))
    expect(spy).toHaveBeenLastCalledWith(['paused'])
    expect(screen.queryByRole('listbox')).toBeNull()
    open()
    fireEvent.click(option(/Active/))
    expect(spy).toHaveBeenLastCalledWith([])
    unmount()
    render(<FacetedFilter filter={single} value={['active', 'paused']} onValueChange={spy} />)
    open()
    expect(option(/Active/).getAttribute('data-checked')).toBe('true')
    expect(option(/Paused/).getAttribute('data-checked')).toBe('true')
    fireEvent.click(option(/Archived/))
    expect(spy).toHaveBeenLastCalledWith(['archived'])
  })

  it('shows counts, descriptions and icons', () => {
    const { unmount } = render(<FacetedFilter filter={status} value={[]} />)
    open()
    expect(option(/Active/).textContent).toContain('12')
    expect(option(/Paused/).textContent).toContain('On hold')
    expect(within(option(/Active/)).getByTestId('active-icon')).toBeTruthy()
    unmount()
    render(<FacetedFilter filter={status} value={[]} showCounts={false} />)
    open()
    expect(option(/Active/).textContent).not.toContain('12')
  })

  it('hideEmpty hides zero counts unless selected', () => {
    const filter = { ...status, options: [...status.options, { value: 'x', label: 'NoCount' }] }
    const { unmount } = render(<FacetedFilter filter={filter} value={[]} hideEmpty />)
    open()
    expect(screen.queryByRole('option', { name: /Archived/ })).toBeNull()
    expect(option(/NoCount/)).toBeTruthy()
    unmount()
    render(<FacetedFilter filter={filter} value={['archived']} hideEmpty />)
    open()
    expect(option(/Archived/)).toBeTruthy()
  })

  it('offers Clear filter only with a selection', () => {
    const spy = vi.fn()
    const { unmount } = render(<FacetedFilter filter={status} value={[]} onValueChange={spy} />)
    open()
    expect(screen.queryByRole('option', { name: 'Clear filter' })).toBeNull()
    unmount()
    render(<FacetedFilter filter={status} value={['paused']} onValueChange={spy} />)
    open()
    fireEvent.click(option('Clear filter'))
    expect(spy).toHaveBeenLastCalledWith([])
  })

  it('searches by label, with an empty message', () => {
    const { unmount } = render(<FacetedFilter filter={many} value={[]} />)
    open()
    const input = screen.getByPlaceholderText('Search owner')
    fireEvent.change(input, { target: { value: 'EV' } })
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Eve'])
    fireEvent.change(input, { target: { value: 'zzz' } })
    expect(screen.getByText('No results')).toBeTruthy()
    unmount()
    const r = render(<FacetedFilter filter={status} value={[]} />)
    open()
    expect(screen.queryByRole('combobox')).toBeNull()
    r.unmount()
    render(<FacetedFilter filter={{ ...status, searchable: true }} value={[]} />)
    open()
    expect(screen.getByPlaceholderText('Search status')).toBeTruthy()
  })

  it('shows selected values that are not options, and lets you untick them', () => {
    const spy = vi.fn()
    render(<FacetedFilter filter={status} value={['legacy', 'active']} onValueChange={spy} />)
    expect(badges()).toEqual(['legacy', 'Active'])
    open()
    fireEvent.click(option('legacy'))
    expect(spy).toHaveBeenLastCalledWith(['active'])
  })

  it('exposes the ticked state to screen readers', () => {
    render(<FacetedFilter filter={status} value={['paused']} />)
    open()
    expect(option(/Paused/).getAttribute('aria-checked')).toBe('true')
    expect(option(/Active/).getAttribute('aria-checked')).toBe('false')
  })

  it('hides Clear filter while searching, so Enter cannot wipe the filter', () => {
    render(<FacetedFilter filter={many} value={['ada']} />)
    open()
    expect(option('Clear filter')).toBeTruthy()
    fireEvent.change(screen.getByPlaceholderText('Search owner'), { target: { value: 'clear' } })
    expect(screen.queryByRole('option', { name: 'Clear filter' })).toBeNull()
    expect(screen.getByText('No results')).toBeTruthy()
  })

  it('handles duplicate labels', () => {
    const spy = vi.fn()
    const filter = {
      id: 'd',
      label: 'Dup',
      options: [
        { value: 'x', label: 'Same' },
        { value: 'y', label: 'Same' },
      ],
    }
    render(<FacetedFilter filter={filter} value={[]} onValueChange={spy} />)
    open()
    const options = screen.getAllByRole('option', { name: 'Same' })
    expect(options).toHaveLength(2)
    fireEvent.click(options[1])
    expect(spy).toHaveBeenLastCalledWith(['y'])
  })

  it('does not pick a disabled option', () => {
    const spy = vi.fn()
    const filter = { ...status, options: [{ value: 'off', label: 'Off', disabled: true }] }
    render(<FacetedFilter filter={filter} value={[]} onValueChange={spy} />)
    open()
    expect(option('Off').getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(option('Off'))
    expect(spy).not.toHaveBeenCalled()
  })

  it('uses custom labels', () => {
    const labels = {
      clear: 'Effacer',
      selected: (n: number) => `${n} choisis`,
      noResults: 'Rien',
      search: () => 'Chercher',
    }
    render(<FacetedFilter filter={many} value={['ada', 'ben', 'cy']} labels={labels} />)
    expect(badges()).toEqual(['3 choisis'])
    open()
    expect(option('Effacer')).toBeTruthy()
    fireEvent.change(screen.getByPlaceholderText('Chercher'), { target: { value: 'zzz' } })
    expect(screen.getByText('Rien')).toBeTruthy()
  })

  it('works uncontrolled', () => {
    render(<FacetedFilter filter={status} defaultValue={['active']} />)
    open()
    fireEvent.click(option(/Paused/))
    expect(badges()).toEqual(['Active', 'Paused'])
  })
})

const owner: FacetFilter = {
  id: 'owner',
  label: 'Owner',
  options: [
    { value: 'sam', label: 'Sam' },
    { value: 'kim', label: 'Kim' },
  ],
}
const filters = [status, owner]

const triggerFor = (label: string) =>
  screen
    .getAllByRole('button')
    .find(
      (b) =>
        b.getAttribute('aria-haspopup') === 'dialog' &&
        b.getAttribute('aria-label')!.startsWith(label),
    )!
const pickIn = (label: string, optionName: RegExp) => {
  fireEvent.click(triggerFor(label))
  fireEvent.click(screen.getByRole('option', { name: optionName }))
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
}
const reset = () => screen.queryByRole('button', { name: /Reset|Tout effacer/ })

describe('FacetedFilterBar', () => {
  it('renders a button per filter, with start and end slots around them', () => {
    const { container } = render(
      <FacetedFilterBar
        filters={filters}
        value={{}}
        start={<input aria-label="Search" />}
        end={<span>END</span>}
      />,
    )
    expect(triggerFor('Status')).toBeTruthy()
    expect(triggerFor('Owner')).toBeTruthy()
    const order = Array.from(container.firstElementChild!.children).map(
      (el) => el.getAttribute('aria-label')?.split(',')[0] ?? el.textContent,
    )
    expect(order).toEqual(['Search', 'Status', 'Owner', 'END'])
  })

  it('selecting updates the value object, without empty entries', () => {
    const spy = vi.fn()
    const { rerender } = render(
      <FacetedFilterBar filters={filters} value={{}} onValueChange={spy} />,
    )
    pickIn('Status', /Active/)
    expect(spy).toHaveBeenLastCalledWith({ status: ['active'] })
    rerender(
      <FacetedFilterBar filters={filters} value={{ status: ['active'] }} onValueChange={spy} />,
    )
    pickIn('Status', /Active/)
    expect(spy).toHaveBeenLastCalledWith({})
  })

  it("keeps ids the bar doesn't draw, also on Reset", () => {
    const spy = vi.fn()
    render(
      <FacetedFilterBar
        filters={filters}
        value={{ page: ['2'], status: ['active'] }}
        onValueChange={spy}
      />,
    )
    pickIn('Owner', /Sam/)
    expect(spy).toHaveBeenLastCalledWith({ page: ['2'], status: ['active'], owner: ['sam'] })
    fireEvent.click(reset()!)
    expect(spy).toHaveBeenLastCalledWith({ page: ['2'] })
  })

  it('shows Reset only while one of its filters is active', () => {
    const { rerender } = render(<FacetedFilterBar filters={filters} value={{}} />)
    expect(reset()).toBeNull()
    rerender(<FacetedFilterBar filters={filters} value={{ page: ['2'] }} />)
    expect(reset()).toBeNull()
    rerender(<FacetedFilterBar filters={filters} value={{ status: ['active'] }} />)
    expect(reset()).not.toBeNull()
    rerender(
      <FacetedFilterBar filters={filters} value={{ status: ['active'] }} resettable={false} />,
    )
    expect(reset()).toBeNull()
    rerender(
      <FacetedFilterBar
        filters={filters}
        value={{ status: ['active'] }}
        labels={{ reset: 'Tout effacer' }}
      />,
    )
    expect(reset()!.textContent).toContain('Tout effacer')
  })

  it('passes display props to every filter', () => {
    render(
      <FacetedFilterBar
        filters={filters}
        value={{ status: ['active'] }}
        chips="count"
        size="default"
      />,
    )
    expect(triggerFor('Status').textContent).toContain('1 selected')
  })

  it('works uncontrolled', () => {
    render(<FacetedFilterBar filters={filters} defaultValue={{ status: ['active'] }} />)
    pickIn('Owner', /Sam/)
    expect(triggerFor('Status').getAttribute('aria-label')).toBe('Status, Active')
    expect(triggerFor('Owner').getAttribute('aria-label')).toBe('Owner, Sam')
    fireEvent.click(reset()!)
    expect(triggerFor('Status').getAttribute('aria-label')).toBe('Status')
    expect(triggerFor('Owner').getAttribute('aria-label')).toBe('Owner')
  })
})
