import { cn } from 'cn'
import * as React from 'react'

import { Progress } from '@/components/ui/progress'

export type UsageState = 'normal' | 'warning' | 'over' | 'unlimited'

export interface UsageMeterLabels {
  /** Shown from `warnAt` up to the limit. */
  nearLimit: string
  /** Shown over the limit; the amount comes formatted, with the unit. */
  overLimit: (amount: string) => string
  /** `display="remaining"`; the amount comes formatted, with the unit. */
  remaining: (amount: string) => string
  /** Screen-reader value, e.g. "8,200 of 10,000 rows". */
  of: (used: string, limit: string) => string
  /** The breakdown legend's name. */
  breakdown: (label: string) => string
}

export const defaultUsageMeterLabels: UsageMeterLabels = {
  nearLimit: 'Nearly at your limit',
  overLimit: (amount) => `${amount} over limit`,
  remaining: (amount) => `${amount} left`,
  of: (used, limit) => `${used} of ${limit}`,
  breakdown: (label) => `${label} breakdown`,
}

export interface UsageBreakdownPart {
  label: React.ReactNode
  value: number
  /** Any CSS colour. Default: the theme's chart colours in order. */
  color?: string
}

export type UsageMeterProps = {
  label: React.ReactNode
  used: number
  /** The cap. 0 means unlimited: no bar is drawn. */
  limit: number
  /** Shown after the numbers, for example "rows". */
  unit?: string
  /** Fraction of the limit at which the meter warns. Default 0.8. */
  warnAt?: number
  /** Number formatter. Default: `Intl.NumberFormat` in `locale`. */
  format?: (n: number) => string
  locale?: string
  /**
   * `bar` (default), `ring` (a circular gauge), `segments` (blocks, e.g. seats) or `inline` (one
   * compact row for tables and sidebars).
   */
  variant?: 'bar' | 'ring' | 'segments' | 'inline'
  /** The numbers: `fraction` (8,200 / 10,000), `percent`, `remaining` (1,800 left) or `none`. */
  display?: 'fraction' | 'percent' | 'remaining' | 'none'
  size?: 'sm' | 'default' | 'lg'
  /** Number of blocks for `segments`. Default: the limit when it's 20 or less, otherwise 10. */
  segments?: number
  /** Split the bar into parts, e.g. storage by file type, with a legend. */
  breakdown?: UsageBreakdownPart[]
  icon?: React.ReactNode
  description?: React.ReactNode
  /** E.g. an Upgrade button. A function gets the state, so it can show only near the limit. */
  action?: React.ReactNode | ((state: UsageState) => React.ReactNode)
  /** Show "Nearly at your limit" and "… over limit". Default true. */
  showStatus?: boolean
  labels?: Partial<UsageMeterLabels>
  className?: string
}

const formatters = new Map<string, Intl.NumberFormat>()
function numberFormat(locale: string | undefined) {
  const key = locale ?? ''
  let formatter = formatters.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale)
    formatters.set(key, formatter)
  }
  return formatter
}

const toneText: Record<Exclude<UsageState, 'unlimited'>, string> = {
  normal: 'text-primary',
  warning: 'text-(--warning,#f59e0b)',
  over: 'text-destructive',
}
const toneBg: Record<Exclude<UsageState, 'unlimited'>, string> = {
  normal: 'bg-primary',
  warning: 'bg-(--warning,#f59e0b)',
  over: 'bg-destructive',
}
const barHeight = { sm: 'h-1.5', default: 'h-2', lg: 'h-3' }
const ringSize = { sm: 'size-10', default: 'size-14', lg: 'size-20' }

export function UsageMeter({
  label,
  used,
  limit,
  unit,
  warnAt = 0.8,
  format: formatProp,
  locale,
  variant = 'bar',
  display = 'fraction',
  size = 'default',
  segments: segmentCount,
  breakdown,
  icon,
  description,
  action,
  showStatus = true,
  labels: labelsProp,
  className,
}: UsageMeterProps) {
  const labels = { ...defaultUsageMeterLabels, ...labelsProp }
  const format = formatProp ?? ((n: number) => numberFormat(locale).format(n))
  const labelId = React.useId()
  const suffix = unit ? ` ${unit}` : ''
  const small = size === 'sm'

  const unlimited = limit <= 0
  const ratio = unlimited ? 0 : used / limit
  const state: UsageState = unlimited
    ? 'unlimited'
    : ratio > 1
      ? 'over'
      : ratio >= warnAt
        ? 'warning'
        : 'normal'
  const percent = Math.min(100, Math.round(ratio * 100))
  const valueText = unlimited
    ? `${format(used)}${suffix}`
    : `${labels.of(format(used), format(limit))}${suffix}`

  const numbers =
    display === 'none'
      ? null
      : unlimited
        ? `${format(used)}${suffix}`
        : display === 'percent'
          ? `${Math.round(ratio * 100)}%`
          : display === 'remaining'
            ? labels.remaining(`${format(Math.max(0, limit - used))}${suffix}`)
            : `${format(used)} / ${format(limit)}${suffix}`

  const actionNode = typeof action === 'function' ? action(state) : action
  const tone = state === 'unlimited' ? 'normal' : state

  const status =
    showStatus && state === 'warning' ? (
      <p className="text-muted-foreground text-xs">{labels.nearLimit}</p>
    ) : showStatus && state === 'over' ? (
      <p className="text-destructive text-xs">
        {labels.overLimit(`${format(used - limit)}${suffix}`)}
      </p>
    ) : null

  const meterProps = {
    role: 'meter',
    'aria-labelledby': labelId,
    'aria-valuemin': 0,
    'aria-valuemax': 100,
    'aria-valuenow': percent,
    'aria-valuetext': valueText,
  } as const

  const labelBlock = (
    <div className="flex min-w-0 items-center gap-2">
      {icon && (
        <span className="text-muted-foreground shrink-0 [&_svg:not([class*='size-'])]:size-4">
          {icon}
        </span>
      )}
      <div className="grid min-w-0">
        <span id={labelId} className="truncate font-medium">
          {label}
        </span>
        {description && (
          <span className="text-muted-foreground truncate text-xs">{description}</span>
        )}
      </div>
    </div>
  )
  const numbersNode = numbers && (
    <span className="text-muted-foreground shrink-0 tabular-nums">{numbers}</span>
  )

  // The bar: a shadcn Progress, or a stacked meter for a breakdown.
  const bar = breakdown ? (
    <div
      {...meterProps}
      className={cn('bg-muted flex w-full gap-0.5 overflow-hidden rounded-full', barHeight[size])}
    >
      {breakdown.map((part, i) => (
        <div
          key={i}
          data-part
          className="h-full shrink-0 bg-(--part-color)"
          style={
            {
              width: `${(Math.max(0, part.value) / Math.max(limit, used)) * 100}%`,
              '--part-color': part.color ?? `var(--chart-${(i % 5) + 1}, var(--primary))`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  ) : (
    <Progress
      value={percent}
      aria-valuenow={percent}
      aria-valuetext={valueText}
      aria-labelledby={labelId}
      className={cn(
        barHeight[size],
        state === 'warning' &&
          'bg-(--warning,#f59e0b)/20 [&>[data-slot=progress-indicator]]:bg-(--warning,#f59e0b)',
        state === 'over' && 'bg-destructive/20 [&>[data-slot=progress-indicator]]:bg-destructive',
      )}
    />
  )

  const legend = breakdown && (
    <ul
      aria-label={typeof label === 'string' ? labels.breakdown(label) : undefined}
      className="flex flex-wrap gap-x-4 gap-y-1 text-xs"
    >
      {breakdown.map((part, i) => (
        <li key={i} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="size-2 rounded-full bg-(--part-color)"
            style={
              {
                '--part-color': part.color ?? `var(--chart-${(i % 5) + 1}, var(--primary))`,
              } as React.CSSProperties
            }
          />
          <span>{part.label}</span>
          <span className="text-muted-foreground tabular-nums">
            {format(part.value)}
            {suffix}
          </span>
        </li>
      ))}
    </ul>
  )

  const root = (content: React.ReactNode, layout?: string) => (
    <div
      data-slot="usage-meter"
      data-state={state}
      data-variant={variant}
      data-size={size}
      className={cn(small ? 'text-xs' : 'text-sm', layout ?? 'space-y-2', className)}
    >
      {content}
    </div>
  )

  if (unlimited) {
    return root(
      <div className="flex items-center justify-between gap-4">
        {labelBlock}
        <div className="flex items-center gap-2">
          {numbersNode}
          {actionNode}
        </div>
      </div>,
    )
  }

  if (variant === 'ring') {
    return root(
      <>
        <div {...meterProps} className={cn('relative shrink-0', ringSize[size])}>
          <svg viewBox="0 0 36 36" aria-hidden className="size-full -rotate-90">
            <circle
              cx="18"
              cy="18"
              r="15.9155"
              fill="none"
              strokeWidth="3.5"
              className="stroke-muted"
            />
            <circle
              cx="18"
              cy="18"
              r="15.9155"
              fill="none"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={`${percent} 100`}
              className={cn('stroke-current transition-[stroke-dasharray]', toneText[tone])}
            />
          </svg>
          <span
            aria-hidden
            className={cn(
              'absolute inset-0 flex items-center justify-center font-semibold tabular-nums',
              size === 'lg' ? 'text-base' : size === 'sm' ? 'text-[10px]' : 'text-xs',
            )}
          >
            {Math.round(ratio * 100)}%
          </span>
        </div>
        <div className="grid min-w-0 flex-1 gap-0.5">
          {labelBlock}
          {numbers && display !== 'percent' && numbersNode}
          {status}
        </div>
        {actionNode}
      </>,
      'flex items-center gap-3',
    )
  }

  if (variant === 'inline') {
    return root(
      <>
        <div className="flex items-center gap-3">
          <div className="max-w-[40%] shrink-0">{labelBlock}</div>
          <div className="min-w-12 flex-1">{bar}</div>
          {numbersNode}
          {actionNode}
        </div>
        {legend}
        {status}
      </>,
      'space-y-1',
    )
  }

  const header = (
    <div className="flex items-center justify-between gap-4">
      {labelBlock}
      <div className="flex items-center gap-2">
        {numbersNode}
        {actionNode}
      </div>
    </div>
  )

  if (variant === 'segments') {
    const count = segmentCount ?? (Number.isInteger(limit) && limit <= 20 ? limit : 10)
    const filled = (used * count) / limit
    return root(
      <>
        {header}
        <div {...meterProps} className={cn('flex w-full', small ? 'gap-0.5' : 'gap-1')}>
          {Array.from({ length: count }, (_, i) => {
            const fill = Math.min(1, Math.max(0, filled - i))
            return (
              <div
                key={i}
                data-segment={fill >= 1 ? 'filled' : fill > 0 ? 'partial' : 'empty'}
                className={cn(
                  'relative flex-1 overflow-hidden rounded-sm',
                  barHeight[size],
                  state === 'over'
                    ? 'bg-destructive/20'
                    : state === 'warning'
                      ? 'bg-(--warning,#f59e0b)/20'
                      : 'bg-primary/20',
                )}
              >
                <div
                  className={cn('absolute inset-y-0 start-0', toneBg[tone])}
                  style={{ width: `${fill * 100}%` }}
                />
              </div>
            )
          })}
        </div>
        {status}
      </>,
    )
  }

  return root(
    <>
      {header}
      {bar}
      {legend}
      {status}
    </>,
  )
}
