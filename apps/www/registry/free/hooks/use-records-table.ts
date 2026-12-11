'use client'

import * as React from 'react'

import { normalizeColumns, type ColumnOption, type ColumnState } from '@/components/column-picker'
import type { DateRange } from '@/components/date-range-picker'
import type { FacetFilter, FacetOption, FacetValue } from '@/components/faceted-filter-bar'
import {
  defaultRecordsState,
  queryRecords,
  type RecordColumn,
  type RecordsTableState,
} from '@/lib/query-records'

export {
  defaultRecordsState,
  parseDate,
  queryRecords,
  type CellType,
  type QueryResult,
  type RecordColumn,
  type RecordsTableState,
  type RecordValue,
} from '@/lib/query-records'

/** Texts the hook puts in labels and the summary. */
export interface RecordsHookLabels {
  search: string
  rows: (from: number, to: number, total: number) => string
  page: (page: number, pages: number) => string
  pageSize: string
  previous: string
  next: string
  sortAscending: (header: string) => string
  sortDescending: (header: string) => string
  clearSort: (header: string) => string
}

export const defaultRecordsHookLabels: RecordsHookLabels = {
  search: 'Search…',
  rows: (from, to, total) => `${from}–${to} of ${total}`,
  page: (page, pages) => `Page ${page} of ${pages}`,
  pageSize: 'Rows per page',
  previous: 'Previous page',
  next: 'Next page',
  sortAscending: (header) => `Sort by ${header}, ascending`,
  sortDescending: (header) => `Sort by ${header}, descending`,
  clearSort: (header) => `Clear sort by ${header}`,
}

export interface UseRecordsTableOptions<T> {
  rows: T[]
  columns: RecordColumn<T>[]
  /** Needed by `getRowProps`. */
  getRowId?: (row: T) => string

  /** Initial state when uncontrolled. */
  defaultState?: Partial<RecordsTableState>
  /** Controlled state. `undefined` means uncontrolled. */
  state?: RecordsTableState
  onStateChange?: (state: RecordsTableState) => void

  /** Server mode: `rows` is the current page as given; nothing is filtered, sorted or paged here. */
  manual?: boolean
  /** Manual mode: rows matching the state. */
  total?: number
  /** Manual mode: filter options with counts from the server. */
  facets?: Record<string, FacetOption[]>

  /** The column the date range applies to. */
  dateColumn?: string
  locale?: string
  /** Page size choices; the first is the starting size. Default [10, 25, 50]. */
  pageSizes?: number[]
  /** Milliseconds before typed search reaches the state. Default 200; 0 = at once. */
  searchDelay?: number
  /** Makes `getRowProps` return click and Enter handlers. */
  onRowClick?: (row: T) => void
  labels?: Partial<RecordsHookLabels>
}

export interface RecordsTableApi<T> {
  state: RecordsTableState
  /** The rows of the page to show. */
  rows: T[]
  /** Rows matching the search, filters and date range. */
  total: number
  /** 0-based, clamped to the last page. */
  page: number
  pageCount: number
  /** 1-based position of the first and last row shown; 0 when nothing matches. */
  from: number
  to: number
  /** `labels.rows(from, to, total)`, e.g. "1–10 of 42". */
  summary: string
  canPreviousPage: boolean
  canNextPage: boolean
  /** A search, filter or date range is set. */
  hasQuery: boolean
  /** What the search box shows, before the delay passes. */
  searchText: string
  /** Visible columns, in order. */
  columns: RecordColumn<T>[]
  /** For ColumnPicker. */
  columnState: ColumnState[]
  columnOptions: ColumnOption[]
  /** For FacetedFilterBar. */
  filters: FacetFilter[]
  facets: Record<string, FacetOption[]>
  labels: RecordsHookLabels
  pageSizes: number[]
  getSort: (columnId: string) => 'asc' | 'desc' | undefined

  setSearch: (text: string) => void
  setFilters: (value: FacetValue) => void
  setDateRange: (range: DateRange | undefined) => void
  setSort: (sort: RecordsTableState['sort']) => void
  /** Ascending, then descending, then off. */
  toggleSort: (columnId: string) => void
  setPage: (page: number) => void
  nextPage: () => void
  previousPage: () => void
  setPageSize: (size: number) => void
  setColumns: (columns: ColumnState[]) => void
  /** Clears the search, filters and date range. */
  reset: () => void
  /** Merges a patch into the latest state. */
  setState: (patch: Partial<RecordsTableState>) => void

  // Prop getters: spread them on your own elements. Overrides win over the defaults; your
  // handlers run first and the hook's still run.
  /** `type: 'search'`, the label, the value and `onChange`. */
  getSearchInputProps: (overrides?: InputProps) => InputProps
  /** A button that steps the column's sort; its label names the next step. */
  getSortButtonProps: (columnId: string, overrides?: ButtonProps) => ButtonProps
  /** `aria-sort` for the column's header cell (none for columns that can't sort). */
  getHeaderProps: (columnId: string, overrides?: ElementProps) => ElementProps
  getPreviousPageProps: (overrides?: ButtonProps) => ButtonProps
  getNextPageProps: (overrides?: ButtonProps) => ButtonProps
  /** Shaped for shadcn Select: a string `value` and `onValueChange`. */
  getPageSizeProps: (overrides?: Partial<PageSizeProps>) => PageSizeProps
  /** With `onRowClick`: focusable, opens on click and Enter. Set `key` yourself. */
  getRowProps: (row: T, overrides?: ElementProps) => ElementProps
}

type InputProps = React.InputHTMLAttributes<HTMLInputElement>
type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement>
type ElementProps = React.HTMLAttributes<HTMLElement>
export interface PageSizeProps {
  value: string
  onValueChange: (value: string) => void
  options: number[]
  'aria-label': string
}

function chain<E>(theirs: ((event: E) => void) | undefined, ours: (event: E) => void) {
  return (event: E) => {
    theirs?.(event)
    ours(event)
  }
}

const controls =
  'button, a, input, textarea, select, label, [role="button"], [role="menuitem"], [role="checkbox"], [role="switch"]'

/**
 * True when a click is not the row's own: it started on a control inside the row, which handles
 * it itself, or outside the row's DOM (a menu or dialog a cell opened in a portal; React events
 * still bubble through the portal to the row).
 */
function fromControl(target: EventTarget, row: Element): boolean {
  if (!(target instanceof Node) || !row.contains(target)) return true
  const control = target instanceof Element ? target.closest(controls) : null
  return control !== null && row.contains(control)
}

/** Search, filters with counts, a date range, sorting, paging and column state, without markup. */
export function useRecordsTable<T>(options: UseRecordsTableOptions<T>): RecordsTableApi<T> {
  const {
    rows,
    columns,
    defaultState,
    onStateChange,
    manual = false,
    total: totalOption,
    facets: facetsOption,
    dateColumn,
    locale,
    pageSizes = [10, 25, 50],
    searchDelay = 200,
  } = options
  const labels = { ...defaultRecordsHookLabels, ...options.labels }

  const controlled = options.state !== undefined
  const [uncontrolled, setUncontrolled] = React.useState(() =>
    defaultRecordsState(columns, { pageSize: pageSizes[0] ?? 10, ...defaultState }),
  )
  const state = (controlled ? options.state : undefined) ?? uncontrolled

  // The latest state, for the search timer, which fires after this render's state is stale.
  const latest = React.useRef(state)
  React.useEffect(() => {
    latest.current = state
  })

  function commit(next: RecordsTableState) {
    latest.current = next
    if (!controlled) setUncontrolled(next)
    onStateChange?.(next)
  }

  function update(patch: Partial<RecordsTableState>, resetPage = false) {
    commit({ ...latest.current, ...patch, ...(resetPage ? { page: 0 } : {}) })
  }

  // The search box updates at once; the state follows `searchDelay` ms after typing stops.
  const [searchText, setSearchText] = React.useState(state.search)
  // A search set from outside (the URL, a parent's Reset) replaces what the box shows.
  const [searchSeen, setSearchSeen] = React.useState(state.search)
  if (state.search !== searchSeen) {
    setSearchSeen(state.search)
    setSearchText(state.search)
  }
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  React.useEffect(() => () => clearTimeout(timer.current), [])

  function setSearch(text: string) {
    setSearchText(text)
    clearTimeout(timer.current)
    if (searchDelay <= 0) update({ search: text }, true)
    else {
      // A search changed from outside while this one waits (the URL, a parent's Reset) wins.
      const base = latest.current.search
      timer.current = setTimeout(() => {
        if (latest.current.search === base) update({ search: text }, true)
      }, searchDelay)
    }
  }

  function reset() {
    clearTimeout(timer.current)
    setSearchText('')
    update({ search: '', filters: {}, dateRange: undefined }, true)
  }

  const hasQuery =
    state.search !== '' ||
    Object.values(state.filters).some((values) => values.length > 0) ||
    !!state.dateRange?.from

  // Columns: order and visibility from the state, tolerant of added or removed columns.
  const columnOptions = columns.map((c) => ({ id: c.id, label: c.header, required: c.required }))
  const columnState = normalizeColumns(columnOptions, state.columns)
  const byId = new Map(columns.map((c) => [c.id, c]))
  const visible = columnState.filter((c) => c.visible).map((c) => byId.get(c.id)!)

  const clientResult = React.useMemo(
    () => (manual ? undefined : queryRecords(rows, columns, state, { dateColumn, locale })),
    [manual, rows, columns, state, dateColumn, locale],
  )
  const manualTotal = totalOption ?? rows.length
  const result = clientResult ?? {
    rows,
    total: manualTotal,
    // A page past the end (restored from a URL, or the total shrank) shows as the last page.
    page: Math.min(
      state.page,
      Math.max(0, Math.ceil(manualTotal / Math.max(1, state.pageSize)) - 1),
    ),
    facets: facetsOption ?? {},
  }

  const filters: FacetFilter[] = columns.flatMap((column) => {
    if (!column.facet) return []
    const config = typeof column.facet === 'object' ? column.facet : {}
    const facetOptions = manual
      ? (facetsOption?.[column.id] ?? config.options)
      : result.facets[column.id]
    // In manual mode a facet without options from the server would only show one page's values.
    if (!facetOptions) return []
    return [
      {
        id: column.id,
        label: config.label ?? column.header,
        multiple: config.multiple,
        searchable: config.searchable,
        options: facetOptions,
      },
    ]
  })

  const pageCount = Math.max(1, Math.ceil(result.total / Math.max(1, state.pageSize)))
  const from = result.total === 0 ? 0 : result.page * state.pageSize + 1
  const to = result.total === 0 ? 0 : result.page * state.pageSize + result.rows.length

  function getSort(columnId: string) {
    return state.sort?.columnId === columnId ? state.sort.direction : undefined
  }

  const sortable = (columnId: string) => byId.get(columnId)?.sortable ?? true
  const header = (columnId: string) => byId.get(columnId)?.header ?? columnId

  function toggleSort(columnId: string) {
    const current = getSort(columnId)
    const sort =
      current === undefined
        ? { columnId, direction: 'asc' as const }
        : current === 'asc'
          ? { columnId, direction: 'desc' as const }
          : undefined
    update({ sort }, true)
  }

  const nextPage = () => update({ page: result.page + 1 })
  const previousPage = () => update({ page: Math.max(0, result.page - 1) })
  const setPageSize = (pageSize: number) => update({ pageSize }, true)
  const canPreviousPage = result.page > 0
  const canNextPage = result.page < pageCount - 1
  const onRowClick = options.onRowClick

  return {
    state,
    rows: result.rows,
    total: result.total,
    page: result.page,
    pageCount,
    from,
    to,
    summary: labels.rows(from, to, result.total),
    canPreviousPage,
    canNextPage,
    hasQuery,
    searchText,
    columns: visible,
    columnState,
    columnOptions,
    filters,
    facets: result.facets,
    labels,
    pageSizes,
    getSort,
    setSearch,
    setFilters: (value) => update({ filters: value }, true),
    setDateRange: (dateRange) => update({ dateRange }, true),
    setSort: (sort) => update({ sort }, true),
    toggleSort,
    setPage: (page) => update({ page }),
    nextPage,
    previousPage,
    setPageSize,
    setColumns: (next) => update({ columns: next }),
    reset,
    setState: (patch) => update(patch),

    getSearchInputProps: (o) => ({
      type: 'search',
      'aria-label': labels.search,
      value: searchText,
      ...o,
      onChange: chain(o?.onChange, (event) => setSearch(event.target.value)),
    }),
    getSortButtonProps: (columnId, o) => {
      if (!sortable(columnId)) return { type: 'button', ...o }
      const direction = getSort(columnId)
      const name = header(columnId)
      return {
        type: 'button',
        'aria-label':
          direction === undefined
            ? labels.sortAscending(name)
            : direction === 'asc'
              ? labels.sortDescending(name)
              : labels.clearSort(name),
        ...o,
        onClick: chain(o?.onClick, () => toggleSort(columnId)),
      }
    },
    getHeaderProps: (columnId, o) => {
      if (!sortable(columnId)) return { ...o }
      const direction = getSort(columnId)
      return {
        'aria-sort':
          direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : 'none',
        ...o,
      }
    },
    getPreviousPageProps: (o) => ({
      type: 'button',
      'aria-label': labels.previous,
      disabled: !canPreviousPage,
      ...o,
      onClick: chain(o?.onClick, previousPage),
    }),
    getNextPageProps: (o) => ({
      type: 'button',
      'aria-label': labels.next,
      disabled: !canNextPage,
      ...o,
      onClick: chain(o?.onClick, nextPage),
    }),
    getPageSizeProps: (o) => ({
      value: String(state.pageSize),
      options: pageSizes,
      'aria-label': labels.pageSize,
      ...o,
      onValueChange: chain(o?.onValueChange, (value: string) => setPageSize(Number(value))),
    }),
    getRowProps: (row, o) => {
      if (!onRowClick) return { ...o }
      return {
        tabIndex: 0,
        ...o,
        onClick: chain(o?.onClick, (event: React.MouseEvent<HTMLElement>) => {
          if (fromControl(event.target, event.currentTarget)) return
          onRowClick(row)
        }),
        onKeyDown: chain(o?.onKeyDown, (event: React.KeyboardEvent<HTMLElement>) => {
          if (event.key !== 'Enter' || event.target !== event.currentTarget) return
          event.preventDefault()
          onRowClick(row)
        }),
      }
    },
  }
}
