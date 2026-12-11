import { cn } from 'cn'
import type * as React from 'react'

/** Statuses with a built-in colour. */
export type BuiltInStatus = 'online' | 'offline' | 'syncing' | 'failed' | 'warning'

/** A built-in status or any other name ("in-review", "paused"). */
// `string & {}` keeps editor autocomplete for the built-in names.
export type Status = BuiltInStatus | (string & {})

export type StatusDotProps = {
  status: Status
  /** Text next to the dot. Default: the status name, capitalised, dashes and underscores as spaces. */
  label?: React.ReactNode
  /**
   * Any CSS colour for the dot: `var(--chart-2)`, `oklch(...)`, `#7c3aed`. Overrides the built-in
   * colour; a custom status without one is muted.
   */
  color?: string
  /** Keep the label for screen readers only. */
  hideLabel?: boolean
  /** Pulse the dot. Default: true for `syncing`, false otherwise. */
  pulse?: boolean
  className?: string
}

const dotColour: Record<BuiltInStatus, string> = {
  online: 'bg-primary',
  offline: 'bg-muted-foreground',
  syncing: 'bg-primary',
  failed: 'bg-destructive',
  warning: 'bg-(--warning,#f59e0b)',
}

function defaultLabel(status: string) {
  const words = status.replace(/[-_]+/g, ' ').trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export function StatusDot({
  status,
  label = defaultLabel(status),
  color,
  hideLabel = false,
  pulse = status === 'syncing',
  className,
}: StatusDotProps) {
  // Own keys only, so a status named "toString" isn't mistaken for a built-in one.
  const builtIn = Object.prototype.hasOwnProperty.call(dotColour, status)
    ? dotColour[status as BuiltInStatus]
    : undefined
  return (
    <span className={cn('inline-flex items-center gap-2 text-sm', className)}>
      <span
        aria-hidden="true"
        className={cn(
          'size-2 shrink-0 rounded-full',
          !color && (builtIn ?? 'bg-muted-foreground'),
          pulse && 'motion-safe:animate-pulse',
        )}
        style={color ? { backgroundColor: color } : undefined}
      />
      <span className={cn(hideLabel && 'sr-only')}>{label}</span>
    </span>
  )
}
