import * as React from 'react'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createPortal } from 'react-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { RecordsTable, type RecordsTableProps } from '@/components/records-table'

import {
  defaultRecordsState,
  queryRecords,
  type RecordColumn,
  type RecordsTableState,
} from '@/lib/query-records'

type Invoice = {
  id: string
  name: string
  status: string
  tags: string[]
  amount: number | null
  updated: Date | null
  note: string
}

const at = (day: number, h = 12, m = 0) => new Date(2026, 11, day, h, m)

const rows: Invoice[] = [
  {
    id: 'INV-1',
    name: 'Acme Ltd',
    status: 'paid',
    tags: ['vip'],
    amount: 1200,
    updated: at(3, 0),
    note: 'quarterly',
  },
  {
    id: 'INV-2',
    name: 'Item 10',
    status: 'open',
    tags: [],
    amount: null,
    updated: at(5, 23, 59),
    note: '',
  },
  {
    id: 'INV-3',
    name: 'Item 2',
    status: 'paid',
    tags: ['vip', 'eu'],
    amount: 300,
    updated: at(6),
    note: '',
  },
  {
    id: 'INV-4',
    name: 'Globex',
    status: 'overdue',
    tags: ['eu'],
    amount: 300,
    updated: null,
    note: '',
  },
  { id: 'INV-5', name: 'Initech', status: 'open', tags: [], amount: 50, updated: at(4), note: '' },
  {
    id: 'INV-6',
    name: 'Umbrella',
    status: 'paid',
    tags: [],
    amount: 9000,
    updated: at(1),
    note: '',
  },
]

const columns: RecordColumn<Invoice>[] = [
  { id: 'id', header: 'ID', value: (r) => r.id, type: 'id' },
  { id: 'name', header: 'Customer', value: (r) => r.name },
  {
    id: 'status',
    header: 'Status',
    value: (r) => r.status,
    type: 'status',
    facet: true,
    status: { paid: { label: 'Paid' } },
  },
  { id: 'tags', header: 'Tags', value: (r) => r.tags, facet: true },
  { id: 'amount', header: 'Amount', value: (r) => r.amount, type: 'number', searchable: true },
  { id: 'updated', header: 'Updated', value: (r) => r.updated, type: 'date', searchable: true },
  { id: 'note', header: 'Note', value: (r) => r.note, type: 'long-text', searchable: false },
]

const state = (partial: Partial<RecordsTableState> = {}) =>
  defaultRecordsState(columns, { pageSize: 50, ...partial })
const ids = (result: { rows: Invoice[] }) => result.rows.map((r) => r.id)
const q = (partial: Partial<RecordsTableState> = {}, options = { locale: 'en-US' }) =>
  queryRecords(rows, columns, state(partial), options)

describe('queryRecords', () => {
  it('number and date columns are not searched unless asked', () => {
    const plain = columns.map((c) => ({
      ...c,
      searchable: c.id === 'name' ? undefined : c.searchable,
    }))
    const only = plain.filter((c) => c.id === 'amount' || c.id === 'name')
    const noSearch = only.map((c) => (c.id === 'amount' ? { ...c, searchable: undefined } : c))
    expect(
      queryRecords(rows, noSearch, defaultRecordsState(noSearch, { search: '1200' })).total,
    ).toBe(0)
  })

  it('search matches searchable columns, case-insensitive', () => {
    expect(ids(q({ search: 'ACME' }))).toEqual(['INV-1'])
    expect(ids(q({ search: 'quarterly' }))).toEqual([])
    expect(ids(q({ search: 'eu' }))).toEqual(['INV-3', 'INV-4'])
    expect(ids(q({ search: '1200' }))).toEqual(['INV-1'])
    expect(ids(q({ search: '2026-12-03' }))).toEqual(['INV-1'])
  })

  it('filters use facet columns', () => {
    expect(ids(q({ filters: { status: ['paid'] } }))).toEqual(['INV-1', 'INV-3', 'INV-6'])
    expect(ids(q({ filters: { tags: ['vip'] } }))).toEqual(['INV-1', 'INV-3'])
  })

  it('date range is inclusive and skips empty dates', () => {
    const result = queryRecords(
      rows,
      columns,
      state({ dateRange: { from: new Date(2026, 11, 3), to: new Date(2026, 11, 5) } }),
      { dateColumn: 'updated' },
    )
    expect(ids(result)).toEqual(['INV-1', 'INV-2', 'INV-5'])
  })

  it('sorts numbers, strings and dates, empties last, stable', () => {
    expect(ids(q({ sort: { columnId: 'amount', direction: 'asc' } }))).toEqual([
      'INV-5',
      'INV-3',
      'INV-4',
      'INV-1',
      'INV-6',
      'INV-2',
    ])
    expect(ids(q({ sort: { columnId: 'amount', direction: 'desc' } }))).toEqual([
      'INV-6',
      'INV-1',
      'INV-3',
      'INV-4',
      'INV-5',
      'INV-2',
    ])
    const names = q({ sort: { columnId: 'name', direction: 'asc' } }).rows.map((r) => r.name)
    expect(names.indexOf('Item 2')).toBeLessThan(names.indexOf('Item 10'))
    expect(ids(q({ sort: { columnId: 'updated', direction: 'asc' } }))).toEqual([
      'INV-6',
      'INV-1',
      'INV-5',
      'INV-2',
      'INV-3',
      'INV-4',
    ])
  })

  it('pages and clamps', () => {
    const page1 = q({ pageSize: 2, page: 1 })
    expect(ids(page1)).toEqual(['INV-3', 'INV-4'])
    expect(page1.total).toBe(6)
    const past = q({ pageSize: 2, page: 9 })
    expect(past.page).toBe(2)
    expect(ids(past)).toEqual(['INV-5', 'INV-6'])
    const none = q({ search: 'zzz', page: 3 })
    expect([none.page, none.total, none.rows.length]).toEqual([0, 0, 0])
  })

  it('facets follow the other filters', () => {
    const result = q({ filters: { status: ['paid'] } })
    expect(result.facets.tags).toEqual([
      { value: 'vip', label: 'vip', count: 2 },
      { value: 'eu', label: 'eu', count: 1 },
    ])
    expect(result.facets.status.map((o) => [o.value, o.count])).toEqual([
      ['paid', 3],
      ['open', 2],
      ['overdue', 1],
    ])
  })

  it('status facet labels come from the column status map', () => {
    expect(q().facets.status.find((o) => o.value === 'paid')!.label).toBe('Paid')
  })

  it('given facet options keep their order and get counts', () => {
    const fixed: RecordColumn<Invoice>[] = columns.map((c) =>
      c.id === 'status'
        ? {
            ...c,
            facet: {
              options: [
                { value: 'void', label: 'Void' },
                { value: 'paid', label: 'Paid' },
              ],
            },
          }
        : c,
    )
    const result = queryRecords(rows, fixed, defaultRecordsState(fixed))
    expect(result.facets.status).toEqual([
      { value: 'void', label: 'Void', count: 0 },
      { value: 'paid', label: 'Paid', count: 3 },
    ])
  })

  it('defaultRecordsState hides hidden columns and keeps order', () => {
    const cols = columns.map((c) => (c.id === 'note' ? { ...c, hidden: true } : c))
    const s = defaultRecordsState(cols)
    expect(s.columns.map((c) => c.id)).toEqual(columns.map((c) => c.id))
    expect(s.columns.find((c) => c.id === 'note')!.visible).toBe(false)
    expect([s.search, s.page, s.pageSize]).toEqual(['', 0, 10])
    expect(s.filters).toEqual({})
  })
})

// Radix popper, Radix Select and cmdk need APIs jsdom lacks.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Element.prototype.scrollIntoView ??= () => {}
Element.prototype.hasPointerCapture ??= () => false
Element.prototype.releasePointerCapture ??= () => {}

const many: Invoice[] = Array.from({ length: 12 }, (_, i) => ({
  id: `INV-${100 + i}`,
  name: i === 0 ? 'Acme Ltd' : `Customer ${i}`,
  status: ['paid', 'open', 'overdue'][i % 3],
  tags: [],
  amount: i === 1 ? null : 100 * (i + 1),
  updated: at(1 + (i % 9)),
  note: 'A note',
}))

function renderTable(props: Partial<RecordsTableProps<Invoice>> = {}) {
  return render(
    <RecordsTable<Invoice>
      rows={many}
      columns={columns.map((c) =>
        c.id === 'amount' ? { ...c, number: { style: 'currency', currency: 'USD' } } : c,
      )}
      getRowId={(r) => r.id}
      locale="en-US"
      {...props}
    />,
  )
}

const footer = () => screen.getByTestId('records-footer').textContent!.replace(/\s+/g, ' ')
const headerCell = (name: string) =>
  screen.getAllByRole('columnheader').find((th) => th.textContent!.startsWith(name))!
const bodyRows = () => within(screen.getAllByRole('rowgroup')[1]).getAllByRole('row')
const firstCells = () => bodyRows().map((r) => within(r).getAllByRole('cell')[0].textContent)
const typeSearch = (text: string) => {
  fireEvent.change(screen.getByRole('textbox', { name: 'Search…' }), { target: { value: text } })
  act(() => vi.advanceTimersByTime(200))
}

describe('RecordsTable', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    vi.setSystemTime(new Date(2026, 11, 11, 12))
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('renders headers and built-in cells', () => {
    const custom = columns.map((c) =>
      c.id === 'name' ? { ...c, cell: (r: Invoice) => <b>{r.name.toUpperCase()}</b> } : c,
    )
    renderTable()
    const first = within(bodyRows()[0])
    expect(first.getByRole('button', { name: 'Copy' })).toBeTruthy()
    expect(first.getByText('Paid')).toBeTruthy()
    expect(bodyRows()[0].querySelector('time')).not.toBeNull()
    expect(first.getByText('$100.00')).toBeTruthy()
    expect(within(bodyRows()[1]).getAllByText('—').length).toBeGreaterThan(0)
    expect(first.getByText('A note')).toBeTruthy()
    cleanup()
    renderTable({ columns: custom })
    expect(within(bodyRows()[0]).getByText('ACME LTD')).toBeTruthy()
  })

  it('searches after 200 ms', () => {
    renderTable()
    fireEvent.change(screen.getByRole('textbox', { name: 'Search…' }), {
      target: { value: 'acme' },
    })
    expect(bodyRows()).toHaveLength(10)
    act(() => vi.advanceTimersByTime(200))
    expect(firstCells()).toEqual(['INV-100'])
  })

  it('facet filters and Reset', () => {
    renderTable({ defaultState: { sort: { columnId: 'amount', direction: 'desc' } } })
    fireEvent.click(screen.getByRole('button', { name: /^Status/ }))
    fireEvent.click(screen.getByRole('option', { name: /paid/i }))
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(bodyRows()).toHaveLength(4)
    typeSearch('Customer')
    expect(bodyRows()).toHaveLength(3)
    fireEvent.click(screen.getAllByRole('button', { name: 'Reset' })[0])
    expect(bodyRows()).toHaveLength(10)
    expect(headerCell('Amount').getAttribute('aria-sort')).toBe('descending')
    expect((screen.getByRole('textbox', { name: 'Search…' }) as HTMLInputElement).value).toBe('')
  })

  it('date filter', () => {
    renderTable({ dateFilter: { columnId: 'updated', label: 'Updated' } })
    expect(screen.getByRole('button', { name: 'Updated' })).toBeTruthy()
  })

  it('sort cycles ascending, descending, off', () => {
    renderTable()
    const button = () => within(headerCell('Amount')).getByRole('button')
    expect(button().getAttribute('aria-label')).toBe('Sort by Amount, ascending')
    fireEvent.click(button())
    expect(headerCell('Amount').getAttribute('aria-sort')).toBe('ascending')
    expect(firstCells()[0]).toBe('INV-100')
    fireEvent.click(button())
    expect(headerCell('Amount').getAttribute('aria-sort')).toBe('descending')
    expect(firstCells()[0]).toBe('INV-111')
    fireEvent.click(button())
    expect(headerCell('Amount').getAttribute('aria-sort')).toBe('none')
    expect(firstCells()[0]).toBe('INV-100')
  })

  it('pages', () => {
    renderTable()
    expect(footer()).toContain('1–10 of 12')
    const prev = () => screen.getByRole('button', { name: 'Previous page' }) as HTMLButtonElement
    const next = () => screen.getByRole('button', { name: 'Next page' }) as HTMLButtonElement
    expect(prev().disabled).toBe(true)
    fireEvent.click(next())
    expect(footer()).toContain('11–12 of 12')
    expect(next().disabled).toBe(true)
    fireEvent.pointerDown(screen.getByRole('combobox', { name: 'Rows per page' }), {
      button: 0,
      ctrlKey: false,
      pointerType: 'mouse',
    })
    fireEvent.click(screen.getByRole('option', { name: '25' }))
    expect(footer()).toContain('1–12 of 12')
    cleanup()
    renderTable({ pageSizes: [] })
    expect(screen.queryByRole('combobox', { name: 'Rows per page' })).toBeNull()
  })

  it('filtering resets the page and clamps', () => {
    renderTable()
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    typeSearch('Customer 1')
    expect(footer()).toContain('1–3 of 3')
  })

  it('column picker', () => {
    const cols = columns.map((c) => (c.id === 'note' ? { ...c, hidden: true } : c))
    renderTable({ columns: cols })
    expect(headerCell('Note')).toBeUndefined()
    fireEvent.click(screen.getByRole('button', { name: /Columns/ }))
    fireEvent.click(screen.getByRole('checkbox', { name: /Tags/ }))
    expect(headerCell('Tags')).toBeUndefined()
    cleanup()
    renderTable({ columnPicker: false })
    expect(screen.queryByRole('button', { name: /Columns/ })).toBeNull()
  })

  it('handles state.columns from an older config', () => {
    renderTable({ defaultState: { columns: [{ id: 'gone', visible: true }] } })
    expect(screen.getAllByRole('columnheader')).toHaveLength(columns.length)
  })

  it('empty state', () => {
    renderTable()
    typeSearch('zzz')
    expect(screen.getByText('No records match')).toBeTruthy()
    expect(screen.getByText('Try a different search or clear the filters.')).toBeTruthy()
    const resets = screen.getAllByRole('button', { name: 'Reset' })
    fireEvent.click(resets[resets.length - 1])
    expect(bodyRows()).toHaveLength(10)
    cleanup()
    renderTable({ empty: <p>Nothing</p> })
    typeSearch('zzz')
    expect(screen.getByText('Nothing')).toBeTruthy()
  })

  it('density and striped', () => {
    renderTable({ density: 'compact', striped: true })
    const table = screen.getByRole('table')
    expect(table.getAttribute('data-density')).toBe('compact')
    expect(table.hasAttribute('data-striped')).toBe(true)
  })

  it('reports state changes and starts from defaultState', () => {
    const spy = vi.fn()
    renderTable({
      onStateChange: spy,
      defaultState: { sort: { columnId: 'amount', direction: 'desc' } },
    })
    expect(firstCells()[0]).toBe('INV-111')
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(spy).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 }))
  })
})

describe('RecordsTable, manual mode and extras', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    vi.setSystemTime(new Date(2026, 11, 11, 12))
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  const page1 = many.slice(0, 10).reverse()

  function Manual(
    props: Partial<RecordsTableProps<Invoice>> & { spy?: (s: RecordsTableState) => void },
  ) {
    const { spy, ...rest } = props
    const [state, setState] = React.useState(
      defaultRecordsState(columns, { sort: { columnId: 'amount', direction: 'asc' } }),
    )
    return (
      <RecordsTable<Invoice>
        rows={page1}
        columns={columns}
        getRowId={(r) => r.id}
        locale="en-US"
        manual
        total={42}
        state={state}
        onStateChange={(next) => {
          spy?.(next)
          setState(next)
        }}
        {...rest}
      />
    )
  }

  it('manual mode renders rows as given and pages with total', () => {
    const spy = vi.fn()
    render(<Manual spy={spy} />)
    expect(firstCells()).toEqual(page1.map((r) => r.id))
    expect(footer()).toContain('1–10 of 42')
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(spy).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 }))
    typeSearch('acme')
    expect(spy).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'acme', page: 0 }))
  })

  it('manual facets come from facets or facet.options, else are hidden', () => {
    const { unmount } = render(<Manual />)
    expect(screen.queryByRole('button', { name: /^Status/ })).toBeNull()
    unmount()
    render(<Manual facets={{ status: [{ value: 'paid', label: 'Paid', count: 17 }] }} />)
    fireEvent.click(screen.getByRole('button', { name: /^Status/ }))
    expect(screen.getByRole('option', { name: /Paid/ }).textContent).toContain('17')
  })

  it('edits text cells with onCellEdit only', async () => {
    const onCellEdit = vi.fn()
    const editable = columns.map((c) =>
      c.id === 'name' || c.id === 'amount' ? { ...c, editable: true } : c,
    )
    renderTable({ columns: editable, onCellEdit })
    const row = within(bodyRows()[0])
    fireEvent.click(row.getByRole('button', { name: /Customer/ }))
    const input = row.getByRole('textbox')
    fireEvent.change(input, { target: { value: 'Globex' } })
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' })
    })
    expect(onCellEdit).toHaveBeenCalledWith(many[0], 'name', 'Globex')
    expect(row.queryByRole('button', { name: /^Amount/ })).toBeNull()
    cleanup()
    renderTable({ columns: editable })
    expect(within(bodyRows()[0]).queryByRole('button', { name: /Customer/ })).toBeNull()
  })

  it('row clicks, by mouse and Enter, but not from inner buttons', () => {
    const onRowClick = vi.fn()
    renderTable({ onRowClick })
    const row = bodyRows()[0]
    expect(row.getAttribute('tabindex')).toBe('0')
    fireEvent.click(within(row).getAllByRole('cell')[1])
    expect(onRowClick).toHaveBeenLastCalledWith(many[0])
    fireEvent.keyDown(row, { key: 'Enter' })
    expect(onRowClick).toHaveBeenCalledTimes(2)
    fireEvent.click(within(row).getByRole('button', { name: 'Copy' }))
    expect(onRowClick).toHaveBeenCalledTimes(2)
  })

  it('loading sets aria-busy', () => {
    renderTable({ loading: true })
    expect(screen.getByRole('table').getAttribute('aria-busy')).toBe('true')
  })

  it('uses custom labels', () => {
    renderTable({
      labels: { search: 'Chercher', rows: (f, t, n) => `${f}-${t} sur ${n}`, empty: 'Rien' },
    })
    expect(footer()).toContain('1-10 sur 12')
    fireEvent.change(screen.getByRole('textbox', { name: 'Chercher' }), {
      target: { value: 'zzz' },
    })
    act(() => vi.advanceTimersByTime(200))
    expect(screen.getByText('Rien')).toBeTruthy()
  })
})

describe('RecordsTable, review fixes', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    vi.setSystemTime(new Date(2026, 11, 11, 12))
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('clicks inside portaled content from a cell do not open the row', () => {
    const onRowClick = vi.fn()
    const withMenu = columns.map((c) =>
      c.id === 'name'
        ? {
            ...c,
            cell: (r: Invoice) => (
              <>
                {r.name}
                {createPortal(<span>Menu {r.id}</span>, document.body)}
              </>
            ),
          }
        : c,
    )
    renderTable({ columns: withMenu, onRowClick })
    fireEvent.click(screen.getByText(`Menu ${many[0].id}`))
    expect(onRowClick).not.toHaveBeenCalled()
  })

  it('controlled search box follows outside changes to state.search', () => {
    function Outside() {
      const [s, setS] = React.useState(defaultRecordsState(columns))
      return (
        <>
          <button type="button" onClick={() => setS({ ...s, search: 'acme' })}>
            Set
          </button>
          <RecordsTable<Invoice>
            rows={many}
            columns={columns}
            getRowId={(r) => r.id}
            state={s}
            onStateChange={setS}
          />
        </>
      )
    }
    render(<Outside />)
    fireEvent.click(screen.getByRole('button', { name: 'Set' }))
    expect((screen.getByRole('textbox', { name: 'Search…' }) as HTMLInputElement).value).toBe(
      'acme',
    )
  })

  it('manual mode clamps a page past the end', () => {
    render(
      <RecordsTable<Invoice>
        rows={many.slice(0, 3)}
        columns={columns}
        getRowId={(r) => r.id}
        manual
        total={3}
        state={defaultRecordsState(columns, { page: 4 })}
      />,
    )
    expect(footer()).toContain('1–3 of 3')
    expect(footer()).toContain('Page 1 of 1')
    expect(
      (screen.getByRole('button', { name: 'Previous page' }) as HTMLButtonElement).disabled,
    ).toBe(true)
  })

  it('state={undefined} behaves as uncontrolled', () => {
    renderTable({ state: undefined })
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(footer()).toContain('11–12 of 12')
  })

  it('date-only strings are local days, west of UTC too', () => {
    const tz = process.env.TZ
    process.env.TZ = 'America/New_York'
    try {
      type Row = { id: string; day: string }
      const cols: RecordColumn<Row>[] = [
        { id: 'id', header: 'ID', value: (r) => r.id, type: 'id' },
        { id: 'day', header: 'Day', value: (r) => r.day, type: 'date' },
      ]
      const result = queryRecords(
        [{ id: 'a', day: '2026-03-05' }],
        cols,
        defaultRecordsState(cols, {
          dateRange: { from: new Date(2026, 2, 5), to: new Date(2026, 2, 5) },
        }),
        { dateColumn: 'day' },
      )
      expect(result.total).toBe(1)
    } finally {
      process.env.TZ = tz
    }
  })
})

describe('RecordsTable, scroll area', () => {
  afterEach(cleanup)
  const root = () => document.querySelector<HTMLElement>('[data-slot="scroll-area"]')

  it('wraps the table in a scroll area with a 32rem max height and a sticky header', () => {
    renderTable()
    expect(root()?.contains(screen.getByRole('table'))).toBe(true)
    expect(root()?.style.getPropertyValue('--records-max-height')).toBe('32rem')
    expect(screen.getAllByRole('rowgroup')[0].className).toContain('sticky')
  })

  it('takes a number or CSS length, null for no limit, and stickyHeader false', () => {
    const { unmount } = renderTable({ maxHeight: 400 })
    expect(root()?.style.getPropertyValue('--records-max-height')).toBe('400px')
    unmount()
    renderTable({ maxHeight: null, stickyHeader: false })
    expect(root()?.style.getPropertyValue('--records-max-height')).toBe('')
    expect(screen.getAllByRole('rowgroup')[0].className).not.toContain('sticky')
  })
})
