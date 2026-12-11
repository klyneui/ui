'use client'

import * as React from 'react'
import { cn } from 'cn'
import { Loader2Icon } from 'lucide-react'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Input } from '@/components/ui/input'

export interface ConfirmDialogLabels {
  /** The label of the type-to-confirm field. */
  typeToConfirm: (text: string) => string
  /** The confirm button's text while `onConfirm` runs. */
  pending: string
  /** Shown when `onConfirm` fails without an Error message. */
  error: string
}

export const defaultConfirmDialogLabels: ConfirmDialogLabels = {
  typeToConfirm: (text) => `Type ${text} to confirm`,
  pending: 'Working…',
  error: 'Something went wrong. Try again.',
}

export interface ConfirmOptions {
  title: React.ReactNode
  description?: React.ReactNode
  /** Extra content between the description and the buttons. */
  children?: React.ReactNode
  /** Shown beside the title, e.g. a warning icon. */
  icon?: React.ReactNode
  confirmLabel?: React.ReactNode
  cancelLabel?: React.ReactNode
  /** 'destructive' colours the confirm button as dangerous. Default 'default'. */
  variant?: 'default' | 'destructive'
  /** The person must type this (e.g. "DELETE" or the project name) before confirming. */
  confirmText?: string
  /** Default true. */
  caseSensitive?: boolean
  /** May return a promise: the dialog shows a pending state and stays open until it settles. */
  onConfirm?: () => void | Promise<void>
  onCancel?: () => void
  size?: 'default' | 'sm'
  labels?: Partial<ConfirmDialogLabels>
  className?: string
}

export interface ConfirmDialogProps extends ConfirmOptions {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** The element that opens the dialog, e.g. a Button. */
  trigger?: React.ReactNode
}

/** A confirmation dialog: optional type-to-confirm, async confirm with pending and error states. */
export function ConfirmDialog({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  trigger,
  title,
  description,
  children,
  icon,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'default',
  confirmText,
  caseSensitive = true,
  onConfirm,
  onCancel,
  size = 'default',
  labels: labelsProp,
  className,
}: ConfirmDialogProps) {
  const labels = { ...defaultConfirmDialogLabels, ...labelsProp }
  const [openState, setOpenState] = React.useState(defaultOpen)
  const open = openProp ?? openState
  const [typed, setTyped] = React.useState('')
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string>()
  const inputId = React.useId()

  function setOpen(next: boolean) {
    if (openProp === undefined) setOpenState(next)
    onOpenChange?.(next)
    if (!next) {
      setTyped('')
      setError(undefined)
    }
  }

  const matches =
    confirmText === undefined ||
    (caseSensitive
      ? typed.trim() === confirmText
      : typed.trim().toLowerCase() === confirmText.toLowerCase())

  async function confirm(event: React.MouseEvent) {
    // Stay open while the work runs; close when it's done.
    event.preventDefault()
    if (!matches || pending) return
    setError(undefined)
    setPending(true)
    try {
      await onConfirm?.()
      setPending(false)
      setOpen(false)
    } catch (caught) {
      setPending(false)
      setError(caught instanceof Error && caught.message ? caught.message : labels.error)
    }
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return
        if (!next) onCancel?.()
        setOpen(next)
      }}
    >
      {trigger && <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>}
      <AlertDialogContent
        size={size}
        className={className}
        onEscapeKeyDown={(event) => pending && event.preventDefault()}
      >
        <AlertDialogHeader>
          {icon && (
            <AlertDialogMedia
              className={cn(variant === 'destructive' && 'bg-destructive/10 text-destructive')}
            >
              {icon}
            </AlertDialogMedia>
          )}
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
        </AlertDialogHeader>
        {children}
        {confirmText !== undefined && (
          <div className="flex flex-col gap-2">
            <label htmlFor={inputId} className="text-sm">
              {labels.typeToConfirm(confirmText)}
            </label>
            <Input
              id={inputId}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              disabled={pending}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && matches) {
                  void confirm(event as unknown as React.MouseEvent)
                }
              }}
            />
          </div>
        )}
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            variant={variant === 'destructive' ? 'destructive' : 'default'}
            disabled={!matches || pending}
            onClick={confirm}
          >
            {pending ? (
              <>
                <Loader2Icon aria-hidden="true" className="animate-spin" />
                {labels.pending}
              </>
            ) : (
              confirmLabel
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/**
 * Ask for confirmation from code: `if (await confirm({ title: 'Delete?' })) …`.
 * Render the returned dialog element once, anywhere in the component.
 */
export function useConfirm(): [
  confirm: (options: ConfirmOptions) => Promise<boolean>,
  dialog: React.ReactNode,
] {
  const [request, setRequest] = React.useState<{
    options: ConfirmOptions
    resolve: (ok: boolean) => void
  }>()
  const [open, setOpen] = React.useState(false)

  const confirm = React.useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setRequest({ options, resolve })
        setOpen(true)
      }),
    [],
  )

  // The options stay after closing, so the dialog keeps its text while it animates out.
  const dialog = request ? (
    <ConfirmDialog
      {...request.options}
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) request.resolve(false)
      }}
      onConfirm={async () => {
        await request.options.onConfirm?.()
        request.resolve(true)
      }}
    />
  ) : null

  return [confirm, dialog]
}
