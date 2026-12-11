'use client'

import * as React from 'react'
import { cn } from 'cn'
import { XIcon } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'

export interface UndoToastLabels {
  dismiss: string
  /** The number countdown, e.g. "5s". */
  seconds: (seconds: number) => string
}

export const defaultUndoToastLabels: UndoToastLabels = {
  dismiss: 'Dismiss',
  seconds: (seconds) => `${seconds}s`,
}

export interface UndoToastOptions {
  message: React.ReactNode
  description?: React.ReactNode
  /** Runs when Undo is pressed (or Ctrl/Cmd+Z). */
  onUndo: () => void
  /** Runs when the time runs out or the toast is dismissed without undo: do the real work here. */
  onCommit?: () => void
  /** Milliseconds before it commits. Default 5000. */
  duration?: number
  undoLabel?: React.ReactNode
  /** How the time left shows. Default 'bar'. */
  countdown?: 'bar' | 'number' | 'none'
  /** Ctrl+Z / Cmd+Z undoes the newest undo toast (not while typing in a field). Default true. */
  shortcut?: boolean
  icon?: React.ReactNode
  /** Replaces the toast with this id, e.g. to merge repeated deletes into one. */
  id?: string | number
  /** For apps with more than one Toaster. */
  toasterId?: string
  labels?: Partial<UndoToastLabels>
  className?: string
}

// Ctrl+Z goes to the newest toast only.
const shortcutStack: Array<() => void> = []

function isEditable(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.isContentEditable ||
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT'
  )
}

export interface UndoToastContentProps extends Omit<
  UndoToastOptions,
  'onUndo' | 'onCommit' | 'id' | 'toasterId'
> {
  /** Called once: true for undo, false for commit (time out or dismiss). */
  onSettle: (undo: boolean) => void
}

/** The toast's body. `undoToast()` renders it in Sonner; use it directly in your own toasts. */
export function UndoToastContent({
  message,
  description,
  onSettle,
  duration = 5000,
  undoLabel = 'Undo',
  countdown = 'bar',
  shortcut = true,
  icon,
  labels: labelsProp,
  className,
}: UndoToastContentProps) {
  const labels = { ...defaultUndoToastLabels, ...labelsProp }
  const [remaining, setRemaining] = React.useState(duration)
  const [hovered, setHovered] = React.useState(false)
  const [focused, setFocused] = React.useState(false)
  const paused = hovered || focused

  const settle = React.useEffectEvent((undo: boolean) => onSettle(undo))

  React.useEffect(() => {
    if (paused) return
    let last = Date.now()
    const timer = setInterval(() => {
      const now = Date.now()
      const elapsed = now - last
      last = now
      setRemaining((left) => Math.max(0, left - elapsed))
    }, 100)
    return () => clearInterval(timer)
  }, [paused])

  React.useEffect(() => {
    if (remaining <= 0) settle(false)
  }, [remaining])

  React.useEffect(() => {
    if (!shortcut) return
    const undo = () => settle(true)
    shortcutStack.push(undo)
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.key.toLowerCase() !== 'z')
        return
      if (isEditable(event.target) || shortcutStack[shortcutStack.length - 1] !== undo) return
      event.preventDefault()
      undo()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      shortcutStack.splice(shortcutStack.indexOf(undo), 1)
    }
  }, [shortcut])

  return (
    <div
      data-undo-toast=""
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false)
      }}
      className={cn(
        'bg-popover text-popover-foreground relative flex w-full items-center gap-3 overflow-hidden rounded-md border p-3 pe-2 text-sm shadow-lg sm:w-(--width)',
        className,
      )}
    >
      {icon && (
        <span aria-hidden="true" className="text-muted-foreground shrink-0 [&_svg]:size-4">
          {icon}
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-medium">{message}</span>
        {description && <span className="text-muted-foreground text-xs">{description}</span>}
      </div>
      {countdown === 'number' && (
        <span
          data-undo-countdown="number"
          className="text-muted-foreground shrink-0 text-xs tabular-nums"
        >
          {labels.seconds(Math.ceil(remaining / 1000))}
        </span>
      )}
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="shrink-0"
        onClick={() => settle(true)}
      >
        {undoLabel}
      </Button>
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        aria-label={labels.dismiss}
        className="text-muted-foreground size-7 shrink-0"
        onClick={() => settle(false)}
      >
        <XIcon />
      </Button>
      {countdown === 'bar' && (
        <span
          aria-hidden="true"
          data-undo-countdown="bar"
          className="bg-primary/60 absolute inset-x-0 bottom-0 h-0.5 origin-left transition-transform duration-100 ease-linear rtl:origin-right"
          style={{ transform: `scaleX(${remaining / duration})` }}
        />
      )}
    </div>
  )
}

/**
 * Shows "Deleted 12 rows · Undo" with a countdown in Sonner. `onCommit` runs when the time runs
 * out or the toast is dismissed; `onUndo` when Undo is pressed. Returns the toast id.
 * Needs a `<Toaster />` from shadcn's Sonner in the app.
 */
export function undoToast({ onUndo, onCommit, id, toasterId, ...content }: UndoToastOptions) {
  let settled = false
  const settle = (undo: boolean) => {
    if (settled) return
    settled = true
    if (undo) onUndo()
    else onCommit?.()
  }
  return toast.custom(
    (toastId) => (
      <UndoToastContent
        {...content}
        onSettle={(undo) => {
          settle(undo)
          toast.dismiss(toastId)
        }}
      />
    ),
    {
      id,
      toasterId,
      // The content runs its own countdown, which pauses on hover and focus.
      duration: Number.POSITIVE_INFINITY,
      // Swiped away or dismissed from code: the change stands.
      onDismiss: () => settle(false),
    },
  )
}
