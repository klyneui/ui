'use client'

import * as React from 'react'
import { flushSync } from 'react-dom'
import { cn } from 'cn'
import { CheckIcon, ChevronDownIcon, ChevronRightIcon, Loader2Icon, XIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export interface CascadeOption {
  value: string
  label: React.ReactNode
  children?: CascadeOption[]
  disabled?: boolean
  /** With `loadOptions`: this option has no children, so don't ask for them. */
  isLeaf?: boolean
}

export interface CascadeLevel {
  label?: string
  placeholder?: string
}

export interface CascadeChangeDetails {
  /** The chosen option at each level. */
  options: CascadeOption[]
  /** The path ends at an option with no children. */
  complete: boolean
}

export interface CascadingSelectLabels {
  placeholder: string
  level: (index: number) => string
  select: string
  search: string
  noResults: string
  loading: string
  clear: string
}

export const defaultCascadingSelectLabels: CascadingSelectLabels = {
  placeholder: 'Choose…',
  level: (i) => `Level ${i + 1}`,
  select: 'Select…',
  search: 'Search',
  noResults: 'No results',
  loading: 'Loading…',
  clear: 'Clear',
}

export interface CascadingSelectProps {
  /** The whole tree. Use this or `loadOptions`. */
  options?: CascadeOption[]
  /** Fetches the options under a path (`[]` for the first level). Results are cached. */
  loadOptions?: (path: string[]) => Promise<CascadeOption[]>
  value?: string[]
  defaultValue?: string[]
  onValueChange?: (value: string[], details: CascadeChangeDetails) => void
  /** `selects`: a row of selects. `menu`: one button opening drill-down columns. */
  layout?: 'selects' | 'menu'
  /** A label and placeholder per level. With selects, every level is shown from the start. */
  levels?: CascadeLevel[]
  /** Menu: picking an option that has children also commits it. */
  allowPartial?: boolean
  /** Menu: a search box that finds any path (needs `options`). */
  searchable?: boolean
  /** Shows a clear button once something is chosen. */
  clearable?: boolean
  placeholder?: string
  /** Menu: what the button shows for the chosen path. Defaults to the labels joined. */
  displayValue?: (labels: React.ReactNode[], options: CascadeOption[]) => React.ReactNode
  separator?: string
  /** Selects: side by side or stacked. */
  orientation?: 'horizontal' | 'vertical'
  size?: 'sm' | 'default'
  disabled?: boolean
  /** Adds a hidden input with the path joined by `/`, for forms. */
  name?: string
  labels?: Partial<CascadingSelectLabels>
  className?: string
}

const keyOf = (path: string[]) => path.join('\u0000')

/** Linked choices, like country → region → city, as a row of selects or a drill-down menu. */
export function CascadingSelect(props: CascadingSelectProps) {
  const {
    options,
    loadOptions,
    defaultValue,
    onValueChange,
    layout = 'selects',
    levels,
    allowPartial = false,
    searchable = false,
    clearable = false,
    placeholder,
    displayValue,
    separator = ' / ',
    orientation = 'horizontal',
    size = 'default',
    disabled = false,
    name,
    labels: labelsProp,
    className,
  } = props
  const labels = { ...defaultCascadingSelectLabels, ...labelsProp }
  const controlled = 'value' in props
  const [inner, setInner] = React.useState<string[]>(defaultValue ?? [])
  const value = (controlled ? props.value : inner) ?? []

  // Loaded options, keyed by path.
  const [cache, setCache] = React.useState<Record<string, CascadeOption[]>>({})
  const inflight = React.useRef(new Set<string>())

  const childrenOf = (path: string[]): CascadeOption[] | undefined => {
    if (loadOptions) return cache[keyOf(path)]
    let list = options ?? []
    for (const v of path) {
      const found = list.find((o) => o.value === v)
      if (!found) return []
      list = found.children ?? []
    }
    return list
  }

  const load = (path: string[]) => {
    if (!loadOptions) return
    const key = keyOf(path)
    if (key in cache || inflight.current.has(key)) return
    inflight.current.add(key)
    loadOptions(path).then(
      (opts) => {
        inflight.current.delete(key)
        setCache((c) => ({ ...c, [key]: opts }))
      },
      () => inflight.current.delete(key),
    )
  }

  const isLeaf = (option: CascadeOption | undefined, path: string[]) => {
    if (!option) return false
    if (option.isLeaf !== undefined) return option.isLeaf
    if (loadOptions) {
      const loaded = cache[keyOf(path)]
      return loaded !== undefined && loaded.length === 0
    }
    return !option.children?.length
  }

  const optionsFor = (path: string[]) =>
    path
      .map((v, i) => childrenOf(path.slice(0, i))?.find((o) => o.value === v))
      .filter((o): o is CascadeOption => !!o)

  const detailsFor = (path: string[]): CascadeChangeDetails => {
    const chosen = optionsFor(path)
    return {
      options: chosen,
      complete: path.length > 0 && isLeaf(chosen[path.length - 1], path),
    }
  }

  const commit = (path: string[], details = detailsFor(path)) => {
    if (!controlled) setInner(path)
    onValueChange?.(path, details)
  }

  // Load the first level and every level along the current value.
  const valueKey = keyOf(value)
  React.useEffect(() => {
    if (!loadOptions) return
    const path = valueKey ? valueKey.split('\u0000') : []
    for (let i = 0; i <= path.length; i++) load(path.slice(0, i))
  })

  const shared = {
    value,
    childrenOf,
    isLeaf,
    optionsFor,
    detailsFor,
    commit,
    load,
    levels,
    labels,
    disabled,
    size,
  }

  return (
    <>
      {layout === 'menu' ? (
        <CascadeMenu
          {...shared}
          allowPartial={allowPartial}
          searchable={searchable && !!options}
          allOptions={options}
          clearable={clearable}
          placeholder={placeholder ?? labels.placeholder}
          displayValue={displayValue}
          separator={separator}
          className={className}
        />
      ) : (
        <CascadeSelects
          {...shared}
          clearable={clearable}
          orientation={orientation}
          className={className}
        />
      )}
      {name && <input type="hidden" name={name} value={value.join('/')} />}
    </>
  )
}

interface SharedProps {
  value: string[]
  childrenOf: (path: string[]) => CascadeOption[] | undefined
  isLeaf: (option: CascadeOption | undefined, path: string[]) => boolean
  optionsFor: (path: string[]) => CascadeOption[]
  detailsFor: (path: string[]) => CascadeChangeDetails
  commit: (path: string[], details?: CascadeChangeDetails) => void
  load: (path: string[]) => void
  levels?: CascadeLevel[]
  labels: CascadingSelectLabels
  disabled: boolean
  size: 'sm' | 'default'
}

function CascadeSelects({
  value,
  childrenOf,
  isLeaf,
  optionsFor,
  commit,
  load,
  levels,
  labels,
  disabled,
  size,
  clearable,
  orientation,
  className,
}: SharedProps & {
  clearable: boolean
  orientation: 'horizontal' | 'vertical'
  className?: string
}) {
  const id = React.useId()
  const chosen = optionsFor(value)

  // With levels, show them all; otherwise one more select while the path can go deeper.
  let count = levels?.length ?? 0
  if (!levels) {
    count = 1
    while (
      count <= value.length &&
      !isLeaf(chosen[count - 1], value.slice(0, count)) &&
      chosen[count - 1]
    )
      count++
  }

  const pick = (level: number, v: string) => {
    const path = [...value.slice(0, level), v]
    load(path)
    commit(path)
  }

  return (
    <div
      data-slot="cascading-select"
      data-layout="selects"
      className={cn(
        'flex gap-3',
        orientation === 'vertical' ? 'flex-col' : 'flex-wrap items-end',
        className,
      )}
    >
      {Array.from({ length: count }, (_, i) => {
        const path = value.slice(0, i)
        const ready = i === 0 || (path.length === i && !isLeaf(chosen[i - 1], path))
        const list = ready ? childrenOf(path) : undefined
        const loading = ready && list === undefined
        const level = levels?.[i]
        const triggerId = `${id}-${i}`
        return (
          <div key={i} className="grid min-w-36 gap-1.5">
            {level?.label && (
              <label htmlFor={triggerId} className="text-sm font-medium">
                {level.label}
              </label>
            )}
            <Select
              value={value[i] ?? ''}
              onValueChange={(v) => pick(i, v)}
              disabled={disabled || !ready || loading || !list?.length}
            >
              <SelectTrigger
                id={triggerId}
                size={size}
                aria-label={level?.label ? undefined : labels.level(i)}
                className="w-full"
              >
                <SelectValue
                  placeholder={loading ? labels.loading : (level?.placeholder ?? labels.select)}
                />
              </SelectTrigger>
              <SelectContent>
                {list?.map((o) => (
                  <SelectItem key={o.value} value={o.value} disabled={o.disabled}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )
      })}
      {clearable && value.length > 0 && (
        <Button
          type="button"
          variant="ghost"
          size={size === 'sm' ? 'icon-sm' : 'icon'}
          aria-label={labels.clear}
          disabled={disabled}
          onClick={() => commit([])}
        >
          <XIcon />
        </Button>
      )}
    </div>
  )
}

function CascadeMenu({
  value,
  childrenOf,
  isLeaf,
  optionsFor,
  detailsFor,
  commit,
  load,
  levels,
  labels,
  disabled,
  size,
  allowPartial,
  searchable,
  allOptions,
  clearable,
  placeholder,
  displayValue,
  separator,
  className,
}: SharedProps & {
  allowPartial: boolean
  searchable: boolean
  allOptions?: CascadeOption[]
  clearable: boolean
  placeholder: string
  displayValue?: (labels: React.ReactNode[], options: CascadeOption[]) => React.ReactNode
  separator: string
  className?: string
}) {
  const [open, setOpen] = React.useState(false)
  const [active, setActive] = React.useState<string[]>(value)
  const [query, setQuery] = React.useState('')
  const contentRef = React.useRef<HTMLDivElement>(null)

  const chosen = optionsFor(value)
  const display =
    value.length === 0
      ? null
      : displayValue
        ? displayValue(
            chosen.map((o) => o.label),
            chosen,
          )
        : chosen.map((o, i) => (
            <React.Fragment key={o.value}>
              {i > 0 && separator}
              {o.label}
            </React.Fragment>
          ))

  const onOpenChange = (next: boolean) => {
    if (next) {
      setActive(value)
      setQuery('')
    }
    setOpen(next)
  }

  // Columns: the first level, then one per active option that has children.
  const columns: { path: string[]; list: CascadeOption[] | undefined }[] = [
    { path: [], list: childrenOf([]) },
  ]
  for (let i = 0; i < active.length; i++) {
    const path = active.slice(0, i + 1)
    const option = childrenOf(active.slice(0, i))?.find((o) => o.value === active[i])
    if (!option || isLeaf(option, path)) break
    columns.push({ path, list: childrenOf(path) })
  }

  const focusIn = (col: number, which: 'first' | string) => {
    const column = contentRef.current?.querySelector(`[data-col="${col}"]`)
    const target =
      which === 'first'
        ? column?.querySelector<HTMLElement>('[role=option]:not(:disabled)')
        : column?.querySelector<HTMLElement>(`[data-value="${CSS.escape(which)}"]`)
    target?.focus()
  }

  const choose = (col: number, option: CascadeOption, viaKey = false) => {
    const path = [...active.slice(0, col), option.value]
    if (isLeaf(option, path)) {
      commit(path)
      setOpen(false)
      return
    }
    load(path)
    flushSync(() => setActive(path))
    if (allowPartial && !viaKey) commit(path, detailsFor(path))
    if (viaKey) focusIn(col + 1, 'first')
  }

  const onKeyDown = (e: React.KeyboardEvent, col: number, option: CascadeOption) => {
    const items = Array.from(
      e.currentTarget.parentElement?.querySelectorAll<HTMLElement>(
        '[role=option]:not(:disabled)',
      ) ?? [],
    )
    const at = items.indexOf(e.currentTarget as HTMLElement)
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const next = e.key === 'ArrowDown' ? at + 1 : at - 1
      items[(next + items.length) % items.length]?.focus()
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      items[e.key === 'Home' ? 0 : items.length - 1]?.focus()
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      if (!isLeaf(option, [...active.slice(0, col), option.value])) choose(col, option, true)
    } else if (e.key === 'ArrowLeft' && col > 0) {
      e.preventDefault()
      focusIn(col - 1, active[col - 1])
    }
  }

  // Search: every leaf path (or every path with allowPartial) whose labels match.
  const results = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!searchable || !q) return []
    const out: { path: string[]; text: string; disabled: boolean }[] = []
    const walk = (list: CascadeOption[], path: string[], texts: string[], off: boolean) => {
      for (const o of list) {
        const p = [...path, o.value]
        const t = [...texts, typeof o.label === 'string' ? o.label : o.value]
        const leaf = !o.children?.length
        if ((leaf || allowPartial) && t.join(' ').toLowerCase().includes(q))
          out.push({ path: p, text: t.join(separator), disabled: off || !!o.disabled })
        if (o.children) walk(o.children, p, t, off || !!o.disabled)
      }
    }
    walk(allOptions ?? [], [], [], false)
    return out.slice(0, 50)
  }, [query, searchable, allOptions, allowPartial, separator])

  return (
    <div
      data-slot="cascading-select"
      data-layout="menu"
      className={cn('relative inline-flex', className)}
    >
      <Popover open={open} onOpenChange={onOpenChange}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size={size}
            disabled={disabled}
            className={cn(
              'w-full min-w-48 justify-between font-normal',
              clearable && value.length > 0 && 'pe-9',
            )}
          >
            <span className={cn('truncate', !display && 'text-muted-foreground')}>
              {display ?? placeholder}
            </span>
            <ChevronDownIcon className="text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          ref={contentRef}
          align="start"
          className="w-auto max-w-[calc(100vw-2rem)] p-0"
        >
          {searchable && (
            <div className="w-0 min-w-full border-b p-2">
              <input
                type="text"
                aria-label={labels.search}
                placeholder={labels.search}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="placeholder:text-muted-foreground h-8 w-full bg-transparent px-2 text-sm outline-none"
              />
            </div>
          )}
          {query.trim() ? (
            <div
              role="listbox"
              aria-label={labels.search}
              className="max-h-72 max-w-80 min-w-44 overflow-y-auto p-1"
            >
              {results.length === 0 && (
                <p className="text-muted-foreground px-2 py-6 text-center text-sm">
                  {labels.noResults}
                </p>
              )}
              {results.map((r) => (
                <button
                  key={keyOf(r.path)}
                  type="button"
                  role="option"
                  aria-selected={keyOf(r.path) === keyOf(value)}
                  disabled={r.disabled}
                  onClick={() => {
                    commit(r.path)
                    setOpen(false)
                  }}
                  className={optionClass}
                >
                  <span className="truncate">{r.text}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="flex overflow-x-auto">
              {columns.map(({ path, list }, col) => (
                <div
                  key={keyOf(path)}
                  data-col={col}
                  role="listbox"
                  aria-label={levels?.[col]?.label ?? labels.level(col)}
                  className="max-h-72 w-44 shrink-0 overflow-y-auto border-e p-1 last:border-e-0"
                >
                  {list === undefined ? (
                    <p className="text-muted-foreground flex items-center gap-2 px-2 py-1.5 text-sm">
                      <Loader2Icon className="size-4 animate-spin" />
                      {labels.loading}
                    </p>
                  ) : (
                    list.map((o) => {
                      const p = [...path, o.value]
                      const leaf = isLeaf(o, p)
                      const isActive = active[col] === o.value
                      const isValue = keyOf(p) === keyOf(value.slice(0, p.length)) && leaf
                      return (
                        <button
                          key={o.value}
                          type="button"
                          role="option"
                          data-value={o.value}
                          aria-selected={isActive}
                          disabled={o.disabled}
                          tabIndex={isActive || (!active[col] && o === list[0]) ? 0 : -1}
                          onClick={() => choose(col, o)}
                          onKeyDown={(e) => onKeyDown(e, col, o)}
                          className={cn(
                            optionClass,
                            isActive && 'bg-accent text-accent-foreground',
                          )}
                        >
                          <span className="truncate">{o.label}</span>
                          {leaf ? (
                            isValue && <CheckIcon className="ms-auto size-4" />
                          ) : (
                            <ChevronRightIcon className="text-muted-foreground ms-auto size-4" />
                          )}
                        </button>
                      )
                    })
                  )}
                </div>
              ))}
            </div>
          )}
        </PopoverContent>
      </Popover>
      {clearable && value.length > 0 && !disabled && (
        <button
          type="button"
          aria-label={labels.clear}
          onClick={() => commit([])}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 absolute end-7 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded-sm outline-none focus-visible:ring-[3px]"
        >
          <XIcon className="size-3.5" />
        </button>
      )}
    </div>
  )
}

const optionClass =
  'hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-start text-sm outline-none disabled:pointer-events-none disabled:opacity-50'
