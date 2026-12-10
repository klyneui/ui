import { cn } from 'cn'
import type * as React from 'react'

export type Status = 'online' | 'offline' | 'syncing' | 'failed' | 'warning'

export type StatusDotProps = {
  status: Status
  /** Text next to the dot. Default: the capitalised status name. */
  label?: React.ReactNode
  /** Keep the label for screen readers only. */
  hideLabel?: boolean
  /** Pulse the dot. Default: true for `syncing`, false otherwise. */
  pulse?: boolean
  className?: string
}

const dotColour: Record<Status, string> = {
  online: 'bg-primary',
  offline: 'bg-muted-foreground',
  syncing: 'bg-primary',
  failed: 'bg-destructive',
  warning: 'bg-(--warning,#f59e0b)',
}

export function StatusDot({
  status,
  label = status.charAt(0).toUpperCase() + status.slice(1),
  hideLabel = false,
  pulse = status === 'syncing',
  className,
}: StatusDotProps) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-sm', className)}>
      <span
        aria-hidden="true"
        className={cn(
          'size-2 shrink-0 rounded-full',
          dotColour[status],
          pulse && 'motion-safe:animate-pulse',
        )}
      />
      <span className={cn(hideLabel && 'sr-only')}>{label}</span>
    </span>
  )
}
