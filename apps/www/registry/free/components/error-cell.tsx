import { cn } from 'cn'
import * as React from 'react'

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

export type ErrorCellProps = {
  value: React.ReactNode
  /** One message or several. No message (or an empty list) means the value is valid. */
  error?: string | string[]
  className?: string
}

/** A table cell's content: the value, marked invalid with its errors in a tooltip. */
export function ErrorCell({ value, error, className }: ErrorCellProps) {
  const descriptionId = React.useId()
  const messages = (Array.isArray(error) ? error : error ? [error] : []).filter(Boolean)

  if (messages.length === 0) {
    return <span className={cn('block truncate', className)}>{value}</span>
  }

  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            tabIndex={0}
            aria-invalid="true"
            aria-describedby={descriptionId}
            className={cn(
              'text-destructive focus-visible:ring-destructive block cursor-help truncate underline decoration-dotted underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-inset',
              className,
            )}
          >
            {value}
          </span>
        </TooltipTrigger>
        <span id={descriptionId} className="sr-only">
          {messages.join('. ')}
        </span>
        <TooltipContent side="top">
          {messages.length === 1 ? (
            messages[0]
          ) : (
            <ul className="list-disc pl-4">
              {messages.map((m, i) => (
                <li key={`${i}-${m}`}>{m}</li>
              ))}
            </ul>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
