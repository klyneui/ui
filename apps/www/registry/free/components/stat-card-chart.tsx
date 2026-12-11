'use client'

import * as React from 'react'
import { cn } from 'cn'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, XAxis } from 'recharts'

import {
  defaultStatCardLabels,
  formatStat,
  StatCard,
  type StatCardProps,
} from '@/components/stat-card'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'

export interface StatCardChartProps extends Omit<
  StatCardProps,
  'sparkline' | 'sparklineVariant' | 'chart'
> {
  /** One object per point, e.g. `{ date: 'Mon', value: 120, previous: 100 }`. */
  data: Record<string, unknown>[]
  /** The key for the x axis and tooltip title. Default 'date'. */
  xKey?: string
  /** The key of the plotted value. Default 'value'. */
  yKey?: string
  /** A second key drawn as a dashed line, e.g. last period. */
  compareKey?: string
  /** `area` (default), `line` or `bar`. */
  chartType?: 'area' | 'line' | 'bar'
  /** Line shape for area and line charts. Default 'monotone'. */
  curve?: 'monotone' | 'linear' | 'step'
  /** Chart height in pixels. Default 96. */
  height?: number
  showXAxis?: boolean
  showGrid?: boolean
  /** Hover tooltip with the formatted values. Default true. */
  showTooltip?: boolean
  /** Default: shown when there is a `compareKey`. */
  showLegend?: boolean
  /** Any CSS colour. Default: follows the change (primary, destructive or muted). */
  color?: string
  /** Legend and tooltip names, e.g. "This month" and "Last month". */
  seriesLabel?: string
  compareLabel?: string
  /** Formats x values on the axis and in the tooltip. */
  formatX?: (x: unknown) => string
  /** The chart's accessible name. Default "Trend over 8 points, from 10 to 18". */
  chartLabel?: string
  /** Animate the series in. Default: on, unless the system asks for reduced motion. */
  animate?: boolean
}

const subscribeMotion = (notify: () => void) => {
  const query = window.matchMedia?.('(prefers-reduced-motion: reduce)')
  query?.addEventListener('change', notify)
  return () => query?.removeEventListener('change', notify)
}

const toneColor = {
  positive: 'var(--primary)',
  negative: 'var(--destructive)',
  neutral: 'var(--muted-foreground)',
}

/** A stat card with a Recharts chart: hover tooltips, an optional comparison series and axis. */
export function StatCardChart({
  data,
  xKey = 'date',
  yKey = 'value',
  compareKey,
  chartType = 'area',
  curve = 'monotone',
  height = 96,
  showXAxis = false,
  showGrid = false,
  showTooltip = true,
  showLegend,
  color,
  seriesLabel,
  compareLabel,
  formatX,
  chartLabel,
  animate: animateProp,
  ...cardProps
}: StatCardChartProps) {
  const reducedMotion = React.useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    () => false,
  )
  const animate = animateProp ?? !reducedMotion
  const { format, locale = 'en-US', goodDirection = 'up', labels } = cardProps
  const gradientId = `stat-fill-${React.useId().replace(/:/g, '')}`

  // The chart's colour follows the change, like the sparkline does.
  const delta =
    cardProps.delta ??
    (cardProps.previousValue !== undefined &&
    typeof cardProps.value === 'number' &&
    cardProps.previousValue !== 0
      ? (cardProps.value - cardProps.previousValue) / Math.abs(cardProps.previousValue)
      : undefined)
  const tone =
    delta === undefined
      ? undefined
      : delta === 0
        ? 'neutral'
        : delta > 0 === (goodDirection === 'up')
          ? 'positive'
          : 'negative'
  const mainColor = color ?? (tone ? toneColor[tone] : 'var(--chart-1, var(--primary))')

  const fmt = (n: number) => formatStat(n, format, locale)
  const values = data.map((d) => Number(d[yKey])).filter(Number.isFinite)
  const name =
    chartLabel ??
    (values.length
      ? (labels?.sparkline ?? defaultStatCardLabels.sparkline)(
          values.length,
          fmt(values[0]),
          fmt(values[values.length - 1]),
        )
      : undefined)

  const config: ChartConfig = {
    [yKey]: {
      label: seriesLabel ?? (typeof cardProps.label === 'string' ? cardProps.label : yKey),
      color: mainColor,
    },
    ...(compareKey
      ? { [compareKey]: { label: compareLabel ?? compareKey, color: 'var(--muted-foreground)' } }
      : {}),
  }
  const legend = showLegend ?? !!compareKey

  const common = (
    <>
      {showGrid && <CartesianGrid vertical={false} />}
      {showXAxis && (
        <XAxis
          dataKey={xKey}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={24}
          tickFormatter={formatX}
        />
      )}
      {showTooltip && (
        <ChartTooltip
          cursor={chartType === 'bar' ? undefined : { strokeDasharray: '3 3' }}
          content={
            <ChartTooltipContent
              labelFormatter={formatX ? (value) => formatX(value) : undefined}
              formatter={(value, key) => (
                <div className="flex w-full items-center justify-between gap-3">
                  <span className="flex items-center gap-1.5">
                    <span
                      className="size-2 shrink-0 rounded-[2px] bg-(--dot)"
                      style={{ '--dot': `var(--color-${key})` } as React.CSSProperties}
                    />
                    <span className="text-muted-foreground">{config[key as string]?.label}</span>
                  </span>
                  <span className="text-foreground font-mono font-medium tabular-nums">
                    {typeof value === 'number' ? fmt(value) : String(value)}
                  </span>
                </div>
              )}
            />
          }
        />
      )}
    </>
  )

  const margin = { top: 4, right: 4, bottom: 0, left: 4 }
  let chart: React.ReactElement
  if (chartType === 'bar') {
    chart = (
      <BarChart data={data} margin={margin} accessibilityLayer>
        {common}
        <Bar
          dataKey={yKey}
          fill={`var(--color-${yKey})`}
          radius={[4, 4, 0, 0]}
          isAnimationActive={animate}
        />
        {compareKey && (
          <Bar
            isAnimationActive={animate}
            dataKey={compareKey}
            fill={`var(--color-${compareKey})`}
            fillOpacity={0.35}
            radius={[4, 4, 0, 0]}
          />
        )}
      </BarChart>
    )
  } else if (chartType === 'line') {
    chart = (
      <LineChart data={data} margin={margin} accessibilityLayer>
        {common}
        <Line
          isAnimationActive={animate}
          dataKey={yKey}
          type={curve}
          stroke={`var(--color-${yKey})`}
          strokeWidth={2}
          dot={false}
        />
        {compareKey && (
          <Line
            isAnimationActive={animate}
            dataKey={compareKey}
            type={curve}
            stroke={`var(--color-${compareKey})`}
            strokeWidth={1.5}
            strokeDasharray="4 4"
            dot={false}
          />
        )}
      </LineChart>
    )
  } else {
    chart = (
      <AreaChart data={data} margin={margin} accessibilityLayer>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={`var(--color-${yKey})`} stopOpacity={0.3} />
            <stop offset="100%" stopColor={`var(--color-${yKey})`} stopOpacity={0} />
          </linearGradient>
        </defs>
        {common}
        <Area
          isAnimationActive={animate}
          dataKey={yKey}
          type={curve}
          stroke={`var(--color-${yKey})`}
          strokeWidth={2}
          fill={`url(#${gradientId})`}
        />
        {compareKey && (
          <Area
            isAnimationActive={animate}
            dataKey={compareKey}
            type={curve}
            stroke={`var(--color-${compareKey})`}
            strokeWidth={1.5}
            strokeDasharray="4 4"
            fill="none"
          />
        )}
      </AreaChart>
    )
  }

  return (
    <StatCard
      {...cardProps}
      chart={
        <div className="mt-2 grid gap-2">
          {legend && (
            // Outside the chart, so it keeps the plot's height and screen readers can read it.
            <ul
              data-slot="stat-card-chart-legend"
              className="flex flex-wrap gap-x-4 gap-y-1 text-xs"
            >
              {[yKey, ...(compareKey ? [compareKey] : [])].map((key, i) => (
                <li key={key} className="text-muted-foreground flex items-center gap-1.5">
                  <span
                    aria-hidden
                    className={cn('w-3 border-t-2 border-(--swatch)', i > 0 && 'border-dashed')}
                    style={
                      {
                        '--swatch': `var(--color-${key}, ${config[key]?.color})`,
                      } as React.CSSProperties
                    }
                  />
                  {config[key]?.label}
                </li>
              ))}
            </ul>
          )}
          <div role="img" aria-label={name} className="-mx-1">
            <ChartContainer
              config={config}
              initialDimension={{ width: 320, height }}
              className="aspect-auto w-full"
              style={{ height }}
            >
              {chart}
            </ChartContainer>
          </div>
        </div>
      }
    />
  )
}
