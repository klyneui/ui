import type * as React from 'react'

import type { ColumnState } from '@/components/column-picker'
import type { DateRange } from '@/components/date-range-picker'
import {
  facetCounts,
  facetOptions,
  filterRows,
  type FacetGetter,
  type FacetOption,
  type FacetValue,
} from '@/components/faceted-filter-bar'

export type CellType = 'text' | 'number' | 'id' | 'status' | 'date' | 'long-text'

export type RecordValue = string | number | Date | string[] | null | undefined

export interface RecordColumn<T> {
  id: string
  header: string
  /** The value used for search, sort, filters and the built-in cells. */
  value: (row: T) => RecordValue
  /** Default 'text'. */
  type?: CellType
  /** A custom cell; replaces the built-in one. */
  cell?: (row: T) => React.ReactNode
  /** Default true. */
  sortable?: boolean
  /** Default true for text, id and long-text. */
  searchable?: boolean
  /** Makes the column a filter in the toolbar. */
  facet?:
    boolean | { label?: string; multiple?: boolean; searchable?: boolean; options?: FacetOption[] }
  /** Text and long-text only: the cell becomes editable (needs `onCellEdit`). */
  editable?: boolean
  /** For type 'number', e.g. `{ style: 'currency', currency: 'USD' }`. */
  number?: Intl.NumberFormatOptions
  /** Hidden at first; can be shown with the column picker. */
  hidden?: boolean
  /** Can't be hidden. */
  required?: boolean
  /** Default 'end' for number, else 'start'. */
  align?: 'start' | 'end'
  /** Classes for the column's cells. */
  className?: string
  /** For type 'status': colour and label per value. */
  status?: Record<string, { color?: string; label?: string }>
  /** For type 'date': RelativeTime options. */
  date?: { cutoffDays?: number | null; locale?: string }
}

export interface RecordsTableState {
  search: string
  filters: FacetValue
  dateRange?: DateRange
  sort?: { columnId: string; direction: 'asc' | 'desc' }
  /** 0-based. */
  page: number
  pageSize: number
  /** Column order and visibility. */
  columns: ColumnState[]
}

export interface QueryResult<T> {
  /** The rows of the page shown. */
  rows: T[]
  /** Rows matching the search, filters and date range. */
  total: number
  /** Options with counts per facet column, each counted against the other filters. */
  facets: Record<string, FacetOption[]>
  /** The page shown, clamped to the last page. */
  page: number
}

/** A starting state: no search or filters, page 0, 10 rows, columns in order. */
export function defaultRecordsState<T>(
  columns: RecordColumn<T>[],
  partial: Partial<RecordsTableState> = {},
): RecordsTableState {
  return {
    search: '',
    filters: {},
    page: 0,
    pageSize: 10,
    columns: columns.map((c) => ({ id: c.id, visible: !c.hidden })),
    ...partial,
  }
}

const isSearchable = <T>(column: RecordColumn<T>) =>
  column.searchable ?? ['text', 'id', 'long-text', undefined].includes(column.type)

const pad = (n: number) => String(n).padStart(2, '0')
const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

function isEmpty(value: RecordValue) {
  return value == null || value === '' || (Array.isArray(value) && value.length === 0)
}

/** The text search looks at: arrays joined, numbers as written, dates as YYYY-MM-DD. */
function searchText(value: RecordValue): string {
  if (value == null) return ''
  if (Array.isArray(value)) return value.join(' ')
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : isoDay(value)
  return String(value)
}

/**
 * A cell value as a Date, or undefined. Date-only strings ("2026-03-05") are local days; the
 * `Date` constructor would read them as UTC midnight, the day before west of UTC.
 */
export function parseDate(value: RecordValue): Date | undefined {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? undefined : value
  if (typeof value === 'string') {
    const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
    if (day) return new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3]))
  }
  if (typeof value === 'number' || (typeof value === 'string' && value !== '')) {
    const d = new Date(value)
    return Number.isNaN(d.getTime()) ? undefined : d
  }
  return undefined
}

const collators = new Map<string, Intl.Collator>()
function collator(locale: string | undefined) {
  const key = locale ?? ''
  let c = collators.get(key)
  if (!c) {
    c = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' })
    collators.set(key, c)
  }
  return c
}

function compare(a: RecordValue, b: RecordValue, locale: string | undefined): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime()
  return collator(locale).compare(searchText(a), searchText(b))
}

/** Reads a column's value as facet values: strings, numbers as text, arrays as they are. */
function facetGetter<T>(column: RecordColumn<T>): FacetGetter<T> {
  return (row) => {
    const value = column.value(row)
    if (value == null || value instanceof Date) return undefined
    return Array.isArray(value) ? value : String(value)
  }
}

/**
 * Search → filters → date range → sort → page, with facet counts. Pure, so the same steps can
 * run on a server.
 */
export function queryRecords<T>(
  rows: T[],
  columns: RecordColumn<T>[],
  state: RecordsTableState,
  options: { dateColumn?: string; locale?: string } = {},
): QueryResult<T> {
  const { locale, dateColumn } = options

  // 1. Search.
  const needle = state.search.trim().toLowerCase()
  const searchColumns = columns.filter(isSearchable)
  let matched = needle
    ? rows.filter((row) =>
        searchColumns.some((c) => searchText(c.value(row)).toLowerCase().includes(needle)),
      )
    : rows

  // 3. Date range (before filters, so facet counts see it too).
  const dateCol = dateColumn ? columns.find((c) => c.id === dateColumn) : undefined
  const { from, to } = state.dateRange ?? {}
  if (dateCol && from) {
    const start = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime()
    const last = to ?? from
    const end = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1).getTime()
    matched = matched.filter((row) => {
      const d = parseDate(dateCol.value(row))
      return d !== undefined && d.getTime() >= start && d.getTime() < end
    })
  }

  // 2. Filters, with each facet counted against the other filters.
  const facetColumns = columns.filter((c) => c.facet)
  const getters = Object.fromEntries(facetColumns.map((c) => [c.id, facetGetter(c)]))
  const facets: Record<string, FacetOption[]> = {}
  for (const column of facetColumns) {
    const pool = filterRows(matched, state.filters, getters, { except: column.id })
    const given = typeof column.facet === 'object' ? column.facet.options : undefined
    if (given) {
      const counts = facetCounts(pool, getters[column.id])
      facets[column.id] = given.map((o) => ({ ...o, count: counts[o.value] ?? 0 }))
    } else {
      facets[column.id] = facetOptions(
        pool,
        getters[column.id],
        (value) => column.status?.[value]?.label ?? value,
      )
    }
  }
  matched = filterRows(matched, state.filters, getters)

  // 4. Sort: stable, empty values last in both directions.
  const sortCol = state.sort && columns.find((c) => c.id === state.sort!.columnId)
  if (sortCol && state.sort) {
    const sign = state.sort.direction === 'desc' ? -1 : 1
    matched = matched
      .map((row, index) => ({ row, index, value: sortCol.value(row) }))
      .sort((a, b) => {
        const ea = isEmpty(a.value)
        const eb = isEmpty(b.value)
        if (ea || eb) return ea === eb ? a.index - b.index : ea ? 1 : -1
        return sign * compare(a.value, b.value, locale) || a.index - b.index
      })
      .map((entry) => entry.row)
  }

  // 5. Page, clamped to the last page.
  const total = matched.length
  const pageSize = Math.max(1, state.pageSize)
  const lastPage = Math.max(0, Math.ceil(total / pageSize) - 1)
  const page = Math.min(Math.max(0, state.page), lastPage)
  return { rows: matched.slice(page * pageSize, (page + 1) * pageSize), total, facets, page }
}
