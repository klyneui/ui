import { act, cleanup, fireEvent, render, renderHook, screen, within } from '@testing-library/react'
import { createPortal } from 'react-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  defaultRecordsState,
  useRecordsTable,
  type RecordColumn,
  type RecordsTableState,
  type UseRecordsTableOptions,
} from '@/hooks/use-records-table'

type Row = { id: string; name: string; status: string; amount: number; updated: Date }

const rows: Row[] = Array.from({ length: 12 }, (_, i) => ({
  id: `R-${100 + i}`,
  name: i === 0 ? 'Acme' : `Customer ${i}`,
  status: ['paid', 'open', 'overdue'][i % 3],
  amount: 100 * (i + 1),
  updated: new Date(2026, 11, 1 + i),
}))

const columns: RecordColumn<Row>[] = [
  { id: 'id', header: 'ID', value: (r) => r.id, type: 'id' },
  { id: 'name', header: 'Name', value: (r) => r.name },
  { id: 'status', header: 'Status', value: (r) => r.status, type: 'status', facet: true },
  { id: 'amount', header: 'Amount', value: (r) => r.amount, type: 'number' },
  { id: 'updated', header: 'Updated', value: (r) => r.updated, type: 'date', hidden: true },
]

const setup = (options: Partial<UseRecordsTableOptions<Row>> = {}) =>
  renderHook(
    (props: Partial<UseRecordsTableOptions<Row>>) =>
      useRecordsTable<Row>({ rows, columns, getRowId: (r) => r.id, locale: 'en-US', ...props }),
    { initialProps: options },
  )

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
  vi.setSystemTime(new Date(2026, 11, 11, 12))
})
afterEach(() => vi.useRealTimers())

describe('useRecordsTable', () => {
  it('starts at page 0 with the first page size and pages the rows', () => {
    const { result } = setup()
    expect(result.current.state.pageSize).toBe(10)
    expect(result.current.rows).toHaveLength(10)
    expect(result.current).toMatchObject({ total: 12, page: 0, pageCount: 2, from: 1, to: 10 })
    expect(result.current.summary).toBe('1–10 of 12')
    expect(result.current.canPreviousPage).toBe(false)
    act(() => result.current.nextPage())
    expect(result.current.page).toBe(1)
    expect(result.current.rows).toHaveLength(2)
    expect(result.current.canNextPage).toBe(false)
    act(() => result.current.previousPage())
    expect(result.current.page).toBe(0)
  })

  it('setSearch updates searchText at once and the state after 200 ms, back to page 0', () => {
    const { result } = setup()
    act(() => result.current.nextPage())
    act(() => result.current.setSearch('acme'))
    expect(result.current.searchText).toBe('acme')
    expect(result.current.state.search).toBe('')
    act(() => vi.advanceTimersByTime(199))
    expect(result.current.state.search).toBe('')
    act(() => vi.advanceTimersByTime(1))
    expect(result.current.state).toMatchObject({ search: 'acme', page: 0 })
    expect(result.current.total).toBe(1)
  })

  it('reset cancels a pending search', () => {
    const { result } = setup()
    act(() => result.current.setFilters({ status: ['paid'] }))
    act(() => result.current.setSearch('x'))
    act(() => result.current.reset())
    act(() => vi.advanceTimersByTime(300))
    expect(result.current.state.search).toBe('')
    expect(result.current.searchText).toBe('')
    expect(result.current.state.filters).toEqual({})
  })

  it('searchDelay 0 sets the search in the same act', () => {
    const { result } = setup({ searchDelay: 0 })
    act(() => result.current.setSearch('acme'))
    expect(result.current.state.search).toBe('acme')
  })

  it('setFilters, setDateRange, setSort, setPageSize reset the page; setPage does not', () => {
    const { result } = setup()
    const toPage1 = () => act(() => result.current.setPage(1))
    toPage1()
    expect(result.current.page).toBe(1)
    act(() => result.current.setFilters({ status: ['paid', 'open', 'overdue'] }))
    expect(result.current.page).toBe(0)
    toPage1()
    act(() =>
      result.current.setDateRange({ from: new Date(2026, 11, 1), to: new Date(2026, 11, 31) }),
    )
    expect(result.current.page).toBe(0)
    toPage1()
    act(() => result.current.setSort({ columnId: 'amount', direction: 'desc' }))
    expect(result.current.page).toBe(0)
    expect(result.current.rows[0].id).toBe('R-111')
    toPage1()
    act(() => result.current.setPageSize(25))
    expect(result.current.state).toMatchObject({ page: 0, pageSize: 25 })
  })

  it('toggleSort cycles asc → desc → off', () => {
    const { result } = setup()
    expect(result.current.getSort('amount')).toBeUndefined()
    act(() => result.current.toggleSort('amount'))
    expect(result.current.getSort('amount')).toBe('asc')
    act(() => result.current.toggleSort('amount'))
    expect(result.current.getSort('amount')).toBe('desc')
    act(() => result.current.toggleSort('amount'))
    expect(result.current.getSort('amount')).toBeUndefined()
    expect(result.current.state.sort).toBeUndefined()
  })

  it('filters lists facet columns with counts, and hasQuery follows search, filters and date range', () => {
    const { result } = setup({ searchDelay: 0 })
    expect(result.current.filters.map((f) => f.id)).toEqual(['status'])
    expect(result.current.filters[0].label).toBe('Status')
    expect(result.current.filters[0].options.map((o) => [o.value, o.count])).toEqual(
      expect.arrayContaining([
        ['paid', 4],
        ['open', 4],
        ['overdue', 4],
      ]),
    )
    expect(result.current.facets.status).toHaveLength(3)
    expect(result.current.hasQuery).toBe(false)
    act(() => result.current.setSearch('acme'))
    expect(result.current.hasQuery).toBe(true)
    act(() => result.current.reset())
    act(() => result.current.setFilters({ status: ['paid'] }))
    expect(result.current.hasQuery).toBe(true)
    act(() => result.current.reset())
    act(() => result.current.setDateRange({ from: new Date(2026, 11, 1) }))
    expect(result.current.hasQuery).toBe(true)
  })

  it('controlled: reports changes through onStateChange and shows the given state', () => {
    const onStateChange = vi.fn()
    const given = defaultRecordsState(columns, { page: 1 })
    const { result, rerender } = setup({ state: given, onStateChange })
    expect(result.current.page).toBe(1)
    act(() => result.current.previousPage())
    expect(onStateChange).toHaveBeenLastCalledWith(expect.objectContaining({ page: 0 }))
    expect(result.current.page).toBe(1)
    rerender({ state: { ...given, page: 0, search: 'acme' }, onStateChange })
    expect(result.current.total).toBe(1)
    expect(result.current.searchText).toBe('acme')
  })

  it('state undefined is uncontrolled', () => {
    const { result } = setup({ state: undefined })
    act(() => result.current.nextPage())
    expect(result.current.page).toBe(1)
  })

  it('manual: rows as given, total from options, page clamped, facets from options or hidden', () => {
    const pageRows = rows.slice(0, 3)
    const { result, rerender } = setup({
      manual: true,
      rows: pageRows,
      total: 3,
      state: defaultRecordsState(columns, { page: 4 }),
    })
    expect(result.current.rows).toBe(pageRows)
    expect(result.current).toMatchObject({ total: 3, page: 0, pageCount: 1, from: 1, to: 3 })
    expect(result.current.filters).toEqual([])
    rerender({
      manual: true,
      rows: pageRows,
      total: 40,
      state: defaultRecordsState(columns),
      facets: { status: [{ value: 'paid', label: 'Paid', count: 17 }] },
    })
    expect(result.current.summary).toBe('1–3 of 40')
    expect(result.current.filters[0].options).toEqual([{ value: 'paid', label: 'Paid', count: 17 }])
  })

  it('columns: hidden columns are left out of columns, columnState follows setColumns', () => {
    const { result } = setup()
    expect(result.current.columns.map((c) => c.id)).toEqual(['id', 'name', 'status', 'amount'])
    expect(result.current.columnOptions.map((c) => c.id)).toEqual([
      'id',
      'name',
      'status',
      'amount',
      'updated',
    ])
    act(() =>
      result.current.setColumns([
        { id: 'updated', visible: true },
        { id: 'name', visible: true },
        { id: 'id', visible: false },
        { id: 'status', visible: false },
        { id: 'amount', visible: false },
      ]),
    )
    expect(result.current.columns.map((c) => c.id)).toEqual(['updated', 'name'])
    expect(result.current.columnState[0]).toEqual({ id: 'updated', visible: true })
  })

  it('an inline columns array each render does not loop', () => {
    const { result, rerender } = setup({ columns: [...columns] })
    for (let i = 0; i < 3; i++) rerender({ columns: [...columns] })
    expect(result.current.rows).toHaveLength(10)
    expect(result.current.total).toBe(12)
  })

  it('labels override summary', () => {
    const { result } = setup({ labels: { rows: (f, t, n) => `${f}-${t} sur ${n}` } })
    expect(result.current.summary).toBe('1-10 sur 12')
  })

  it('setState merges a patch into the latest state', () => {
    const { result } = setup()
    act(() =>
      result.current.setState({ page: 1, pageSize: 5 } satisfies Partial<RecordsTableState>),
    )
    expect(result.current.state).toMatchObject({ page: 1, pageSize: 5 })
    expect(result.current.rows).toHaveLength(5)
  })
})

function Harness(
  props: Partial<UseRecordsTableOptions<Row>> & { overrides?: boolean; onNext?: () => void },
) {
  const { overrides, onNext, ...options } = props
  const api = useRecordsTable<Row>({
    rows,
    columns,
    getRowId: (r) => r.id,
    locale: 'en-US',
    ...options,
  })
  const size = api.getPageSizeProps()
  return (
    <div>
      <input {...api.getSearchInputProps()} />
      <table>
        <thead>
          <tr>
            {api.columns.map((c) => (
              <th key={c.id} {...api.getHeaderProps(c.id)} data-testid={`th-${c.id}`}>
                <button {...api.getSortButtonProps(c.id)}>{c.header}</button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {api.rows.map((r) => (
            <tr key={r.id} {...api.getRowProps(r)} data-testid={`row-${r.id}`}>
              <td>{r.name}</td>
              <td>
                <button type="button">Inner {r.id}</button>
                {createPortal(<span>Portal {r.id}</span>, document.body)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <select
        aria-label={size['aria-label']}
        value={size.value}
        onChange={(e) => size.onValueChange(e.target.value)}
      >
        {size.options.map((n) => (
          <option key={n} value={String(n)}>
            {n}
          </option>
        ))}
      </select>
      <span data-testid="summary">{api.summary}</span>
      <span data-testid="options">{size.options.join(',')}</span>
      <button {...api.getPreviousPageProps()}>prev</button>
      <button
        {...(overrides
          ? api.getNextPageProps({ onClick: onNext, className: 'x', 'aria-label': 'Onward' })
          : api.getNextPageProps())}
      >
        next
      </button>
    </div>
  )
}

describe('useRecordsTable prop getters', () => {
  afterEach(cleanup)

  it('search input props: type search, label, value, typing goes through setSearch', () => {
    render(<Harness searchDelay={0} />)
    const box = screen.getByRole('searchbox', { name: 'Search…' }) as HTMLInputElement
    fireEvent.change(box, { target: { value: 'acme' } })
    expect(box.value).toBe('acme')
    expect(screen.getByTestId('summary').textContent).toBe('1–1 of 1')
  })

  it('sort button and header props: labels follow the cycle, aria-sort on the header, nothing for sortable false', () => {
    render(
      <Harness columns={columns.map((c) => (c.id === 'id' ? { ...c, sortable: false } : c))} />,
    )
    const th = screen.getByTestId('th-amount')
    expect(th.getAttribute('aria-sort')).toBe('none')
    fireEvent.click(screen.getByRole('button', { name: 'Sort by Amount, ascending' }))
    expect(th.getAttribute('aria-sort')).toBe('ascending')
    fireEvent.click(screen.getByRole('button', { name: 'Sort by Amount, descending' }))
    expect(th.getAttribute('aria-sort')).toBe('descending')
    fireEvent.click(screen.getByRole('button', { name: 'Clear sort by Amount' }))
    expect(th.getAttribute('aria-sort')).toBe('none')
    expect(screen.getByTestId('th-id').hasAttribute('aria-sort')).toBe(false)
    const idButton = within(screen.getByTestId('th-id')).getByRole('button')
    expect(idButton.hasAttribute('aria-label')).toBe(false)
    fireEvent.click(idButton)
    expect(screen.getByTestId('th-id').hasAttribute('aria-sort')).toBe(false)
  })

  it('pager props: labels, disabled at the ends, clicks page', () => {
    render(<Harness />)
    const prev = screen.getByRole('button', { name: 'Previous page' }) as HTMLButtonElement
    const next = screen.getByRole('button', { name: 'Next page' }) as HTMLButtonElement
    expect(prev.type).toBe('button')
    expect(prev.disabled).toBe(true)
    fireEvent.click(next)
    expect(screen.getByTestId('summary').textContent).toBe('11–12 of 12')
    expect(next.disabled).toBe(true)
    expect(prev.disabled).toBe(false)
  })

  it('page size props: string value, options, onValueChange sets the size and page 0', () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    const select = screen.getByRole('combobox', { name: 'Rows per page' }) as HTMLSelectElement
    expect(select.value).toBe('10')
    expect(screen.getByTestId('options').textContent).toBe('10,25,50')
    fireEvent.change(select, { target: { value: '25' } })
    expect(screen.getByTestId('summary').textContent).toBe('1–12 of 12')
  })

  it('pageSizes [] starts at 10 and gives no options', () => {
    render(<Harness pageSizes={[]} />)
    expect(screen.getByTestId('summary').textContent).toBe('1–10 of 12')
    expect(screen.getByTestId('options').textContent).toBe('')
  })

  it('row props: click and Enter call onRowClick; clicks on inner buttons and portals do not; empty without onRowClick; no key', () => {
    const onRowClick = vi.fn()
    const { result } = setup({ onRowClick })
    expect(result.current.getRowProps(rows[0])).not.toHaveProperty('key')
    render(<Harness onRowClick={onRowClick} />)
    const row = screen.getByTestId('row-R-100')
    expect(row.getAttribute('tabindex')).toBe('0')
    fireEvent.click(within(row).getByText('Acme'))
    expect(onRowClick).toHaveBeenLastCalledWith(rows[0])
    fireEvent.keyDown(row, { key: 'Enter' })
    expect(onRowClick).toHaveBeenCalledTimes(2)
    fireEvent.click(within(row).getByRole('button', { name: 'Inner R-100' }))
    fireEvent.click(screen.getByText('Portal R-100'))
    expect(onRowClick).toHaveBeenCalledTimes(2)
    cleanup()
    const { result: plain } = setup()
    expect(plain.current.getRowProps(rows[0])).toEqual({})
  })

  it('overrides: caller attributes win, caller handlers run and the hook still acts', () => {
    const onNext = vi.fn()
    render(<Harness overrides onNext={onNext} />)
    const next = screen.getByRole('button', { name: 'Onward' })
    expect(next.className).toBe('x')
    fireEvent.click(next)
    expect(onNext).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('summary').textContent).toBe('11–12 of 12')
  })
})

describe('useRecordsTable review fixes', () => {
  afterEach(cleanup)

  it('an outside search change cancels a pending delayed search', () => {
    const onStateChange = vi.fn()
    const given = defaultRecordsState(columns, { search: 'old' })
    const { result, rerender } = setup({ state: given, onStateChange })
    act(() => result.current.setSearch('ab'))
    rerender({ state: { ...given, search: '' }, onStateChange })
    expect(result.current.searchText).toBe('')
    act(() => vi.advanceTimersByTime(300))
    expect(onStateChange).not.toHaveBeenCalledWith(expect.objectContaining({ search: 'ab' }))
  })

  it('list demo puts aria-sort only on header cells', async () => {
    const { default: List } = await import('@/registry/free/examples/use-records-table-list-demo')
    const { container } = render(<List />)
    for (const el of container.querySelectorAll('[aria-sort]')) {
      expect(['TH'].includes(el.tagName) || el.getAttribute('role') === 'columnheader').toBe(true)
    }
  })
})
