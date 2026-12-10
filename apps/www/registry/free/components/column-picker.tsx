'use client'

import * as React from 'react'
import { cn } from 'cn'
import { ChevronDown, ChevronUp, Columns3, GripVertical } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

export interface ColumnOption {
  id: string
  label: string
  /** Shown as a muted second line under the label. */
  description?: string
  /** Always shown: the checkbox stays checked and disabled, but the column can still move. */
  required?: boolean
}

export interface ColumnState {
  id: string
  visible: boolean
}

export interface ColumnPickerProps {
  /** Every column, in its default order. */
  columns: ColumnOption[]
  /** Controlled: every column in display order, with its visibility. */
  value: ColumnState[]
  onChange: (next: ColumnState[]) => void
  /** Enables a Reset button that restores this state. */
  defaultValue?: ColumnState[]
  /** Default true. */
  reorderable?: boolean
  /** Default: on when there are more than 8 columns. */
  searchable?: boolean
  /** The fewest columns that must stay visible. Default 1. */
  minVisible?: number
  /** Accessible name of the list. Default "Columns". */
  label?: string
  className?: string
}

/**
 * Returns a complete, clean state: the first of any duplicate id wins, unknown ids are dropped,
 * columns missing from `value` are appended (visible) and required columns are always visible.
 */
export function normalizeColumns(columns: ColumnOption[], value: ColumnState[]): ColumnState[] {
  columns = uniqueColumns(columns)
  const byId = new Map(columns.map((c) => [c.id, c]))
  const seen = new Set<string>()
  const result: ColumnState[] = []
  for (const item of value) {
    const column = byId.get(item.id)
    if (!column || seen.has(item.id)) continue
    seen.add(item.id)
    result.push({ id: item.id, visible: column.required ? true : item.visible })
  }
  for (const column of columns) {
    if (!seen.has(column.id)) result.push({ id: column.id, visible: true })
  }
  return result
}

/** The first column wins when `columns` repeats an id. */
function uniqueColumns(columns: ColumnOption[]): ColumnOption[] {
  const seen = new Set<string>()
  return columns.filter((c) => !seen.has(c.id) && Boolean(seen.add(c.id)))
}

/** Moves the item at `from` to `to`. Returns `state` unchanged when either index is out of range. */
export function moveColumn(state: ColumnState[], from: number, to: number): ColumnState[] {
  if (from === to || from < 0 || to < 0 || from >= state.length || to >= state.length) return state
  const next = [...state]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item!)
  return next
}

type FocusTarget = 'checkbox' | 'up' | 'down'

function pluralColumns(n: number) {
  return `${n} ${n === 1 ? 'column' : 'columns'}`
}

export interface ColumnPickerPopoverProps extends ColumnPickerProps {
  /** Trigger text. Default "Columns". */
  triggerLabel?: string
  /** Default "end". */
  align?: 'start' | 'center' | 'end'
}

/** The same list behind a "Columns 4/12" button, for table toolbars. */
export function ColumnPickerPopover({
  triggerLabel = 'Columns',
  align = 'end',
  className,
  ...props
}: ColumnPickerPopoverProps) {
  const state = normalizeColumns(props.columns, props.value)
  const visible = state.filter((c) => c.visible).length
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" className={className}>
          <Columns3 />
          {triggerLabel}
          <span className="text-muted-foreground tabular-nums">
            {visible}/{state.length}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align={align} className="w-72 p-2">
        <ColumnPicker {...props} listClassName="max-h-80 overflow-y-auto" />
      </PopoverContent>
    </Popover>
  )
}

export function ColumnPicker({
  columns: columnsProp,
  value,
  onChange,
  defaultValue,
  reorderable = true,
  searchable,
  minVisible = 1,
  label = 'Columns',
  className,
  listClassName,
}: ColumnPickerProps & { listClassName?: string }) {
  const [query, setQuery] = React.useState('')
  const [message, setMessage] = React.useState<string>()
  const [announcement, setAnnouncement] = React.useState('')
  const [dragId, setDragId] = React.useState<string>()
  const [dragOver, setDragOver] = React.useState<number>()
  const baseId = React.useId()
  const listRef = React.useRef<HTMLUListElement>(null)
  const pendingFocus = React.useRef<{ id: string; target: FocusTarget }>(undefined)

  // Moving a row can blur the focused control (browsers blur when an ancestor is re-inserted,
  // and a move button that becomes disabled loses focus), so put focus back after each move.
  React.useLayoutEffect(() => {
    const pending = pendingFocus.current
    if (!pending) return
    pendingFocus.current = undefined
    const row = listRef.current?.querySelector(`li[data-column-id="${CSS.escape(pending.id)}"]`)
    const order: FocusTarget[] =
      pending.target === 'up'
        ? ['up', 'down', 'checkbox']
        : pending.target === 'down'
          ? ['down', 'up', 'checkbox']
          : ['checkbox', 'up', 'down']
    for (const target of order) {
      const el = row?.querySelector<HTMLElement>(`[data-focus-target="${target}"]`)
      if (el && !(el as HTMLButtonElement).disabled) {
        el.focus()
        return
      }
    }
  })

  const columns = uniqueColumns(columnsProp)
  const state = normalizeColumns(columns, value)
  const byId = new Map(columns.map((c) => [c.id, c]))
  // A NaN or fractional minimum would switch the guard off, so coerce it to a whole number.
  const wholeMin = Number.isFinite(minVisible) ? Math.floor(minVisible) : 1
  const min = Math.min(Math.max(wholeMin, 0), columns.length)
  const dragFrom = dragId === undefined ? undefined : state.findIndex((c) => c.id === dragId)
  const visibleCount = state.filter((c) => c.visible).length
  const showSearch = searchable ?? columns.length > 8
  const needle = query.trim().toLowerCase()
  const matches = (id: string) => !needle || byId.get(id)!.label.toLowerCase().includes(needle)
  const shown = state.filter((c) => matches(c.id))
  const canReorder = reorderable && !needle

  function commit(next: ColumnState[]) {
    setMessage(undefined)
    onChange(next)
  }

  function warnMinimum() {
    setMessage(`Keep at least ${pluralColumns(min)}`)
    setAnnouncement('')
  }

  function toggle(id: string, visible: boolean) {
    if (!visible && visibleCount - 1 < min) {
      warnMinimum()
      return
    }
    commit(state.map((c) => (c.id === id ? { ...c, visible } : c)))
  }

  function move(from: number, to: number, focus?: FocusTarget) {
    const next = moveColumn(state, from, to)
    if (next === state) return
    if (focus) pendingFocus.current = { id: state[from]!.id, target: focus }
    commit(next)
    setAnnouncement(
      `${byId.get(state[from]!.id)!.label} moved to position ${to + 1} of ${state.length}`,
    )
  }

  function endDrag() {
    setDragId(undefined)
    setDragOver(undefined)
  }

  function setAll(visible: boolean) {
    const next = state.map((c) =>
      matches(c.id) && !byId.get(c.id)!.required ? { ...c, visible } : c,
    )
    // Below the minimum: keep columns that were already visible (only the ones this action hid),
    // in display order, rather than turning on a column the user never touched.
    let count = next.filter((c) => c.visible).length
    const refilled = count < min
    for (let i = 0; i < next.length && count < min; i++) {
      if (!next[i]!.visible && state[i]!.visible) {
        next[i] = { ...next[i]!, visible: true }
        count++
      }
    }
    if (next.every((c, i) => c.visible === state[i]!.visible)) {
      if (refilled) warnMinimum()
      return
    }
    commit(next)
    if (refilled) warnMinimum()
  }

  return (
    <div className={cn('flex flex-col gap-2 text-sm', className)}>
      {showSearch && (
        <Input
          type="search"
          aria-label="Search columns"
          placeholder="Search columns"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-8"
        />
      )}
      <div className="flex flex-wrap items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={shown.length === 0}
          onClick={() => setAll(true)}
        >
          Select all
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={shown.length === 0}
          onClick={() => setAll(false)}
        >
          Clear
        </Button>
        {defaultValue && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => commit(normalizeColumns(columns, defaultValue))}
          >
            Reset
          </Button>
        )}
        <span className="text-muted-foreground ml-auto text-xs tabular-nums">
          {visibleCount} of {columns.length}
        </span>
      </div>
      {message && (
        <p aria-hidden className="text-destructive text-xs">
          {message}
        </p>
      )}
      <p role="status" aria-live="polite" className="sr-only">
        {message ?? announcement}
      </p>
      <ul
        ref={listRef}
        aria-label={label}
        className={cn('flex flex-col', listClassName)}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(undefined)
        }}
      >
        {shown.map((item) => {
          const column = byId.get(item.id)!
          const index = state.indexOf(item)
          const id = `${baseId}-${columns.indexOf(column)}`
          const isTarget = dragFrom !== undefined && dragOver === index && dragFrom !== index
          return (
            <li
              key={item.id}
              data-column-id={item.id}
              className={cn(
                'flex items-center gap-2 rounded-md border-y border-transparent px-1 py-1.5',
                dragFrom === index && 'opacity-50',
                isTarget && (dragFrom! > index ? 'border-t-primary' : 'border-b-primary'),
              )}
              onKeyDown={(e) => {
                if (!canReorder || !e.altKey) return
                if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                  e.preventDefault()
                  const target = (e.target as HTMLElement).dataset.focusTarget as
                    FocusTarget | undefined
                  move(index, e.key === 'ArrowUp' ? index - 1 : index + 1, target ?? 'checkbox')
                }
              }}
              onDragOver={(e) => {
                if (dragFrom === undefined || dragFrom < 0) return
                e.preventDefault()
                e.dataTransfer.dropEffect = 'move'
                setDragOver(index)
              }}
              onDrop={(e) => {
                if (dragFrom === undefined || dragFrom < 0) return
                e.preventDefault()
                move(dragFrom, index)
                endDrag()
              }}
            >
              {canReorder && (
                <span
                  data-drag-handle
                  aria-hidden
                  draggable
                  className="text-muted-foreground cursor-grab active:cursor-grabbing"
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = 'move'
                    e.dataTransfer.setData('text/plain', item.id)
                    setDragId(item.id)
                  }}
                  onDragEnd={endDrag}
                >
                  <GripVertical className="size-4" />
                </span>
              )}
              <Checkbox
                id={id}
                data-column-id={item.id}
                data-focus-target="checkbox"
                checked={item.visible}
                disabled={column.required}
                aria-labelledby={`${id}-label`}
                aria-describedby={column.description ? `${id}-desc` : undefined}
                onCheckedChange={(next) => toggle(item.id, next === true)}
              />
              <label htmlFor={id} className="flex min-w-0 flex-1 flex-col">
                <span id={`${id}-label`} className="truncate">
                  {column.label}
                </span>
                {column.description && (
                  <span id={`${id}-desc`} className="text-muted-foreground truncate text-xs">
                    {column.description}
                  </span>
                )}
              </label>
              {canReorder && (
                <span className="flex">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Move ${column.label} up`}
                    disabled={index === 0}
                    data-focus-target="up"
                    onClick={() => move(index, index - 1, 'up')}
                  >
                    <ChevronUp />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Move ${column.label} down`}
                    disabled={index === state.length - 1}
                    data-focus-target="down"
                    onClick={() => move(index, index + 1, 'down')}
                  >
                    <ChevronDown />
                  </Button>
                </span>
              )}
            </li>
          )
        })}
      </ul>
      {shown.length === 0 && (
        <p className="text-muted-foreground px-1 py-2 text-center text-xs">No columns match</p>
      )}
    </div>
  )
}
