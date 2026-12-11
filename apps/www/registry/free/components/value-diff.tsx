import * as React from 'react'
import { cn } from 'cn'
import { ArrowRightIcon } from 'lucide-react'

export type DiffToken = { type: 'same' | 'removed' | 'added'; text: string }

/** How a change is shown. `auto` uses `words` for text with spaces, `value` otherwise. */
export type ValueDiffMode = 'auto' | 'value' | 'words' | 'chars'

export interface ValueDiffLabels {
  /** Shown for null, undefined and empty strings. */
  empty: string
  /** Screen-reader text for a change. */
  changed: (before: string, after: string) => string
  /** Screen-reader text for an unchanged value. */
  unchanged: (value: string) => string
}

export const defaultValueDiffLabels: ValueDiffLabels = {
  empty: 'empty',
  changed: (before, after) => `Changed from ${before} to ${after}`,
  unchanged: (value) => `Unchanged: ${value}`,
}

/** Past this many token pairs, a diff falls back to "all removed, all added". */
const MAX_CELLS = 250_000

function tokenize(text: string, mode: 'words' | 'chars'): string[] {
  if (!text) return []
  return mode === 'chars' ? Array.from(text) : text.split(/(\s+)/).filter(Boolean)
}

/**
 * Splits two strings into unchanged, removed and added runs (longest common subsequence over
 * words or characters). Removed text comes before added text within a change.
 */
export function diffTokens(
  before: string,
  after: string,
  mode: 'words' | 'chars' = 'words',
): DiffToken[] {
  const a = tokenize(before, mode)
  const b = tokenize(after, mode)
  const raw: DiffToken[] = []

  if (a.length * b.length > MAX_CELLS) {
    if (before) raw.push({ type: 'removed', text: before })
    if (after) raw.push({ type: 'added', text: after })
  } else {
    // lcs[i][j] = length of the common subsequence of a[i..] and b[j..]
    const lcs: number[][] = Array.from({ length: a.length + 1 }, () =>
      new Array<number>(b.length + 1).fill(0),
    )
    for (let i = a.length - 1; i >= 0; i--) {
      for (let j = b.length - 1; j >= 0; j--) {
        lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1])
      }
    }
    let i = 0
    let j = 0
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i] === b[j]) {
        raw.push({ type: 'same', text: a[i] })
        i++
        j++
      } else if (j >= b.length || (i < a.length && lcs[i + 1][j] >= lcs[i][j + 1])) {
        raw.push({ type: 'removed', text: a[i] })
        i++
      } else {
        raw.push({ type: 'added', text: b[j] })
        j++
      }
    }
  }

  // Merge runs: within each change block, all removed text first, then all added text.
  const out: DiffToken[] = []
  let removed = ''
  let added = ''
  const flush = () => {
    if (removed) out.push({ type: 'removed', text: removed })
    if (added) out.push({ type: 'added', text: added })
    removed = ''
    added = ''
  }
  for (const token of raw) {
    if (token.type === 'removed') removed += token.text
    else if (token.type === 'added') added += token.text
    else {
      flush()
      const last = out[out.length - 1]
      if (last?.type === 'same') last.text += token.text
      else out.push({ ...token })
    }
  }
  flush()
  return out
}

function isEmpty(value: unknown) {
  return value === null || value === undefined || value === ''
}

function defaultFormat(value: unknown): string {
  if (Array.isArray(value)) return value.map(defaultFormat).join(', ')
  if (value instanceof Date) return value.toISOString()
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function toText(value: unknown, format: ((value: unknown) => string) | undefined) {
  if (isEmpty(value)) return null
  return (format ?? defaultFormat)(value)
}

/** Whether two values look different once formatted. */
export function isValueChanged(
  before: unknown,
  after: unknown,
  format?: (value: unknown) => string,
) {
  return toText(before, format) !== toText(after, format)
}

const delClass =
  'rounded-sm bg-destructive/10 px-0.5 text-destructive line-through decoration-destructive/60'
const insClass = 'rounded-sm bg-primary/10 px-0.5 text-primary no-underline'

export interface ValueDiffProps extends Omit<React.ComponentProps<'span'>, 'children'> {
  before: unknown
  after: unknown
  /** Default `auto`: words for text with spaces, the whole value otherwise. */
  mode?: ValueDiffMode
  /** `inline`: old → new on one line. `stacked`: old above new. */
  layout?: 'inline' | 'stacked'
  /** Turns a value into text, e.g. currency or dates. Not called for empty values. */
  format?: (value: unknown) => string
  /** Between the old and new value in `value` mode. Default an arrow. */
  separator?: React.ReactNode
  labels?: Partial<ValueDiffLabels>
}

/** Shows how a value changed: removed text struck through, added text highlighted. */
export function ValueDiff({
  before,
  after,
  mode = 'auto',
  layout = 'inline',
  format,
  separator,
  labels: labelsProp,
  className,
  ...props
}: ValueDiffProps) {
  const labels = { ...defaultValueDiffLabels, ...labelsProp }
  const beforeText = toText(before, format)
  const afterText = toText(after, format)
  const changed = beforeText !== afterText
  const beforeLabel = beforeText ?? labels.empty
  const afterLabel = afterText ?? labels.empty
  const stacked = layout === 'stacked'

  const root = (content: React.ReactNode, srText: string) => (
    <span
      data-slot="value-diff"
      data-changed={changed}
      data-layout={layout}
      className={cn(
        stacked ? 'inline-flex flex-col gap-0.5' : 'inline-flex flex-wrap items-baseline gap-1',
        className,
      )}
      {...props}
    >
      <span className="sr-only">{srText}</span>
      {content}
    </span>
  )

  const emptyClass = (text: string | null) => (text === null ? 'italic' : undefined)

  if (!changed) {
    return root(
      <span aria-hidden className={cn(beforeText === null && 'text-muted-foreground italic')}>
        {beforeLabel}
      </span>,
      labels.unchanged(beforeLabel),
    )
  }

  const srText = labels.changed(beforeLabel, afterLabel)
  const resolved: Exclude<ValueDiffMode, 'auto'> =
    mode !== 'auto'
      ? mode
      : beforeText !== null && afterText !== null && /\s/.test(beforeText + afterText)
        ? 'words'
        : 'value'

  if (resolved === 'value' || beforeText === null || afterText === null) {
    return root(
      <>
        <del aria-hidden className={cn(delClass, emptyClass(beforeText))}>
          {beforeLabel}
        </del>
        {!stacked && (
          <span aria-hidden className="text-muted-foreground self-center">
            {separator ?? <ArrowRightIcon className="size-3.5" />}
          </span>
        )}
        <ins aria-hidden className={cn(insClass, emptyClass(afterText))}>
          {afterLabel}
        </ins>
      </>,
      srText,
    )
  }

  const tokens = diffTokens(beforeText, afterText, resolved)
  const renderToken = (token: DiffToken, index: number) =>
    token.type === 'same' ? (
      <span key={index}>{token.text}</span>
    ) : token.type === 'removed' ? (
      <del key={index} className={delClass}>
        {token.text}
      </del>
    ) : (
      <ins key={index} className={insClass}>
        {token.text}
      </ins>
    )

  if (stacked) {
    return root(
      <>
        <span aria-hidden className="whitespace-pre-wrap">
          {tokens.filter((t) => t.type !== 'added').map(renderToken)}
        </span>
        <span aria-hidden className="whitespace-pre-wrap">
          {tokens.filter((t) => t.type !== 'removed').map(renderToken)}
        </span>
      </>,
      srText,
    )
  }
  return root(
    <span aria-hidden className="whitespace-pre-wrap">
      {tokens.map(renderToken)}
    </span>,
    srText,
  )
}

export interface ValueDiffField {
  label: React.ReactNode
  before: unknown
  after: unknown
  /** Overrides the list's `format` for this field. */
  format?: (value: unknown) => string
  /** Overrides the list's `mode` for this field. */
  mode?: ValueDiffMode
}

export interface ValueDiffListLabels extends ValueDiffLabels {
  summary: (changed: number, total: number) => string
}

export interface ValueDiffListProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  fields: ValueDiffField[]
  /** Hide fields whose value didn't change. */
  changedOnly?: boolean
  /** Show "2 of 3 fields changed" above the list. Default true. */
  showSummary?: boolean
  mode?: ValueDiffMode
  layout?: 'inline' | 'stacked'
  format?: (value: unknown) => string
  labels?: Partial<ValueDiffListLabels>
}

/** A before/after list of fields, e.g. for a change preview or an audit log entry. */
export function ValueDiffList({
  fields,
  changedOnly = false,
  showSummary = true,
  mode,
  layout,
  format,
  labels: labelsProp,
  className,
  ...props
}: ValueDiffListProps) {
  const { summary = (c: number, t: number) => `${c} of ${t} fields changed`, ...diffLabels } =
    labelsProp ?? {}
  const rows = fields.map((field) => ({
    field,
    changed: isValueChanged(field.before, field.after, field.format ?? format),
  }))
  const changedCount = rows.filter((row) => row.changed).length
  const visible = changedOnly ? rows.filter((row) => row.changed) : rows

  return (
    <div data-slot="value-diff-list" className={cn('grid gap-2 text-sm', className)} {...props}>
      {showSummary && (
        <p className="text-muted-foreground text-xs">{summary(changedCount, fields.length)}</p>
      )}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
        {visible.map(({ field, changed }, index) => (
          <React.Fragment key={index}>
            <dt className={cn('text-muted-foreground', !changed && 'opacity-70')}>{field.label}</dt>
            <dd className="min-w-0">
              <ValueDiff
                before={field.before}
                after={field.after}
                mode={field.mode ?? mode}
                layout={layout}
                format={field.format ?? format}
                labels={diffLabels}
                className={cn(!changed && 'text-muted-foreground')}
              />
            </dd>
          </React.Fragment>
        ))}
      </dl>
    </div>
  )
}
