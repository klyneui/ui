'use client'

import { ChevronRightIcon, LinkIcon, SearchIcon } from 'lucide-react'
import * as React from 'react'
import { cn } from 'cn'

import { CopyButton } from '@/components/copy-button'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export type JsonViewerProps = {
  data: unknown
  /** How many levels start open. 1 opens the root only; 0 starts fully collapsed. Default: 1. */
  defaultExpandDepth?: number
  /** Show the search box. Default: true. */
  search?: boolean
  /** Name shown for the root and used as the first part of copied paths. */
  rootName?: string
  className?: string
}

export type JsonPathSegment = string | number

const PAGE_SIZE = 100
const ROOT_KEY = '0'
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/

/** Formats a path as `rows[3].email`, with bracket notation for keys that aren't identifiers. */
export function formatJsonPath(segments: readonly JsonPathSegment[], rootName?: string): string {
  let out = rootName ?? ''
  for (const segment of segments) {
    if (typeof segment === 'number') out += `[${segment}]`
    else if (IDENTIFIER.test(segment)) out += out ? `.${segment}` : segment
    else out += `[${JSON.stringify(segment)}]`
  }
  return out
}

function isContainer(value: unknown): value is object {
  return typeof value === 'object' && value !== null && !(value instanceof Date)
}

function entriesOf(value: object): [JsonPathSegment, unknown][] {
  return Array.isArray(value)
    ? Array.from(value, (item, i): [JsonPathSegment, unknown] => [i, item])
    : Object.entries(value)
}

function countOf(value: object): string {
  return Array.isArray(value) ? `[${value.length}]` : `{${Object.keys(value).length}}`
}

/** The text of a non-container value, as shown and as searched (strings without quotes). */
function leafText(value: unknown): string {
  if (value instanceof Date)
    return Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString()
  if (typeof value === 'function') return '[Function]'
  return String(value)
}

/** The row's text for leaves, indented JSON for containers. Circular branches become "[Circular]". */
function stringifyValue(value: unknown): string {
  if (!isContainer(value)) return leafText(value)
  const ancestors: unknown[] = []
  const json = JSON.stringify(
    value,
    function (this: unknown, _key: string, v: unknown) {
      if (typeof v === 'bigint') return v.toString()
      if (typeof v !== 'object' || v === null) return v
      while (ancestors.length > 0 && ancestors[ancestors.length - 1] !== this) ancestors.pop()
      if (ancestors.includes(v)) return '[Circular]'
      ancestors.push(v)
      return v
    },
    2,
  )
  return json ?? leafText(value)
}

type SearchResult = {
  /** Splits text around matches (capturing group, so odd parts are matches). */
  split: RegExp
  /** Nodes whose key or value matches. */
  matches: Set<string>
  /** Matches and their ancestors. */
  visible: Set<string>
  /** Ancestors of matches: opened while searching. */
  open: Set<string>
}

function searchTree(data: unknown, query: string): SearchResult {
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const test = new RegExp(escaped, 'iu')
  const matches = new Set<string>()
  const visible = new Set<string>()
  const open = new Set<string>()
  // Only the current chain of ancestors: the same object in two branches is not circular.
  const ancestors = new WeakSet<object>()

  function walk(value: unknown, name: JsonPathSegment | null, key: string): boolean {
    let found = typeof name === 'string' && test.test(name)
    let below = false
    if (isContainer(value)) {
      if (!ancestors.has(value)) {
        ancestors.add(value)
        entriesOf(value).forEach(([childName, child], i) => {
          if (walk(child, childName, `${key}.${i}`)) below = true
        })
        ancestors.delete(value)
      }
    } else if (test.test(leafText(value))) {
      found = true
    }
    if (found) matches.add(key)
    if (below) open.add(key)
    if (found || below) visible.add(key)
    return found || below
  }

  walk(data, null, ROOT_KEY)
  return { split: new RegExp(`(${escaped})`, 'giu'), matches, visible, open }
}

type ViewerContext = {
  baseId: string
  rootName?: string
  search: SearchResult | null
  activeKey: string
  setActiveKey: (key: string) => void
  isExpanded: (key: string, depth: number) => boolean
  setOpen: (key: string, open: boolean) => void
  limitOf: (key: string) => number
  showMore: (key: string, focusKey: string) => void
}

const Context = React.createContext<ViewerContext | null>(null)

function useViewer() {
  const ctx = React.useContext(Context)
  if (!ctx) throw new Error('JsonViewer parts must be used inside JsonViewer')
  return ctx
}

/** State that resets when its owner (the data, or the search query) changes. */
function useKeyedMap<V>(owner: unknown) {
  const [state, setState] = React.useState<{ owner: unknown; map: Map<string, V> }>(() => ({
    owner,
    map: new Map(),
  }))
  const map = state.owner === owner ? state.map : undefined
  const set = React.useCallback(
    (key: string, value: V) =>
      setState((prev) => {
        const next = new Map(prev.owner === owner ? prev.map : undefined)
        next.set(key, value)
        return { owner, map: next }
      }),
    [owner],
  )
  return [map, set] as const
}

export function JsonViewer({
  data,
  defaultExpandDepth = 1,
  search = true,
  rootName,
  className,
}: JsonViewerProps) {
  const baseId = React.useId()
  const treeRef = React.useRef<HTMLUListElement>(null)
  const [query, setQuery] = React.useState('')
  const deferredQuery = React.useDeferredValue(search ? query.trim() : '')
  const result = React.useMemo(
    () => (deferredQuery ? searchTree(data, deferredQuery) : null),
    [data, deferredQuery],
  )

  const [userOpen, setUserOpen] = useKeyedMap<boolean>(data)
  const [searchOpen, setSearchOpen] = useKeyedMap<boolean>(result)
  const [limits, setLimit] = useKeyedMap<number>(data)
  const [activeKey, setActiveKey] = React.useState(ROOT_KEY)
  const focusPending = React.useRef(false)

  const ctx = React.useMemo<ViewerContext>(() => {
    const userExpanded = (key: string, depth: number) =>
      userOpen?.get(key) ?? depth < defaultExpandDepth
    return {
      baseId,
      rootName,
      search: result,
      activeKey,
      setActiveKey,
      isExpanded: (key, depth) =>
        result
          ? (searchOpen?.get(key) ?? (result.open.has(key) || userExpanded(key, depth)))
          : userExpanded(key, depth),
      setOpen: (key, open) => (result ? setSearchOpen(key, open) : setUserOpen(key, open)),
      limitOf: (key) => limits?.get(key) ?? PAGE_SIZE,
      showMore: (key, focusKey) => {
        setLimit(key, (limits?.get(key) ?? PAGE_SIZE) + PAGE_SIZE)
        setActiveKey(focusKey)
        focusPending.current = true
      },
    }
  }, [
    baseId,
    rootName,
    result,
    activeKey,
    userOpen,
    searchOpen,
    limits,
    defaultExpandDepth,
    setUserOpen,
    setSearchOpen,
    setLimit,
  ])

  // Keep exactly one tabbable item: if the active one was hidden (an ancestor collapsed, search
  // filtered it out, the data changed), fall back to its nearest rendered ancestor.
  React.useEffect(() => {
    const tree = treeRef.current
    if (!tree) return
    const find = (key: string) => tree.querySelector<HTMLElement>(`[data-key="${key}"]`)
    let key = activeKey
    while (!find(key) && key.includes('.')) key = key.slice(0, key.lastIndexOf('.'))
    if (key !== activeKey) setActiveKey(key)
    else if (focusPending.current) {
      focusPending.current = false
      find(key)?.focus()
    }
  })

  function onKeyDown(event: React.KeyboardEvent<HTMLUListElement>) {
    const target = event.target as HTMLElement
    const tree = treeRef.current
    if (!tree || !target.hasAttribute('data-json-nav')) return
    const items = Array.from(tree.querySelectorAll<HTMLElement>('[data-json-nav]'))
    const index = items.indexOf(target)
    const key = target.dataset.key ?? ''
    const expanded = target.getAttribute('aria-expanded')
    const move = (el: HTMLElement | null | undefined) => {
      event.preventDefault()
      el?.focus()
    }

    switch (event.key) {
      case 'ArrowDown':
        return move(items[index + 1])
      case 'ArrowUp':
        return move(items[index - 1])
      case 'Home':
        return move(items[0])
      case 'End':
        return move(items[items.length - 1])
      case 'ArrowRight': {
        event.preventDefault()
        if (expanded === 'false') return ctx.setOpen(key, true)
        const next = items[index + 1]
        if (expanded === 'true' && next && target.contains(next)) next.focus()
        return
      }
      case 'ArrowLeft':
        event.preventDefault()
        if (expanded === 'true') return ctx.setOpen(key, false)
        return target.parentElement?.closest<HTMLElement>('[role="treeitem"]')?.focus()
      case 'Enter':
      case ' ':
        if (target.getAttribute('role') === 'treeitem') {
          event.preventDefault()
          if (expanded !== null) ctx.setOpen(key, expanded === 'false')
        }
        return
    }
  }

  const matchCount = result?.matches.size ?? 0

  return (
    <Context.Provider value={ctx}>
      <div className={cn('space-y-2', className)}>
        {search && (
          <div className="flex items-center gap-3">
            <div className="relative min-w-0 flex-1">
              <SearchIcon
                aria-hidden
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
              />
              <Input
                type="search"
                aria-label="Search JSON"
                placeholder="Search keys and values"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-8"
              />
            </div>
            <p role="status" className="text-muted-foreground shrink-0 text-xs">
              {result
                ? matchCount === 0
                  ? 'No matches'
                  : `${matchCount} ${matchCount === 1 ? 'match' : 'matches'}`
                : ''}
            </p>
          </div>
        )}
        <ul
          ref={treeRef}
          role="tree"
          aria-label={rootName ?? 'JSON'}
          onKeyDown={onKeyDown}
          className="font-mono text-sm"
        >
          <JsonNode
            name={null}
            value={data}
            path={[]}
            nodeKey={ROOT_KEY}
            depth={0}
            ancestors={[]}
            filtered={result !== null}
          />
        </ul>
      </div>
    </Context.Provider>
  )
}

function Highlight({ text }: { text: string }) {
  const { search } = useViewer()
  if (!search) return text
  const parts = text.split(search.split)
  if (parts.length === 1) return text
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="bg-primary/20 rounded-sm text-inherit">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  )
}

function LeafValue({ value }: { value: unknown }) {
  const text = leafText(value)
  if (typeof value === 'string' || value instanceof Date) {
    return (
      <span className="text-primary">
        &quot;
        <Highlight text={text} />
        &quot;
      </span>
    )
  }
  const muted = typeof value !== 'number' && typeof value !== 'bigint'
  return (
    <span className={muted ? 'text-muted-foreground' : 'text-foreground'}>
      <Highlight text={text} />
    </span>
  )
}

type JsonNodeProps = {
  /** Key in the parent; null for the root. */
  name: JsonPathSegment | null
  value: unknown
  path: JsonPathSegment[]
  /** Index chain from the root, e.g. "0.3.1": stable ids for expansion and focus. */
  nodeKey: string
  depth: number
  ancestors: readonly object[]
  /** Hide children that don't match the search (off below a matching node). */
  filtered: boolean
}

function JsonNode({ name, value, path, nodeKey, depth, ancestors, filtered }: JsonNodeProps) {
  const ctx = useViewer()
  const circular = isContainer(value) && ancestors.includes(value)
  const container = isContainer(value) && !circular
  const expanded = container && ctx.isExpanded(nodeKey, depth)
  const active = ctx.activeKey === nodeKey
  const labelId = `${ctx.baseId}-${nodeKey}`
  const entries = React.useMemo(
    () => (container && expanded ? entriesOf(value as object) : null),
    [container, expanded, value],
  )

  const isRoot = name === null
  const displayName = isRoot ? (ctx.rootName ?? 'root') : String(name)
  const copyPath = !isRoot || ctx.rootName !== undefined

  let children: React.ReactNode = null
  if (entries) {
    const search = filtered ? ctx.search : null
    const limit = ctx.limitOf(nodeKey)
    const page: React.ReactNode[] = []
    let shown = 0
    let nextKey: string | null = null
    const childAncestors = [...ancestors, value as object]
    entries.forEach(([childName, child], i) => {
      const childKey = `${nodeKey}.${i}`
      if (search && !search.visible.has(childKey)) return
      shown++
      if (page.length < limit) {
        page.push(
          <JsonNode
            key={childKey}
            name={childName}
            value={child}
            path={[...path, childName]}
            nodeKey={childKey}
            depth={depth + 1}
            ancestors={childAncestors}
            filtered={search !== null && !search.matches.has(childKey)}
          />,
        )
      } else if (nextKey === null) {
        nextKey = childKey
      }
    })
    const more = Math.min(PAGE_SIZE, shown - page.length)
    const moreKey = `${nodeKey}.more`
    children = (
      <ul role="group" className="border-border ml-2 border-l pl-1">
        {page}
        {nextKey !== null && (
          <li role="none" className="flex items-center gap-2 py-1 pl-5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs"
              data-json-nav=""
              data-key={moreKey}
              tabIndex={ctx.activeKey === moreKey ? 0 : -1}
              onFocus={() => ctx.setActiveKey(moreKey)}
              onClick={() => ctx.showMore(nodeKey, nextKey!)}
            >
              Show {more} more
            </Button>
            <span className="text-muted-foreground text-xs">
              Showing {page.length} of {shown}
            </span>
          </li>
        )}
      </ul>
    )
  }

  function onRowClick(event: React.MouseEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest('button')) return
    ctx.setActiveKey(nodeKey)
    // Let people select text in a row without toggling it.
    if (window.getSelection()?.toString()) return
    if (container) ctx.setOpen(nodeKey, !expanded)
  }

  return (
    <li
      role="treeitem"
      aria-expanded={container ? expanded : undefined}
      aria-labelledby={labelId}
      tabIndex={active ? 0 : -1}
      data-json-nav=""
      data-key={nodeKey}
      onFocus={(e) => {
        if (e.target === e.currentTarget) ctx.setActiveKey(nodeKey)
      }}
      className="[&:focus-visible>div]:ring-ring/50 outline-none [&:focus-visible>div]:ring-[3px] [&:focus-visible>div_[data-actions]]:opacity-100"
    >
      <div
        onClick={onRowClick}
        className={cn(
          'group/row hover:bg-muted/60 flex min-h-7 items-center gap-1 rounded-sm pr-1',
          container && 'cursor-pointer',
        )}
      >
        <span
          aria-hidden
          className="text-muted-foreground flex size-4 shrink-0 items-center justify-center"
        >
          {container && (
            <ChevronRightIcon
              className={cn('size-3.5 motion-safe:transition-transform', expanded && 'rotate-90')}
            />
          )}
        </span>
        <span id={labelId} className="min-w-0 flex-1 py-0.5 break-all">
          <span
            className={
              typeof name === 'string' || (isRoot && ctx.rootName !== undefined)
                ? 'font-medium'
                : 'text-muted-foreground'
            }
          >
            {typeof name === 'string' ? <Highlight text={name} /> : displayName}
          </span>
          {container ? (
            <>
              {' '}
              <span className="text-muted-foreground">{countOf(value as object)}</span>
            </>
          ) : (
            <>
              {': '}
              {circular ? (
                <span className="text-muted-foreground italic">[Circular]</span>
              ) : (
                <LeafValue value={value} />
              )}
            </>
          )}
        </span>
        <span
          data-actions=""
          className="flex shrink-0 items-center opacity-0 group-hover/row:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100"
        >
          <CopyButton
            value={() => stringifyValue(value)}
            label={`Copy value of ${displayName}`}
            title="Copy value"
            size="icon-sm"
            className="size-6"
            tabIndex={active ? 0 : -1}
          />
          {copyPath && (
            <CopyButton
              value={() => formatJsonPath(path, ctx.rootName)}
              label={`Copy path of ${displayName}`}
              title="Copy path"
              icon={<LinkIcon />}
              size="icon-sm"
              className="size-6"
              tabIndex={active ? 0 : -1}
            />
          )}
        </span>
      </div>
      {children}
    </li>
  )
}
