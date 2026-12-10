import { cn } from 'cn'
import * as React from 'react'

import { Progress } from '@/components/ui/progress'

export type UsageMeterProps = {
  label: React.ReactNode
  used: number
  /** The cap. 0 means unlimited: no bar is drawn. */
  limit: number
  /** Shown after the numbers, for example "rows". */
  unit?: string
  /** Fraction of the limit at which the meter warns. Default 0.8. */
  warnAt?: number
  /** Number formatter. Default: `Intl.NumberFormat` in the user's locale. */
  format?: (n: number) => string
  className?: string
}

const defaultFormat = (n: number) => new Intl.NumberFormat().format(n)

export function UsageMeter({
  label,
  used,
  limit,
  unit,
  warnAt = 0.8,
  format = defaultFormat,
  className,
}: UsageMeterProps) {
  const labelId = React.useId()
  const suffix = unit ? ` ${unit}` : ''

  if (limit <= 0) {
    return (
      <div className={cn('space-y-2', className)} data-state="unlimited">
        <div className="flex items-baseline justify-between gap-4 text-sm">
          <span className="font-medium">{label}</span>
          <span className="text-muted-foreground tabular-nums">
            {format(used)}
            {suffix}
          </span>
        </div>
      </div>
    )
  }

  const ratio = used / limit
  const state = ratio > 1 ? 'over' : ratio >= warnAt ? 'warning' : 'normal'
  const percent = Math.min(100, Math.round(ratio * 100))

  return (
    <div className={cn('space-y-2', className)} data-state={state}>
      <div className="flex items-baseline justify-between gap-4 text-sm">
        <span id={labelId} className="font-medium">
          {label}
        </span>
        <span className="text-muted-foreground tabular-nums">
          {format(used)} / {format(limit)}
          {suffix}
        </span>
      </div>
      <Progress
        value={percent}
        aria-valuenow={percent}
        aria-labelledby={labelId}
        className={cn(
          state === 'warning' &&
            'bg-(--warning,#f59e0b)/20 [&>[data-slot=progress-indicator]]:bg-(--warning,#f59e0b)',
          state === 'over' && 'bg-destructive/20 [&>[data-slot=progress-indicator]]:bg-destructive',
        )}
      />
      {state === 'warning' && <p className="text-muted-foreground text-xs">Nearly at your limit</p>}
      {state === 'over' && (
        <p className="text-destructive text-xs">{format(used - limit)} over limit</p>
      )}
    </div>
  )
}
