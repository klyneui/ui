'use client'

import * as React from 'react'
import { cn } from 'cn'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export interface InlineEditProps {
  value: string
  onSave: (next: string) => void | Promise<void>
  validate?: (next: string) => string | undefined
  /** Accessible name of the field, for example "Project name". */
  label: string
  placeholder?: string
  disabled?: boolean
  className?: string
}

export function InlineEdit({
  value,
  onSave,
  validate,
  label,
  placeholder,
  disabled,
  className,
}: InlineEditProps) {
  const [editing, setEditing] = React.useState(false)
  const [draft, setDraft] = React.useState(value)
  const [error, setError] = React.useState<string>()
  const [saving, setSaving] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const displayRef = React.useRef<HTMLButtonElement>(null)
  // Set once the edit has been saved or cancelled, so the blur that follows
  // (the input unmounting) cannot save a second time.
  const finished = React.useRef(false)
  const inFlight = React.useRef(false)
  const session = React.useRef(0)
  // The draft whose save last failed; blur will not retry it, Enter will.
  const failedDraft = React.useRef<string | null>(null)
  const refocusDisplay = React.useRef(false)
  const errorId = React.useId()

  React.useEffect(() => {
    if (editing) inputRef.current?.select()
    else if (refocusDisplay.current) {
      refocusDisplay.current = false
      displayRef.current?.focus()
    }
  }, [editing])

  function start() {
    if (disabled) return
    session.current += 1
    failedDraft.current = null
    finished.current = false
    setDraft(value)
    setError(undefined)
    setEditing(true)
  }

  function cancel() {
    if (inFlight.current) return
    finished.current = true
    refocusDisplay.current = true
    setEditing(false)
    setError(undefined)
  }

  async function commit(viaKeyboard: boolean) {
    if (finished.current || inFlight.current) return
    if (!viaKeyboard && failedDraft.current === draft) return
    if (draft === value) {
      finished.current = true
      refocusDisplay.current = viaKeyboard
      setEditing(false)
      return
    }
    const invalid = validate?.(draft)
    if (invalid) {
      setError(invalid)
      return
    }
    setError(undefined)
    const mine = session.current
    inFlight.current = true
    setSaving(true)
    try {
      await onSave(draft)
      if (mine !== session.current) return
      failedDraft.current = null
      finished.current = true
      refocusDisplay.current = viaKeyboard
      setEditing(false)
    } catch (err) {
      if (mine !== session.current) return
      failedDraft.current = draft
      setError(err instanceof Error && err.message ? err.message : 'Could not save')
    } finally {
      inFlight.current = false
      if (mine === session.current) setSaving(false)
    }
  }

  if (!editing) {
    return (
      <Button
        ref={displayRef}
        type="button"
        variant="ghost"
        disabled={disabled}
        aria-label={`${label}: ${value || placeholder || ''}`}
        onClick={start}
        className={cn('justify-start font-normal', !value && 'text-muted-foreground', className)}
      >
        {value || placeholder}
      </Button>
    )
  }

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <Input
        ref={inputRef}
        autoFocus
        aria-label={label}
        value={draft}
        placeholder={placeholder}
        readOnly={saving}
        aria-busy={saving || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => {
          failedDraft.current = null
          setDraft(e.target.value)
          setError(undefined)
        }}
        onBlur={() => void commit(false)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            if (e.nativeEvent.isComposing) return
            e.preventDefault()
            void commit(true)
          } else if (e.key === 'Escape') {
            e.preventDefault()
            cancel()
          }
        }}
      />
      {error ? (
        <p id={errorId} role="alert" className="text-destructive text-sm">
          {error}
        </p>
      ) : null}
    </div>
  )
}
