'use client'

import * as React from 'react'
import { cn } from 'cn'
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  XIcon,
} from 'lucide-react'

import { ColumnPickerPopover, normalizeColumns, type ColumnState } from '@/components/column-picker'
import { CopyButton } from '@/components/copy-button'
import { DateRangePicker } from '@/components/date-range-picker'
import { ExpandableText } from '@/components/expandable-text'
import {
  FacetedFilterBar,
  type FacetFilter,
  type FacetOption,
} from '@/components/faceted-filter-bar'
import { InlineEdit } from '@/components/inline-edit'
import { RelativeTime } from '@/components/relative-time'
import { StatusDot } from '@/components/status-dot'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  defaultRecordsState,
  parseDate,
  queryRecords,
  type RecordColumn,
  type RecordsTableState,
  type RecordValue,
} from '@/lib/query-records'

export type { CellType, RecordColumn, RecordsTableState, RecordValue } from '@/lib/query-records'

export interface RecordsTableLabels {
  search: string
  dateFilter: string
  columns: string
  reset: string
  empty: string
  emptyHint: string
  rows: (from: number, to: number, total: number) => string
  page: (page: number, pages: number) => string
  pageSize: string
  previous: string
  next: string
  sortAscending: (header: string) => string
  sortDescending: (header: string) => string
  clearSort: (header: string) => string
}

export const defaultRecordsTableLabels: RecordsTableLabels = {
  search: 'Search…',
  dateFilter: 'Date',
  columns: 'Columns',
  reset: 'Reset',
  empty: 'No records match',
  emptyHint: 'Try a different search or clear the filters.',
  rows: (from, to, total) => `${from}–${to} of ${total}`,
  page: (page, pages) => `Page ${page} of ${pages}`,
  pageSize: 'Rows per page',
  previous: 'Previous page',
  next: 'Next page',
  sortAscending: (header) => `Sort by ${header}, ascending`,
  sortDescending: (header) => `Sort by ${header}, descending`,
  clearSort: (header) => `Clear sort by ${header}`,
}

export interface RecordsTableProps<T> {
  rows: T[]
  columns: RecordColumn<T>[]
  getRowId: (row: T) => string

  /** Initial state when uncontrolled. */
  defaultState?: Partial<RecordsTableState>
  /** Controlled state. */
  state?: RecordsTableState
  onStateChange?: (state: RecordsTableState) => void

  /** Server mode: `rows` is the current page as given; nothing is filtered, sorted or paged here. */
  manual?: boolean
  /** Manual mode: rows matching the state, for the footer and paging. */
  total?: number
  /** Manual mode: filter options with counts from the server (the shape `queryRecords` returns). */
  facets?: Record<string, FacetOption[]>
  /** Dims the table and sets aria-busy. */
  loading?: boolean

  /** Adds a date range filter for this column. */
  dateFilter?: { columnId: string; label?: string }
  /** Show the search input. Default true. */
  searchable?: boolean
  /** Show the column picker. Default true. */
  columnPicker?: boolean
  /** Page size choices; the first is the default. `[]` hides the select. Default [10, 25, 50]. */
  pageSizes?: number[]
  /** Saves an edited text or long-text cell of an `editable` column. */
  onCellEdit?: (row: T, columnId: string, value: string) => void | Promise<void>
  /** Makes rows clickable (and Enter on a focused row). */
  onRowClick?: (row: T) => void

  /** Row height. Default 'comfortable'. */
  density?: 'compact' | 'comfortable'
  /** Alternate row backgrounds. */
  striped?: boolean
  /**
   * The table scrolls vertically past this height: pixels or any CSS length. `null` lets it grow
   * with its rows. Wide tables always scroll horizontally. Default '32rem'.
   */
  maxHeight?: number | string | null
  /** Keep the header row in view while the rows scroll. Default true. */
  stickyHeader?: boolean
  locale?: string

  toolbarStart?: React.ReactNode
  toolbarEnd?: React.ReactNode
  /** Replaces the default empty state. */
  empty?: React.ReactNode
  labels?: Partial<RecordsTableLabels>
  className?: string
}

const numberFormats = new Map<string, Intl.NumberFormat>()
function numberFormat(locale: string | undefined, options: Intl.NumberFormatOptions | undefined) {
  const key = `${locale ?? ''}|${JSON.stringify(options ?? {})}`
  let format = numberFormats.get(key)
  if (!format) {
    format = new Intl.NumberFormat(locale, options)
    numberFormats.set(key, format)
  }
  return format
}

const isEmptyValue = (value: RecordValue) =>
  value == null || value === '' || (Array.isArray(value) && value.length === 0)

const asText = (value: RecordValue) =>
  Array.isArray(value)
    ? value.join(', ')
    : value instanceof Date
      ? value.toISOString()
      : String(value)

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

/** A table of records with search, filters, a date range, column choice, sorting and paging. */
export function RecordsTable<T>(props: RecordsTableProps<T>) {
  const {
    rows,
    columns,
    getRowId,
    defaultState,
    onStateChange,
    manual = false,
    total: totalProp,
    facets: facetsProp,
    loading = false,
    dateFilter,
    searchable = true,
    columnPicker = true,
    pageSizes = [10, 25, 50],
    onCellEdit,
    onRowClick,
    density = 'comfortable',
    striped = false,
    maxHeight = '32rem',
    stickyHeader = true,
    locale,
    toolbarStart,
    toolbarEnd,
    empty,
    labels: labelsProp,
    className,
  } = props
  const labels = { ...defaultRecordsTableLabels, ...labelsProp }

  const controlled = props.state !== undefined
  const [uncontrolled, setUncontrolled] = React.useState(() =>
    defaultRecordsState(columns, { pageSize: pageSizes[0] ?? 10, ...defaultState }),
  )
  const state = (controlled ? props.state : undefined) ?? uncontrolled

  // The latest state, for the search timer, which fires after this render's state is stale.
  const latest = React.useRef(state)
  React.useEffect(() => {
    latest.current = state
  })

  function commit(next: RecordsTableState) {
    if (!controlled) setUncontrolled(next)
    onStateChange?.(next)
  }

  function update(patch: Partial<RecordsTableState>, resetPage = false) {
    commit({ ...latest.current, ...patch, ...(resetPage ? { page: 0 } : {}) })
  }

  // The search box updates at once; the state follows 200 ms after typing stops.
  const [searchText, setSearchText] = React.useState(state.search)
  // A search set from outside (the URL, a parent's Reset) replaces what the box shows.
  const [searchSeen, setSearchSeen] = React.useState(state.search)
  if (state.search !== searchSeen) {
    setSearchSeen(state.search)
    setSearchText(state.search)
  }
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  React.useEffect(() => () => clearTimeout(timer.current), [])

  function onSearch(text: string) {
    setSearchText(text)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => update({ search: text }, true), 200)
  }

  const hasQuery =
    state.search !== '' ||
    Object.values(state.filters).some((values) => values.length > 0) ||
    !!state.dateRange?.from

  function reset() {
    clearTimeout(timer.current)
    setSearchText('')
    update({ search: '', filters: {}, dateRange: undefined }, true)
  }

  // Columns: order and visibility from the state, tolerant of added or removed columns.
  const columnOptions = columns.map((c) => ({ id: c.id, label: c.header, required: c.required }))
  const columnState: ColumnState[] = normalizeColumns(columnOptions, state.columns)
  const byId = new Map(columns.map((c) => [c.id, c]))
  const visible = columnState.filter((c) => c.visible).map((c) => byId.get(c.id)!)

  const manualTotal = totalProp ?? rows.length
  const result = manual
    ? {
        rows,
        total: manualTotal,
        // A page past the end (restored from a URL, or the total shrank) shows as the last page.
        page: Math.min(
          state.page,
          Math.max(0, Math.ceil(manualTotal / Math.max(1, state.pageSize)) - 1),
        ),
        facets: facetsProp ?? {},
      }
    : queryRecords(rows, columns, state, { dateColumn: dateFilter?.columnId, locale })

  const filters: FacetFilter[] = columns.flatMap((column) => {
    if (!column.facet) return []
    const config = typeof column.facet === 'object' ? column.facet : {}
    const options = manual ? (facetsProp?.[column.id] ?? config.options) : result.facets[column.id]
    // In manual mode a facet without options from the server would only show one page's values.
    if (!options) return []
    return [
      {
        id: column.id,
        label: config.label ?? column.header,
        multiple: config.multiple,
        searchable: config.searchable,
        options,
      },
    ]
  })

  const pageCount = Math.max(1, Math.ceil(result.total / Math.max(1, state.pageSize)))
  const first = result.total === 0 ? 0 : result.page * state.pageSize + 1
  const last = result.total === 0 ? 0 : result.page * state.pageSize + result.rows.length
  const rowsText = labels.rows(first, last, result.total)

  function cycleSort(columnId: string) {
    const current = state.sort?.columnId === columnId ? state.sort.direction : undefined
    const sort =
      current === undefined
        ? { columnId, direction: 'asc' as const }
        : current === 'asc'
          ? { columnId, direction: 'desc' as const }
          : undefined
    update({ sort }, true)
  }

  function renderCell(column: RecordColumn<T>, row: T): React.ReactNode {
    if (column.cell) return column.cell(row)
    const value = column.value(row)
    const type = column.type ?? 'text'
    const editable = column.editable && onCellEdit && (type === 'text' || type === 'long-text')
    if (editable) {
      return (
        <InlineEdit
          value={isEmptyValue(value) ? '' : asText(value)}
          label={column.header}
          onSave={(next) => onCellEdit(row, column.id, next)}
        />
      )
    }
    if (isEmptyValue(value)) return <span className="text-muted-foreground">—</span>
    switch (type) {
      case 'id': {
        const text = asText(value)
        return (
          <span className="inline-flex items-center gap-1 font-mono text-xs">
            {text}
            <CopyButton value={text} />
          </span>
        )
      }
      case 'status': {
        const key = asText(value)
        const config = column.status?.[key]
        return <StatusDot status={key} label={config?.label} color={config?.color} />
      }
      case 'date': {
        const date = parseDate(value) ?? new Date(NaN)
        return (
          <RelativeTime
            date={date}
            locale={column.date?.locale ?? locale}
            cutoffDays={column.date?.cutoffDays}
          />
        )
      }
      case 'number':
        return typeof value === 'number'
          ? numberFormat(locale, column.number).format(value)
          : asText(value)
      case 'long-text':
        return <ExpandableText lines={2}>{asText(value)}</ExpandableText>
      default:
        return asText(value)
    }
  }

  const align = (column: RecordColumn<T>) =>
    (column.align ?? (column.type === 'number' ? 'end' : 'start')) === 'end' ? 'text-end' : ''

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <div className="flex flex-wrap items-center gap-2">
        {toolbarStart}
        {searchable && (
          <Input
            aria-label={labels.search}
            placeholder={labels.search}
            value={searchText}
            onChange={(event) => onSearch(event.target.value)}
            className="h-8 w-full sm:w-56"
          />
        )}
        {filters.length > 0 && (
          <FacetedFilterBar
            filters={filters}
            value={state.filters}
            onValueChange={(next) => update({ filters: next }, true)}
            resettable={false}
          />
        )}
        {dateFilter && (
          <DateRangePicker
            value={state.dateRange}
            onValueChange={(range) => update({ dateRange: range }, true)}
            placeholder={dateFilter.label ?? labels.dateFilter}
            locale={locale}
            className="h-8 border-dashed"
          />
        )}
        {hasQuery && (
          <Button type="button" variant="ghost" size="sm" onClick={reset}>
            {labels.reset}
            <XIcon aria-hidden="true" />
          </Button>
        )}
        <div className="ms-auto flex items-center gap-2">
          {toolbarEnd}
          {columnPicker && (
            <ColumnPickerPopover
              columns={columnOptions}
              value={columnState}
              onChange={(next) => update({ columns: next })}
              triggerLabel={labels.columns}
            />
          )}
        </div>
      </div>

      <ScrollArea
        className={cn(
          'rounded-md border',
          // The Table primitive scrolls itself sideways; inside the scroll area that would fight
          // the custom scrollbars and break the sticky header, so its own overflow is turned off.
          '[&_[data-slot=table-container]]:overflow-visible',
          maxHeight != null && '[&>[data-slot=scroll-area-viewport]]:max-h-(--records-max-height)',
        )}
        style={
          maxHeight != null
            ? ({
                '--records-max-height':
                  typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight,
              } as React.CSSProperties)
            : undefined
        }
      >
        <Table
          data-density={density}
          data-striped={striped || undefined}
          aria-busy={loading || undefined}
          className={cn('transition-opacity', loading && 'opacity-60')}
        >
          <caption className="sr-only">{rowsText}</caption>
          <TableHeader
            className={cn(
              stickyHeader &&
                'bg-background sticky top-0 z-10 shadow-[inset_0_-1px_0_var(--border)]',
            )}
          >
            <TableRow>
              {visible.map((column) => {
                const sortable = column.sortable ?? true
                const direction =
                  state.sort?.columnId === column.id ? state.sort.direction : undefined
                const Icon =
                  direction === 'asc'
                    ? ArrowUpIcon
                    : direction === 'desc'
                      ? ArrowDownIcon
                      : ArrowUpDownIcon
                return (
                  <TableHead
                    key={column.id}
                    aria-sort={
                      sortable
                        ? direction === 'asc'
                          ? 'ascending'
                          : direction === 'desc'
                            ? 'descending'
                            : 'none'
                        : undefined
                    }
                    className={align(column)}
                  >
                    {sortable ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={
                          direction === undefined
                            ? labels.sortAscending(column.header)
                            : direction === 'asc'
                              ? labels.sortDescending(column.header)
                              : labels.clearSort(column.header)
                        }
                        onClick={() => cycleSort(column.id)}
                        className="-mx-2 h-7 px-2"
                      >
                        {column.header}
                        <Icon
                          aria-hidden="true"
                          className={cn(direction === undefined && 'text-muted-foreground')}
                        />
                      </Button>
                    ) : (
                      column.header
                    )}
                  </TableHead>
                )
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={Math.max(1, visible.length)} className="h-32 text-center">
                  {empty ?? (
                    <div className="flex flex-col items-center gap-2">
                      <p className="font-medium">{labels.empty}</p>
                      {hasQuery && (
                        <>
                          <p className="text-muted-foreground text-xs">{labels.emptyHint}</p>
                          <Button type="button" variant="outline" size="sm" onClick={reset}>
                            {labels.reset}
                          </Button>
                        </>
                      )}
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ) : (
              result.rows.map((row) => (
                <TableRow
                  key={getRowId(row)}
                  className={cn(
                    striped && 'even:bg-muted/40',
                    onRowClick &&
                      'focus-visible:ring-ring cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset',
                  )}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={
                    onRowClick
                      ? (event) => {
                          if (fromControl(event.target, event.currentTarget)) return
                          onRowClick(row)
                        }
                      : undefined
                  }
                  onKeyDown={
                    onRowClick
                      ? (event) => {
                          if (event.key !== 'Enter' || event.target !== event.currentTarget) return
                          event.preventDefault()
                          onRowClick(row)
                        }
                      : undefined
                  }
                >
                  {visible.map((column) => (
                    <TableCell
                      key={column.id}
                      className={cn(
                        density === 'compact' ? 'py-1' : 'py-2.5',
                        align(column),
                        column.type === 'number' && 'tabular-nums',
                        column.className,
                      )}
                    >
                      {renderCell(column, row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>

      <div
        data-testid="records-footer"
        className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-sm"
      >
        <span>{rowsText}</span>
        <div className="flex flex-wrap items-center gap-2">
          {pageSizes.length > 0 && (
            <Select
              value={String(state.pageSize)}
              onValueChange={(size) => update({ pageSize: Number(size) }, true)}
            >
              <SelectTrigger size="sm" aria-label={labels.pageSize} className="w-20">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pageSizes.map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <span>{labels.page(result.page + 1, pageCount)}</span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-8"
            aria-label={labels.previous}
            disabled={result.page === 0}
            onClick={() => update({ page: result.page - 1 })}
          >
            <ChevronLeftIcon aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-8"
            aria-label={labels.next}
            disabled={result.page >= pageCount - 1}
            onClick={() => update({ page: result.page + 1 })}
          >
            <ChevronRightIcon aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  )
}
