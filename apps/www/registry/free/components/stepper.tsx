import { CheckIcon } from 'lucide-react'
import * as React from 'react'
import { cn } from 'cn'

export type StepperProps = {
  steps: readonly { id: string; label: React.ReactNode }[]
  /** Id of the step in progress. Earlier steps show as done. */
  current: string
  /** Marks every step done and none current. */
  complete?: boolean
  'aria-label'?: string
  className?: string
}

export function Stepper({
  steps,
  current,
  complete = false,
  'aria-label': ariaLabel = 'Progress',
  className,
}: StepperProps) {
  const currentIndex = steps.findIndex((s) => s.id === current)
  return (
    <ol className={cn('flex items-center gap-2 text-sm', className)} aria-label={ariaLabel}>
      {steps.map((s, i) => {
        const done = i < currentIndex || complete
        const active = i === currentIndex && !complete
        return (
          <li
            key={s.id}
            aria-current={active ? 'step' : undefined}
            className="flex items-center gap-2"
          >
            {i > 0 && (
              <span
                aria-hidden
                className={cn(
                  'h-px w-4 sm:w-8',
                  complete || i <= currentIndex ? 'bg-primary' : 'bg-border',
                )}
              />
            )}
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium tabular-nums transition-colors',
                done && 'border-primary bg-primary text-primary-foreground',
                active && 'border-primary text-primary',
                !done && !active && 'text-muted-foreground',
              )}
            >
              {done ? <CheckIcon className="size-3.5" /> : i + 1}
            </span>
            <span
              className={cn(
                'hidden sm:inline',
                active ? 'text-foreground font-medium' : 'text-muted-foreground',
              )}
            >
              {s.label}
            </span>
            {active && <span className="sr-only sm:hidden">{s.label}</span>}
          </li>
        )
      })}
    </ol>
  )
}
