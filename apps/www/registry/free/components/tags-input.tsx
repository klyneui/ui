'use client'

import * as React from 'react'
import { cn } from 'cn'
import { X } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'

export interface TagsInputProps {
  value: string[]
  onChange: (next: string[]) => void
  /** Accessible name of the field, for example "Invite by email". */
  label: string
  placeholder?: string
  /** Return a message to reject a tag. */
  validate?: (tag: string) => string | undefined
  max?: number
  allowDuplicates?: boolean
  /** Typing or pasting one of these adds a tag. Pasted text also splits on new lines. */
  separators?: string[]
  className?: string
}

const DEFAULT_SEPARATORS = [',', '\n', '\t', ';']

export function TagsInput({
  value,
  onChange,
  label,
  placeholder,
  validate,
  max,
  allowDuplicates = false,
  separators = DEFAULT_SEPARATORS,
  className,
}: TagsInputProps) {
  const [draft, setDraft] = React.useState('')
  const [message, setMessage] = React.useState<string>()
  const inputRef = React.useRef<HTMLInputElement>(null)
  const removeRefs = React.useRef<(HTMLButtonElement | null)[]>([])
  const labelId = React.useId()
  const messageId = React.useId()

  function split(text: string, includeNewlines: boolean) {
    const seps = includeNewlines ? [...separators, '\n', '\r'] : separators
    let parts = [text]
    for (const sep of seps) parts = parts.flatMap((p) => p.split(sep))
    return parts
  }

  /** Adds every acceptable part; parts that are rejected stay in the input. */
  function addParts(parts: string[]) {
    const next = [...value]
    const rejected: string[] = []
    let firstMessage: string | undefined
    for (const raw of parts) {
      const tag = raw.trim()
      if (!tag) continue
      let problem: string | undefined
      if (max !== undefined && next.length >= max) problem = `You can add up to ${max} items`
      else if (!allowDuplicates && next.includes(tag)) problem = `"${tag}" is already added`
      else problem = validate?.(tag)
      if (problem) {
        rejected.push(tag)
        firstMessage ??= problem
      } else next.push(tag)
    }
    if (next.length !== value.length) onChange(next)
    setDraft(rejected.join(`${separators.find((s) => s.trim()) ?? ','} `))
    setMessage(firstMessage)
  }

  function remove(index: number) {
    onChange(value.filter((_, i) => i !== index))
    setMessage(undefined)
    inputRef.current?.focus()
  }

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <span id={labelId} className="sr-only">
        {label}
      </span>
      <div
        role="group"
        aria-labelledby={labelId}
        onClick={() => inputRef.current?.focus()}
        className="border-input bg-background focus-within:border-ring focus-within:ring-ring/50 flex min-h-9 w-full flex-wrap items-center gap-1.5 rounded-md border px-2 py-1.5 focus-within:ring-[3px]"
      >
        {value.map((tag, index) => (
          <Badge key={`${tag}-${index}`} variant="secondary" className="gap-1 pr-1">
            {tag}
            <button
              type="button"
              ref={(el) => {
                removeRefs.current[index] = el
              }}
              aria-label={`Remove ${tag}`}
              onClick={(e) => {
                e.stopPropagation()
                remove(index)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Backspace' || e.key === 'Delete') {
                  e.preventDefault()
                  remove(index)
                }
              }}
              className="hover:bg-muted-foreground/20 focus-visible:ring-ring rounded-sm p-0.5 outline-none focus-visible:ring-2"
            >
              <X className="size-3" aria-hidden="true" />
            </button>
          </Badge>
        ))}
        <Input
          ref={inputRef}
          value={draft}
          placeholder={value.length === 0 ? placeholder : undefined}
          aria-label={label}
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className="h-6 min-w-24 flex-1 border-0 bg-transparent p-0 shadow-none focus-visible:ring-0 dark:bg-transparent"
          onChange={(e) => {
            const text = e.target.value
            if (separators.some((sep) => sep !== '\t' && text.includes(sep)))
              addParts(split(text, false))
            else {
              setDraft(text)
              setMessage(undefined)
            }
          }}
          onPaste={(e) => {
            const text = e.clipboardData.getData('text')
            if (split(text, true).length < 2) return
            e.preventDefault()
            const el = e.currentTarget
            const start = el.selectionStart ?? draft.length
            const end = el.selectionEnd ?? start
            addParts(split(draft.slice(0, start) + text + draft.slice(end), true))
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              if (e.nativeEvent.isComposing) return
              if (!draft.trim()) return
              e.preventDefault()
              addParts(split(draft, true))
            } else if (
              e.key === 'Tab' &&
              !e.shiftKey &&
              separators.includes('\t') &&
              draft.trim()
            ) {
              e.preventDefault()
              addParts(split(draft, true))
            } else if (e.key === 'Backspace' && draft === '' && value.length > 0) {
              removeRefs.current[value.length - 1]?.focus()
            }
          }}
        />
      </div>
      {message ? (
        <p id={messageId} role="alert" className="text-destructive text-sm">
          {message}
        </p>
      ) : null}
    </div>
  )
}
