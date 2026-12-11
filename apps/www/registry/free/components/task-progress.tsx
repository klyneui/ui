'use client'

import * as React from 'react'
import { cn } from 'cn'
import { CircleAlert, CircleCheckBig, CircleSlash } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'

export type TaskStatus = 'running' | 'done' | 'partial' | 'failed' | 'cancelled'

export interface TaskIssue {
  message: string
  count: number
}

export interface TaskProgressProps {
  status: TaskStatus
  /** Items finished so far. For `partial`, the items that succeeded. */
  done: number
  /** Omit when unknown: the bar shows activity without a percentage. */
  total?: number
  /** Default `{ one: 'item', other: 'items' }`. */
  noun?: { one: string; other: string }
  /** Default `{ running: 'Processing', done: 'Processed' }`. */
  verb?: { running: string; done: string }
  /** Replaces the default headline. */
  title?: React.ReactNode
  /** Grouped problems, shown once finished: "12 items: Email is invalid". */
  issues?: TaskIssue[]
  /** Shown when `status` is `failed`. */
  error?: string
  /** Extra summary lines, shown once finished. */
  children?: React.ReactNode
  /** Buttons shown once finished, such as Retry or Download. */
  actions?: React.ReactNode
  /** Shows a Cancel button while running. */
  onCancel?: () => void
  /** Default 'Cancel'. */
  cancelLabel?: string
  /** Accessible name of the bar. Default 'Progress'. */
  label?: string
  /** Level of the finished headline, to fit the page outline. Default 3. */
  headingLevel?: 2 | 3 | 4 | 5 | 6
  /** Locale for numbers, e.g. 'en-US'. Set it when rendering on the server to avoid a mismatch. */
  locale?: string
  className?: string
}

const DEFAULT_NOUN = { one: 'item', other: 'items' }
const DEFAULT_VERB = { running: 'Processing', done: 'Processed' }

/** Counts are whole and never negative; NaN and Infinity count as 0. */
function whole(n: number) {
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0
}

function count(n: number, noun: { one: string; other: string }, locale?: string) {
  return `${n.toLocaleString(locale)} ${n === 1 ? noun.one : noun.other}`
}

function percent(done: number, total: number) {
  if (!(total > 0)) return 0
  return Math.round(Math.min(100, Math.max(0, (done / total) * 100)))
}

export function TaskProgress({
  status,
  done: doneProp,
  total: totalProp,
  noun = DEFAULT_NOUN,
  verb = DEFAULT_VERB,
  title,
  issues,
  error,
  children,
  actions,
  onCancel,
  cancelLabel = 'Cancel',
  label = 'Progress',
  headingLevel = 3,
  locale,
  className,
}: TaskProgressProps) {
  const done = whole(doneProp)
  const total =
    totalProp === undefined || !Number.isFinite(totalProp) ? undefined : whole(totalProp)
  const known = total !== undefined
  const rootRef = React.useRef<HTMLDivElement>(null)
  const headingRef = React.useRef<HTMLHeadingElement>(null)
  const cancelRef = React.useRef<HTMLButtonElement>(null)
  const previousStatus = React.useRef(status)
  const regionRef = React.useRef<HTMLParagraphElement>(null)
  // Is keyboard focus inside the component? The swap between the running and finished layouts
  // removes the focused button, so focus is put back below. A blur is checked a tick later, after
  // any commit that removed the focused element has already restored focus.
  const focusInside = React.useRef(false)
  const onFocus = () => {
    focusInside.current = true
  }
  const onBlur = () => {
    setTimeout(() => {
      focusInside.current = Boolean(rootRef.current?.contains(document.activeElement))
    }, 0)
  }

  React.useLayoutEffect(() => {
    const was = previousStatus.current
    previousStatus.current = status
    if (was === status || !focusInside.current) return
    const active = document.activeElement
    if (active && active !== document.body && !rootRef.current?.contains(active)) return
    if (status === 'running') cancelRef.current?.focus()
    else headingRef.current?.focus()
  }, [status])
  // Counts use the noun for the total when there is one ("1 of 5 rows"), else for `done`.
  const of = known
    ? `${done.toLocaleString(locale)} of ${count(total, noun, locale)}`
    : count(done, noun, locale)

  const headline =
    status === 'done'
      ? `${verb.done} ${count(done, noun, locale)}`
      : status === 'partial'
        ? known
          ? `${verb.done} ${of}`
          : `${verb.done} ${of}, some failed`
        : status === 'cancelled'
          ? `Cancelled after ${of}`
          : status === 'failed'
            ? "Couldn't finish"
            : `${verb.running} ${of}…`
  // Only status changes are announced, never count updates.
  const announcement =
    status === 'running'
      ? `${verb.running} started`
      : typeof title === 'string'
        ? title
        : status === 'failed' && error && title === undefined
          ? `${headline}. ${error}`
          : headline
  // The region renders empty and its text is written after paint: screen readers announce text
  // that changes, not text that is already there when the region appears. A non-string title is
  // announced as the text it renders. Unchanged text is not rewritten, so it isn't re-announced.
  React.useEffect(() => {
    const region = regionRef.current
    if (!region) return
    const text =
      status !== 'running' && title !== undefined && typeof title !== 'string'
        ? (headingRef.current?.textContent ?? announcement)
        : announcement
    if (region.textContent !== text) region.textContent = text
  })
  const live = <p ref={regionRef} role="status" aria-live="polite" className="sr-only" />

  if (status === 'running') {
    const pct = known ? percent(done, total) : undefined
    return (
      <div
        ref={rootRef}
        onFocus={onFocus}
        onBlur={onBlur}
        className={cn('flex min-w-0 flex-col gap-2', className)}
      >
        {live}
        <div className="flex min-h-8 items-center gap-3">
          <p className="min-w-0 flex-1 truncate text-sm font-medium tabular-nums">{headline}</p>
          {pct !== undefined && (
            <span aria-hidden className="text-muted-foreground text-sm tabular-nums">
              {pct}%
            </span>
          )}
          {onCancel && (
            <Button ref={cancelRef} type="button" variant="outline" size="sm" onClick={onCancel}>
              {cancelLabel}
            </Button>
          )}
        </div>
        <Progress
          aria-label={label}
          value={pct ?? null}
          // shadcn's Progress keeps `value` for the indicator and doesn't pass it to the Radix
          // root, so state the ARIA value (and Radix's data-state) here.
          // Only the root's state is reliable; the indicator reads Radix's own state.
          {...(pct !== undefined
            ? { 'aria-valuenow': pct, 'data-state': pct === 100 ? 'complete' : 'loading' }
            : { 'data-state': 'indeterminate' })}
          aria-valuetext={headline}
          className={cn(
            pct === undefined &&
              '[&>[data-slot=progress-indicator]]:transform-none! [&>[data-slot=progress-indicator]]:opacity-60 motion-safe:[&>[data-slot=progress-indicator]]:animate-pulse',
          )}
        />
      </div>
    )
  }

  const Icon =
    status === 'done' ? CircleCheckBig : status === 'cancelled' ? CircleSlash : CircleAlert
  const Heading = `h${headingLevel}` as const
  const shownIssues = (issues ?? [])
    .map((issue) => ({ ...issue, count: whole(issue.count) }))
    .filter((issue) => issue.count > 0)
    .sort((a, b) => b.count - a.count)

  return (
    <div
      ref={rootRef}
      onFocus={onFocus}
      onBlur={onBlur}
      className={cn('flex items-start gap-3', className)}
    >
      {live}
      <Icon
        aria-hidden
        className={cn(
          'mt-0.5 size-5 shrink-0',
          status === 'done'
            ? 'text-primary'
            : status === 'cancelled'
              ? 'text-muted-foreground'
              : 'text-destructive',
        )}
      />
      <div className="min-w-0 flex-1 space-y-2">
        <Heading
          ref={headingRef}
          tabIndex={-1}
          className="font-semibold tracking-tight outline-none"
        >
          {title ?? headline}
        </Heading>
        {status === 'failed' && error && <p className="text-muted-foreground text-sm">{error}</p>}
        {shownIssues.length > 0 && (
          <ul className="text-muted-foreground space-y-0.5 text-sm">
            {shownIssues.map((issue, i) => (
              <li key={`${i}-${issue.message}`}>
                {count(issue.count, noun, locale)}: {issue.message}
              </li>
            ))}
          </ul>
        )}
        {children}
        {actions && <div className="flex flex-wrap gap-2 pt-1">{actions}</div>}
      </div>
    </div>
  )
}
