'use client'

import * as React from 'react'
import { cn } from 'cn'

import { RelativeTime } from '@/components/relative-time'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { ValueDiffList, type ValueDiffField } from '@/components/value-diff'

export interface ActivityActor {
  name: string
  avatarUrl?: string
}

export interface ActivityEntry {
  id: string
  /** Who did it. Leave out for system events. */
  actor?: ActivityActor
  /** What they did, e.g. "changed the status of". */
  action: React.ReactNode
  /** What it was done to, e.g. "Invoice #12". */
  target?: React.ReactNode
  time: Date | string | number
  /** Field changes, shown as before → after. */
  changes?: ValueDiffField[]
  comment?: React.ReactNode
  /** Replaces the avatar, e.g. for system events. */
  icon?: React.ReactNode
}

export interface ActivityLogLabels {
  today: string
  yesterday: string
  showMore: (count: number) => string
  showLess: string
  empty: string
}

export const defaultActivityLogLabels: ActivityLogLabels = {
  today: 'Today',
  yesterday: 'Yesterday',
  showMore: (count) => `Show ${count} more`,
  showLess: 'Show less',
  empty: 'No activity yet.',
}

export interface ActivityLogProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  entries: ActivityEntry[]
  /** `timeline` (default): avatars joined by a line. `list`: rows with dividers. */
  variant?: 'timeline' | 'list'
  /** Group under day headings (default) or show one list. */
  groupBy?: 'day' | 'none'
  /** `newest` first (default), `oldest` first, or `none` to keep the given order. */
  order?: 'newest' | 'oldest' | 'none'
  /** Show this many entries per group, with a button for the rest. */
  collapseAfter?: number
  density?: 'default' | 'compact'
  /** The zone for day groups and times. Default: the browser's, after hydration. */
  timeZone?: string
  locale?: string
  /** The heading element for day groups. Default 'h3'. */
  headingAs?: 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
  /** Shown when there are no entries. */
  empty?: React.ReactNode
  labels?: Partial<ActivityLogLabels>
}

const noSubscribe = () => () => {}
// Checks the date once a minute, so "Today" moves on at midnight.
const subscribeMinute = (notify: () => void) => {
  const timer = setInterval(notify, 60_000)
  return () => clearInterval(timer)
}

const dayKeyFormats = new Map<string, Intl.DateTimeFormat>()
function dayKey(time: number, timeZone: string | undefined) {
  const key = timeZone ?? ''
  let format = dayKeyFormats.get(key)
  if (!format) {
    format = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
    dayKeyFormats.set(key, format)
  }
  return format.format(time)
}

/** The YYYY-MM-DD key `days` days before `key`. */
function shiftKey(key: string, days: number) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d - days)).toISOString().slice(0, 10)
}

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return (
    (words[0]?.[0] ?? '') + (words.length > 1 ? words[words.length - 1][0] : '')
  ).toUpperCase()
}

const timeOf = (entry: ActivityEntry) =>
  entry.time instanceof Date ? entry.time.getTime() : new Date(entry.time).getTime()

/** Who changed what and when, grouped by day. */
export function ActivityLog({
  entries,
  variant = 'timeline',
  groupBy = 'day',
  order = 'newest',
  collapseAfter,
  density = 'default',
  timeZone,
  locale,
  headingAs: Heading = 'h3',
  empty,
  labels: labelsProp,
  className,
  ...props
}: ActivityLogProps) {
  const labels = { ...defaultActivityLogLabels, ...labelsProp }
  const id = React.useId()
  const [expanded, setExpanded] = React.useState<Set<string>>(() => new Set())
  // The server and the browser may disagree on the clock and the zone, so day headings use UTC
  // dates until hydration, then the browser's zone with "Today" and "Yesterday".
  const hydrated = React.useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  )
  const zone = timeZone ?? (hydrated ? undefined : 'UTC')
  const today = React.useSyncExternalStore(
    subscribeMinute,
    () => dayKey(Date.now(), zone),
    () => null,
  )
  const compact = density === 'compact'

  const sorted =
    order === 'none'
      ? entries
      : [...entries].sort((a, b) =>
          order === 'newest' ? timeOf(b) - timeOf(a) : timeOf(a) - timeOf(b),
        )

  const groups: { key: string; label: string; entries: ActivityEntry[] }[] = []
  if (groupBy === 'none') groups.push({ key: 'all', label: '', entries: sorted })
  else {
    const thisYear = today?.slice(0, 4)
    for (const entry of sorted) {
      const key = dayKey(timeOf(entry), zone)
      let group = groups.find((g) => g.key === key)
      if (!group) {
        const label =
          key === today
            ? labels.today
            : today && key === shiftKey(today, 1)
              ? labels.yesterday
              : new Intl.DateTimeFormat(locale ?? (hydrated ? undefined : 'en-US'), {
                  timeZone: zone,
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  year: key.slice(0, 4) === thisYear ? undefined : 'numeric',
                }).format(timeOf(entry))
        group = { key, label, entries: [] }
        groups.push(group)
      }
      group.entries.push(entry)
    }
  }

  const toggle = (key: string) =>
    setExpanded((previous) => {
      const next = new Set(previous)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const renderEntry = (entry: ActivityEntry, last: boolean) => (
    <li
      key={entry.id}
      data-id={entry.id}
      className={cn(
        'relative flex',
        compact ? 'gap-2' : 'gap-3',
        variant === 'timeline' ? (compact ? 'pb-3' : 'pb-5') : compact ? 'py-2' : 'py-3',
        variant === 'timeline' && last && 'pb-0',
      )}
    >
      {variant === 'timeline' && !last && (
        <span
          aria-hidden
          className={cn(
            'bg-border absolute bottom-0 w-px',
            compact ? 'start-3 top-7' : 'start-4 top-9',
          )}
        />
      )}
      {entry.icon ? (
        <span
          className={cn(
            'bg-muted text-muted-foreground flex shrink-0 items-center justify-center rounded-full [&_svg:not([class*="size-"])]:size-4',
            compact ? 'size-6 [&_svg:not([class*="size-"])]:size-3.5' : 'size-8',
          )}
        >
          {entry.icon}
        </span>
      ) : entry.actor ? (
        <Avatar className={compact ? 'size-6 text-[10px]' : 'size-8 text-xs'}>
          {entry.actor.avatarUrl && <AvatarImage src={entry.actor.avatarUrl} alt="" />}
          <AvatarFallback>{initials(entry.actor.name)}</AvatarFallback>
        </Avatar>
      ) : (
        <span
          aria-hidden
          className={cn('flex shrink-0 items-center justify-center', compact ? 'size-6' : 'size-8')}
        >
          <span className="bg-muted-foreground/40 size-2 rounded-full" />
        </span>
      )}
      <div className={cn('grid min-w-0 flex-1', compact ? 'gap-1 text-xs' : 'gap-1.5 text-sm')}>
        <p className="leading-snug">
          {entry.actor && <span className="font-medium">{entry.actor.name}</span>}
          {entry.actor && ' '}
          <span className={cn(entry.actor && 'text-muted-foreground')}>{entry.action}</span>
          {entry.target && ' '}
          {entry.target && <span className="font-medium">{entry.target}</span>}
          {' · '}
          <RelativeTime
            date={entry.time}
            locale={locale}
            format={{ dateStyle: 'full', timeStyle: 'short', timeZone: zone }}
            className="text-muted-foreground text-xs whitespace-nowrap"
          />
        </p>
        {entry.changes && entry.changes.length > 0 && (
          <ValueDiffList
            fields={entry.changes}
            changedOnly
            showSummary={false}
            className={compact ? 'text-xs' : undefined}
          />
        )}
        {entry.comment && (
          <div className="bg-muted/50 rounded-md border px-3 py-2 whitespace-pre-wrap">
            {entry.comment}
          </div>
        )}
      </div>
    </li>
  )

  return (
    <div
      data-slot="activity-log"
      data-variant={variant}
      data-density={density}
      className={cn('grid', compact ? 'gap-4' : 'gap-6', className)}
      {...props}
    >
      {entries.length === 0 && (
        <div className="text-muted-foreground py-6 text-center text-sm">
          {empty ?? labels.empty}
        </div>
      )}
      {groups.map((group) => {
        const headingId = `${id}-${group.key}`
        const open = expanded.has(group.key)
        const limit =
          collapseAfter !== undefined && !open ? Math.max(0, collapseAfter) : group.entries.length
        const visible = group.entries.slice(0, limit)
        const hiddenCount = group.entries.length - visible.length
        return (
          <section
            key={group.key}
            aria-labelledby={group.label ? headingId : undefined}
            className="grid gap-3"
          >
            {group.label && (
              <Heading
                id={headingId}
                className="text-muted-foreground text-xs font-medium tracking-wide uppercase"
                suppressHydrationWarning
              >
                {group.label}
              </Heading>
            )}
            <ol
              aria-labelledby={group.label ? headingId : undefined}
              className={cn(variant === 'list' && 'divide-y')}
            >
              {visible.map((entry, i) => renderEntry(entry, i === visible.length - 1))}
            </ol>
            {collapseAfter !== undefined && group.entries.length > collapseAfter && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-muted-foreground justify-self-start"
                aria-expanded={open}
                onClick={() => toggle(group.key)}
              >
                {open ? labels.showLess : labels.showMore(hiddenCount)}
              </Button>
            )}
          </section>
        )
      })}
    </div>
  )
}
