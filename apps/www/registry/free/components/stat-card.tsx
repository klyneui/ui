import * as React from 'react'
import { cn } from 'cn'
import { ArrowDownRightIcon, ArrowUpRightIcon, MinusIcon } from 'lucide-react'

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

export type Trend = 'up' | 'down' | 'flat'
export type Tone = 'positive' | 'negative' | 'neutral'

export interface StatCardLabels {
  /** Screen-reader text for the delta, e.g. "Up 12% vs last month". */
  trend: (trend: Trend, amount: string, deltaLabel?: string) => string
  /** The sparkline's accessible name. Values come formatted. */
  sparkline: (count: number, first: string, last: string) => string
  /** Shown when `value` is null. */
  empty: string
}

export const defaultStatCardLabels: StatCardLabels = {
  trend: (trend, amount, deltaLabel) => {
    const text = trend === 'flat' ? 'No change' : `${trend === 'up' ? 'Up' : 'Down'} ${amount}`
    return deltaLabel ? `${text} ${deltaLabel}` : text
  },
  sparkline: (count, first, last) => `Trend over ${count} points, from ${first} to ${last}`,
  empty: '—',
}

export type StatFormat = Intl.NumberFormatOptions | ((value: number) => string)

const formatters = new Map<string, Intl.NumberFormat>()
function numberFormat(locale: string, options: Intl.NumberFormatOptions = {}) {
  const key = `${locale}|${JSON.stringify(options)}`
  let formatter = formatters.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, options)
    formatters.set(key, formatter)
  }
  return formatter
}

function formatStat(value: number, format: StatFormat | undefined, locale: string) {
  return typeof format === 'function' ? format(value) : numberFormat(locale, format).format(value)
}

// ---------------------------------------------------------------------------
// Sparkline
// ---------------------------------------------------------------------------

const W = 100
const H = 32
const PAD = 2

export interface SparklineProps extends Omit<React.ComponentProps<'svg'>, 'children'> {
  data: number[]
  variant?: 'line' | 'area' | 'bar'
  /** Formats the first and last values in the accessible name. */
  formatValue?: (value: number) => string
  /** The accessible name. Default "Trend over 8 points, from 10 to 18". */
  label?: string
  labels?: Pick<Partial<StatCardLabels>, 'sparkline'>
  strokeWidth?: number
}

/** A tiny chart of a series. Colour follows `currentColor`, so set it with a text class. */
export function Sparkline({
  data,
  variant = 'line',
  formatValue = (value) => numberFormat('en-US').format(value),
  label,
  labels,
  strokeWidth = 2,
  className,
  ...props
}: SparklineProps) {
  if (data.length === 0) return null
  const min = Math.min(...data)
  const max = Math.max(...data)
  const name =
    label ??
    (labels?.sparkline ?? defaultStatCardLabels.sparkline)(
      data.length,
      formatValue(data[0]),
      formatValue(data[data.length - 1]),
    )

  let shapes: React.ReactNode
  if (variant === 'bar') {
    const base = Math.min(0, min)
    const range = max - base || 1
    const slot = W / data.length
    shapes = data.map((value, i) => {
      const height = Math.max(1, ((value - base) / range) * (H - PAD))
      return (
        <rect
          key={i}
          x={i * slot + slot * 0.15}
          y={H - height}
          width={slot * 0.7}
          height={height}
          rx={0.75}
          fill="currentColor"
        />
      )
    })
  } else {
    const range = max - min
    const y = (value: number) =>
      range === 0 ? H / 2 : H - PAD - ((value - min) / range) * (H - PAD * 2)
    const points =
      data.length === 1
        ? [
            [0, y(data[0])],
            [W, y(data[0])],
          ]
        : data.map((value, i) => [(i / (data.length - 1)) * W, y(value)])
    const line = points
      .map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(2)},${py.toFixed(2)}`)
      .join(' ')
    shapes = (
      <>
        {variant === 'area' && (
          <path
            d={`${line} L${W},${H} L0,${H} Z`}
            fill="currentColor"
            fillOpacity={0.15}
            stroke="none"
          />
        )}
        <path
          d={line}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </>
    )
  }

  return (
    <svg
      data-slot="sparkline"
      data-variant={variant}
      role="img"
      aria-label={name}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className={cn('h-8 w-full overflow-visible', className)}
      {...props}
    >
      {shapes}
    </svg>
  )
}

// ---------------------------------------------------------------------------
// StatCard
// ---------------------------------------------------------------------------

const toneClass: Record<Tone, string> = {
  positive: 'text-primary',
  negative: 'text-destructive',
  neutral: 'text-muted-foreground',
}
const toneBadgeClass: Record<Tone, string> = {
  positive: 'bg-primary/10',
  negative: 'bg-destructive/10',
  neutral: 'bg-muted',
}
const trendIcon: Record<Trend, typeof MinusIcon> = {
  up: ArrowUpRightIcon,
  down: ArrowDownRightIcon,
  flat: MinusIcon,
}

export interface StatCardProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  label: React.ReactNode
  value: number | string | null
  /** Intl options (currency, percent, compact…) or a function. Ignored for string values. */
  format?: StatFormat
  /** Default 'en-US', so the server and browser render the same text. */
  locale?: string
  /** Change since the last period: a fraction for `percent` (0.12 = 12%), an amount for `number`. */
  delta?: number
  /** Work out `delta` as a percent change from this value instead. */
  previousValue?: number
  /** `percent` (default), `number` (uses `format` when it's Intl options) or a function. */
  deltaFormat?: 'percent' | 'number' | ((delta: number) => string)
  /** Which direction is good news. Default 'up'; 'down' for churn, costs, errors. */
  goodDirection?: 'up' | 'down'
  /** Text after the delta, e.g. "vs last month". */
  deltaLabel?: string
  /** `text` (default) or a tinted `badge`. */
  deltaVariant?: 'text' | 'badge'
  sparkline?: number[]
  sparklineVariant?: 'line' | 'area' | 'bar'
  icon?: React.ReactNode
  description?: React.ReactNode
  footer?: React.ReactNode
  loading?: boolean
  size?: 'sm' | 'default'
  variant?: 'default' | 'muted'
  labels?: Partial<StatCardLabels>
}

/** A KPI: label, big number, change since last period and an optional sparkline. */
export function StatCard({
  label,
  value,
  format,
  locale = 'en-US',
  delta: deltaProp,
  previousValue,
  deltaFormat = 'percent',
  goodDirection = 'up',
  deltaLabel,
  deltaVariant = 'text',
  sparkline,
  sparklineVariant = 'line',
  icon,
  description,
  footer,
  loading = false,
  size = 'default',
  variant = 'default',
  labels: labelsProp,
  className,
  ...props
}: StatCardProps) {
  const labels = { ...defaultStatCardLabels, ...labelsProp }
  const small = size === 'sm'

  const delta =
    deltaProp ??
    (previousValue !== undefined && typeof value === 'number' && previousValue !== 0
      ? (value - previousValue) / Math.abs(previousValue)
      : undefined)
  const usePercent = deltaProp === undefined || deltaFormat === 'percent'

  const formatDelta = (amount: number, sign: boolean) => {
    if (typeof deltaFormat === 'function' && deltaProp !== undefined) return deltaFormat(amount)
    const signDisplay = sign ? 'exceptZero' : 'auto'
    if (usePercent || typeof deltaFormat === 'function') {
      return numberFormat(locale, {
        style: 'percent',
        maximumFractionDigits: 1,
        signDisplay,
      }).format(amount)
    }
    if (typeof format === 'function') return `${sign && amount > 0 ? '+' : ''}${format(amount)}`
    return numberFormat(locale, { ...format, signDisplay }).format(amount)
  }

  const trend: Trend | undefined =
    delta === undefined ? undefined : delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat'
  const tone: Tone | undefined =
    trend === undefined
      ? undefined
      : trend === 'flat'
        ? 'neutral'
        : (trend === 'up') === (goodDirection === 'up')
          ? 'positive'
          : 'negative'

  const valueText =
    value === null
      ? labels.empty
      : typeof value === 'number'
        ? formatStat(value, format, locale)
        : value
  const TrendIcon = trend ? trendIcon[trend] : null

  return (
    <Card
      data-slot="stat-card"
      data-size={size}
      data-variant={variant}
      aria-busy={loading || undefined}
      className={cn(
        small ? 'gap-2 py-4' : 'gap-3',
        variant === 'muted' && 'bg-muted/50 shadow-none',
        className,
      )}
      {...props}
    >
      <CardHeader className={cn(small && 'px-4')}>
        <CardDescription className="font-medium">{label}</CardDescription>
        {icon && (
          <CardAction className="text-muted-foreground [&_svg:not([class*='size-'])]:size-4">
            {icon}
          </CardAction>
        )}
      </CardHeader>
      <CardContent className={cn('grid gap-1.5', small && 'px-4')}>
        {loading ? (
          <>
            <Skeleton className={small ? 'h-7 w-20' : 'h-9 w-28'} />
            {delta !== undefined && <Skeleton className="h-4 w-24" />}
            {sparkline && <Skeleton className="mt-1 h-8 w-full" />}
          </>
        ) : (
          <>
            <div
              data-slot="stat-card-value"
              className={cn(
                'font-semibold tracking-tight tabular-nums',
                small ? 'text-2xl' : 'text-3xl',
                value === null && 'text-muted-foreground',
              )}
            >
              {valueText}
            </div>
            {trend && tone && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span
                  data-slot="stat-card-delta"
                  data-trend={trend}
                  data-tone={tone}
                  className={cn(
                    'inline-flex items-center gap-0.5 font-medium tabular-nums',
                    toneClass[tone],
                    deltaVariant === 'badge' &&
                      cn('rounded-full px-1.5 py-0.5', toneBadgeClass[tone]),
                  )}
                >
                  <span className="sr-only">
                    {labels.trend(trend, formatDelta(Math.abs(delta!), false), deltaLabel)}
                  </span>
                  <span aria-hidden className="inline-flex items-center gap-0.5">
                    {TrendIcon && <TrendIcon className="size-3.5" />}
                    {formatDelta(delta!, true)}
                  </span>
                </span>
                {deltaLabel && (
                  <span aria-hidden className="text-muted-foreground">
                    {deltaLabel}
                  </span>
                )}
              </div>
            )}
            {description && <div className="text-muted-foreground text-xs">{description}</div>}
            {sparkline && sparkline.length > 0 && (
              <Sparkline
                data={sparkline}
                variant={sparklineVariant}
                formatValue={(v) => formatStat(v, format, locale)}
                labels={labels}
                className={cn('mt-1', tone ? toneClass[tone] : 'text-primary', small && 'h-6')}
              />
            )}
          </>
        )}
      </CardContent>
      {footer && (
        <CardFooter className={cn('text-muted-foreground text-xs', small && 'px-4')}>
          {footer}
        </CardFooter>
      )}
    </Card>
  )
}
