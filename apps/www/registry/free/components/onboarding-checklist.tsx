'use client'

import * as React from 'react'
import { cn } from 'cn'
import { CheckIcon, ChevronDownIcon, PartyPopperIcon, XIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Progress } from '@/components/ui/progress'

export interface OnboardingStep {
  id: string
  title: React.ReactNode
  description?: React.ReactNode
  done: boolean
  /** A button (`onClick`) or link (`href`) that does the step. */
  action?: { label: string; onClick?: () => void; href?: string }
  /** Shown with an "Optional" tag. Still counts toward progress. */
  optional?: boolean
}

export interface OnboardingChecklistLabels {
  progress: (done: number, total: number) => string
  optional: string
  allDone: string
  allDoneDescription: string
  next: string
  dismiss: string
  hide: string
  show: string
}

export const defaultOnboardingChecklistLabels: OnboardingChecklistLabels = {
  progress: (done, total) => `${done} of ${total} steps done`,
  optional: 'Optional',
  allDone: 'You’re all set',
  allDoneDescription: 'Every step is done.',
  next: 'Next',
  dismiss: 'Dismiss',
  hide: 'Hide steps',
  show: 'Show steps',
}

export interface OnboardingChecklistProps extends Omit<
  React.ComponentProps<'div'>,
  'title' | 'onToggle'
> {
  steps: OnboardingStep[]
  title?: React.ReactNode
  description?: React.ReactNode
  /** `card` (default), `list` (no card chrome) or `compact` (progress and the next step only). */
  variant?: 'card' | 'list' | 'compact'
  /** Let people fold the steps away. */
  collapsible?: boolean
  defaultCollapsed?: boolean
  /** Show a close button; handle it with `onDismiss`. */
  dismissible?: boolean
  onDismiss?: () => void
  /** Leave done steps out of the list. */
  hideCompleted?: boolean
  /** Shown when every step is done, in place of the list. */
  celebration?: React.ReactNode
  /** Mark steps done by hand: adds a checkbox to each step. */
  onToggle?: (id: string, done: boolean) => void
  labels?: Partial<OnboardingChecklistLabels>
}

/** A "3 of 5 steps done" setup checklist with the next step's action at hand. */
export function OnboardingChecklist({
  steps,
  title,
  description,
  variant = 'card',
  collapsible = false,
  defaultCollapsed = false,
  dismissible = false,
  onDismiss,
  hideCompleted = false,
  celebration,
  onToggle,
  labels: labelsProp,
  className,
  ...props
}: OnboardingChecklistProps) {
  const labels = { ...defaultOnboardingChecklistLabels, ...labelsProp }
  const id = React.useId()
  const done = steps.filter((s) => s.done).length
  const percent = steps.length ? Math.round((done / steps.length) * 100) : 0
  const current = steps.find((s) => !s.done)
  const [expandedId, setExpandedId] = React.useState<string | undefined>(undefined)
  const expanded = expandedId ?? current?.id
  const [collapsed, setCollapsed] = React.useState(defaultCollapsed)
  const allDone = steps.length > 0 && done === steps.length

  const actionNode = (step: OnboardingStep) =>
    step.action &&
    (step.action.href ? (
      <Button asChild size="sm" variant={step.done ? 'outline' : 'default'}>
        <a href={step.action.href} onClick={step.action.onClick}>
          {step.action.label}
        </a>
      </Button>
    ) : (
      <Button
        type="button"
        size="sm"
        variant={step.done ? 'outline' : 'default'}
        onClick={step.action.onClick}
      >
        {step.action.label}
      </Button>
    ))

  const statusIcon = (step: OnboardingStep, isCurrent: boolean) => (
    <span
      aria-hidden
      className={cn(
        'flex size-5 shrink-0 items-center justify-center rounded-full border',
        step.done
          ? 'bg-primary border-primary text-primary-foreground'
          : isCurrent
            ? 'border-primary ring-primary/20 ring-4'
            : 'border-muted-foreground/40 border-dashed',
      )}
    >
      {step.done && <CheckIcon className="size-3" strokeWidth={3} />}
    </span>
  )

  const visibleSteps = hideCompleted ? steps.filter((s) => !s.done) : steps

  const list = (
    <ol className="grid gap-1">
      {visibleSteps.map((step) => {
        const isCurrent = step.id === current?.id
        const state = step.done ? 'done' : isCurrent ? 'current' : 'pending'
        const open = expanded === step.id
        const expandable = !!(step.description || step.action)
        const titleId = `${id}-${step.id}`
        const titleNode = (
          <span
            id={titleId}
            className={cn('text-sm font-medium', step.done && 'text-muted-foreground line-through')}
          >
            {step.title}
          </span>
        )
        return (
          <li
            key={step.id}
            data-state={state}
            className={cn('rounded-lg px-2 py-2', open && expandable && 'bg-muted/50')}
          >
            <div className="flex items-center gap-3">
              {onToggle ? (
                <Checkbox
                  checked={step.done}
                  aria-labelledby={titleId}
                  onCheckedChange={(checked) => onToggle(step.id, checked === true)}
                  className="rounded-full"
                />
              ) : (
                statusIcon(step, isCurrent)
              )}
              {expandable ? (
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setExpandedId(open ? '' : step.id)}
                  className="focus-visible:ring-ring/50 flex min-w-0 flex-1 items-center gap-2 rounded-sm text-start outline-none focus-visible:ring-[3px]"
                >
                  {titleNode}
                  {step.optional && <OptionalTag label={labels.optional} />}
                  <ChevronDownIcon
                    aria-hidden
                    className={cn(
                      'text-muted-foreground ms-auto size-4 shrink-0 transition-transform',
                      open && 'rotate-180',
                    )}
                  />
                </button>
              ) : (
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  {titleNode}
                  {step.optional && <OptionalTag label={labels.optional} />}
                </div>
              )}
            </div>
            {open && expandable && (
              <div className="mt-2 grid gap-3 ps-8">
                {step.description && (
                  <p className="text-muted-foreground text-sm">{step.description}</p>
                )}
                {step.action && <div>{actionNode(step)}</div>}
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )

  const celebrationNode = celebration ?? (
    <div className="flex items-center gap-3 py-2">
      <span className="bg-primary/10 text-primary flex size-9 items-center justify-center rounded-full">
        <PartyPopperIcon className="size-4" />
      </span>
      <div>
        <p className="text-sm font-medium">{labels.allDone}</p>
        <p className="text-muted-foreground text-sm">{labels.allDoneDescription}</p>
      </div>
    </div>
  )

  const showBody = !collapsed

  return (
    <div
      data-slot="onboarding-checklist"
      data-variant={variant}
      className={cn(
        'grid gap-4',
        variant !== 'list' && 'bg-card text-card-foreground rounded-xl border p-5 shadow-sm',
        variant === 'compact' && 'gap-3 p-4',
        className,
      )}
      {...props}
    >
      <div className="flex items-start gap-3">
        <div className="grid min-w-0 flex-1 gap-1">
          {title && <h3 className="leading-none font-semibold">{title}</h3>}
          {description && <p className="text-muted-foreground text-sm">{description}</p>}
        </div>
        {collapsible && variant !== 'compact' && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-expanded={!collapsed}
            aria-label={collapsed ? labels.show : labels.hide}
            onClick={() => setCollapsed(!collapsed)}
          >
            <ChevronDownIcon className={cn('transition-transform', !collapsed && 'rotate-180')} />
          </Button>
        )}
        {dismissible && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={labels.dismiss}
            onClick={onDismiss}
          >
            <XIcon />
          </Button>
        )}
      </div>
      <div className="grid gap-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">{labels.progress(done, steps.length)}</span>
          <span className="font-medium tabular-nums">{percent}%</span>
        </div>
        <Progress
          value={percent}
          aria-valuenow={percent}
          aria-label={labels.progress(done, steps.length)}
          className="h-1.5"
        />
      </div>
      {allDone
        ? celebrationNode
        : variant === 'compact'
          ? current && (
              <div
                data-slot="onboarding-next"
                className="bg-muted/50 flex items-center gap-3 rounded-lg px-3 py-2"
              >
                <div className="grid min-w-0 flex-1">
                  <span className="text-muted-foreground text-xs">{labels.next}</span>
                  <span className="truncate text-sm font-medium">{current.title}</span>
                </div>
                {actionNode(current)}
              </div>
            )
          : showBody && list}
    </div>
  )
}

function OptionalTag({ label }: { label: string }) {
  return (
    <span className="text-muted-foreground inline-flex h-5 shrink-0 items-center rounded-full border px-2 text-[11px] leading-none font-medium">
      {label}
    </span>
  )
}
