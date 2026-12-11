'use client'

import * as React from 'react'
import { cn } from 'cn'
import { CheckIcon, XIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'

export interface FacetOption {
  value: string
  label: string
  /** Shown right-aligned; omitted = no count. */
  count?: number
  icon?: React.ReactNode
  /** A muted second line. */
  description?: string
  disabled?: boolean
}

export interface FacetFilter {
  id: string
  /** "Status" */
  label: string
  options: FacetOption[]
  /** On the trigger, before the label. */
  icon?: React.ReactNode
  /** Default true; false = pick one, and the popover closes on pick. */
  multiple?: boolean
  /** Default: on when there are more than 7 options. */
  searchable?: boolean
}

/** Selected values per filter id. A filter with nothing selected is left out. */
export type FacetValue = Record<string, string[]>

export interface FacetLabels {
  reset: string
  clear: string
  search: (filter: FacetFilter) => string
  noResults: string
  selected: (count: number) => string
}

/** Reads a row's value(s) for one filter. */
export type FacetGetter<T> = (row: T) => string | string[] | null | undefined

/** A getter's result as distinct, non-empty values. */
function valuesOf<T>(row: T, get: FacetGetter<T>): string[] {
  const raw = get(row)
  const list = Array.isArray(raw) ? raw : raw == null ? [] : [raw]
  return [...new Set(list.filter((v) => v !== ''))]
}

/** Counts each value; arrays count once per value; null, undefined and '' are skipped. */
export function facetCounts<T>(rows: T[], get: FacetGetter<T>): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const row of rows) {
    for (const value of valuesOf(row, get)) counts[value] = (counts[value] ?? 0) + 1
  }
  return counts
}

/** Options from the values in `rows`, with counts, sorted by count (desc) then label. */
export function facetOptions<T>(
  rows: T[],
  get: FacetGetter<T>,
  label: (value: string) => string = (value) => value,
): FacetOption[] {
  return Object.entries(facetCounts(rows, get))
    .map(([value, count]) => ({ value, label: label(value), count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
}

/**
 * Rows that match every active filter: any of its values, or for arrays any overlap. Filters
 * without a getter are ignored, and `except` leaves one filter out (for its own counts).
 */
export function filterRows<T>(
  rows: T[],
  value: FacetValue,
  getters: Record<string, FacetGetter<T>>,
  options: { except?: string } = {},
): T[] {
  const active = Object.entries(value).filter(
    ([id, selected]) => id !== options.except && selected.length > 0 && getters[id],
  )
  if (active.length === 0) return rows
  return rows.filter((row) =>
    active.every(([id, selected]) => valuesOf(row, getters[id]).some((v) => selected.includes(v))),
  )
}

export const defaultFacetLabels: FacetLabels = {
  reset: 'Reset',
  clear: 'Clear filter',
  search: (filter) => `Search ${filter.label.toLowerCase()}`,
  noResults: 'No results',
  selected: (count) => `${count} selected`,
}

/** Display options shared by the bar and a single filter. */
export interface FacetDisplayProps {
  /** Trigger and list density. Default `'sm'`. */
  size?: 'sm' | 'default'
  /** Trigger look. Default `'dashed'` (an outline button with a dashed border). */
  variant?: 'dashed' | 'outline' | 'ghost'
  /** Show option counts. Default true. */
  showCounts?: boolean
  /** Hide options whose count is exactly 0 (selected ones stay). Default false. */
  hideEmpty?: boolean
  /** More selected values than this show as one "3 selected" chip. Default 2. */
  maxChips?: number
  /** What the trigger shows for a selection. Default `'values'`. */
  chips?: 'values' | 'count' | 'none'
  /** Every built-in text, for translation. */
  labels?: Partial<FacetLabels>
  /** Popover alignment. Default `'start'`. */
  align?: 'start' | 'center' | 'end'
}

export interface FacetedFilterProps extends FacetDisplayProps {
  filter: FacetFilter
  /** Selected values (controlled). */
  value?: string[]
  /** Initial selected values when uncontrolled. */
  defaultValue?: string[]
  onValueChange?: (values: string[]) => void
  className?: string
}

/** One filter button with its searchable list of values. */
export function FacetedFilter(props: FacetedFilterProps) {
  const {
    filter,
    defaultValue = [],
    onValueChange,
    size = 'sm',
    variant = 'dashed',
    showCounts = true,
    hideEmpty = false,
    maxChips = 2,
    chips = 'values',
    labels: labelsProp,
    align = 'start',
    className,
  } = props
  const labels = { ...defaultFacetLabels, ...labelsProp }
  const controlled = 'value' in props
  const [uncontrolled, setUncontrolled] = React.useState(defaultValue)
  const selected = (controlled ? props.value : uncontrolled) ?? []
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState('')

  function onOpenChange(next: boolean) {
    if (next) setSearch('')
    setOpen(next)
  }

  const multiple = filter.multiple ?? true
  const searchable = filter.searchable ?? filter.options.length > 7
  const isSelected = (value: string) => selected.includes(value)

  function change(next: string[]) {
    if (!controlled) setUncontrolled(next)
    onValueChange?.(next)
  }

  function pick(value: string) {
    if (multiple) {
      change(isSelected(value) ? selected.filter((v) => v !== value) : [...selected, value])
    } else {
      change(isSelected(value) ? [] : [value])
      setOpen(false)
    }
  }

  // Values not in `options` (from a URL, say) still show, by their raw value.
  const labelOf = (value: string) => filter.options.find((o) => o.value === value)?.label ?? value
  const summarised = selected.length > maxChips || chips === 'count'
  const chosen = summarised ? [labels.selected(selected.length)] : selected.map(labelOf)
  // A selected value can drop out of `options` (a URL, or counts that follow other filters); it
  // stays in the list so it can be unticked.
  const missing = selected
    .filter((value) => !filter.options.some((o) => o.value === value))
    .map((value): FacetOption => ({ value, label: value }))
  const visibleOptions = [...filter.options, ...missing].filter(
    (option) => !(hideEmpty && option.count === 0 && !isSelected(option.value)),
  )

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={variant === 'ghost' ? 'ghost' : 'outline'}
          size={size === 'sm' ? 'sm' : 'default'}
          aria-label={[filter.label, ...(selected.length > 0 ? chosen : [])].join(', ')}
          className={cn(variant === 'dashed' && 'border-dashed', className)}
        >
          {filter.icon}
          {filter.label}
          {selected.length > 0 && chips !== 'none' && (
            <>
              <Separator
                orientation="vertical"
                className="mx-0.5 data-[orientation=vertical]:h-4"
              />
              {chosen.map((text, index) => (
                <Badge
                  key={`${index}-${text}`}
                  variant="secondary"
                  className="rounded-sm px-1 font-normal"
                >
                  {text}
                </Badge>
              ))}
            </>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align={align} className="w-60 p-0">
        <Command
          filter={(_, search, keywords) =>
            keywords?.some((k) => k.toLowerCase().includes(search.toLowerCase())) ? 1 : 0
          }
        >
          {searchable && (
            <CommandInput
              placeholder={labels.search(filter)}
              value={search}
              onValueChange={setSearch}
            />
          )}
          <CommandList>
            <CommandEmpty>{labels.noResults}</CommandEmpty>
            <CommandGroup>
              {visibleOptions.map((option) => {
                const checked = isSelected(option.value)
                return (
                  <CommandItem
                    key={option.value}
                    value={option.value}
                    keywords={[option.label]}
                    disabled={option.disabled}
                    data-checked={checked}
                    // cmdk uses aria-selected for the keyboard highlight; this is the tick.
                    aria-checked={checked}
                    onSelect={() => pick(option.value)}
                    className={cn(size === 'sm' ? 'py-1.5' : 'py-2')}
                  >
                    {multiple ? (
                      <span
                        aria-hidden="true"
                        className={cn(
                          'flex size-4 shrink-0 items-center justify-center rounded-[4px] border',
                          checked
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-input',
                        )}
                      >
                        {checked && <CheckIcon className="size-3.5 text-current" />}
                      </span>
                    ) : (
                      <CheckIcon
                        aria-hidden="true"
                        className={cn('size-4', checked ? 'opacity-100' : 'opacity-0')}
                      />
                    )}
                    {option.icon}
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate">{option.label}</span>
                      {option.description && (
                        <span className="text-muted-foreground truncate text-xs">
                          {option.description}
                        </span>
                      )}
                    </span>
                    {showCounts && option.count !== undefined && (
                      <span className="text-muted-foreground ms-auto font-mono text-xs tabular-nums">
                        {option.count}
                      </span>
                    )}
                  </CommandItem>
                )
              })}
            </CommandGroup>
            {/* Hidden while searching, so Enter on a search can't clear the whole filter. */}
            {selected.length > 0 && search === '' && (
              <>
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem
                    value="__clear"
                    keywords={[labels.clear]}
                    onSelect={() => change([])}
                    className="justify-center text-center"
                  >
                    {labels.clear}
                  </CommandItem>
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

export interface FacetedFilterBarProps extends FacetDisplayProps {
  filters: FacetFilter[]
  /** Selected values per filter id (controlled). */
  value?: FacetValue
  /** Initial value when uncontrolled. */
  defaultValue?: FacetValue
  /** Gets a new object without empty entries; ids not in `filters` are kept. */
  onValueChange?: (value: FacetValue) => void
  /** Show a Reset button while a filter is active. Default true. */
  resettable?: boolean
  /** Before the filters, e.g. a search input. */
  start?: React.ReactNode
  /** After Reset, e.g. a date range picker or a view menu. */
  end?: React.ReactNode
  className?: string
}

/** A row of filter buttons with chips for the selection and a Reset button. */
export function FacetedFilterBar(props: FacetedFilterBarProps) {
  const {
    filters,
    value: valueProp,
    defaultValue = {},
    onValueChange,
    resettable = true,
    start,
    end,
    className,
    ...display
  } = props
  const controlled = 'value' in props
  const [uncontrolled, setUncontrolled] = React.useState(defaultValue)
  const value = (controlled ? valueProp : uncontrolled) ?? {}
  const labels = { ...defaultFacetLabels, ...display.labels }

  function change(next: FacetValue) {
    if (!controlled) setUncontrolled(next)
    onValueChange?.(next)
  }

  function setFilter(id: string, values: string[]) {
    const next = { ...value }
    if (values.length > 0) next[id] = values
    else delete next[id]
    change(next)
  }

  function resetAll() {
    // Only the bar's own filters are cleared; ids it doesn't draw stay.
    const next = { ...value }
    for (const filter of filters) delete next[filter.id]
    change(next)
  }

  const active = filters.some((filter) => (value[filter.id]?.length ?? 0) > 0)

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {start}
      {filters.map((filter) => (
        <FacetedFilter
          key={filter.id}
          {...display}
          filter={filter}
          value={value[filter.id] ?? []}
          onValueChange={(values) => setFilter(filter.id, values)}
        />
      ))}
      {resettable && active && (
        <Button
          type="button"
          variant="ghost"
          size={display.size === 'default' ? 'default' : 'sm'}
          onClick={resetAll}
        >
          {labels.reset}
          <XIcon aria-hidden="true" />
        </Button>
      )}
      {end}
    </div>
  )
}
