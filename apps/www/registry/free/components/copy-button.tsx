'use client'

import { CheckIcon, CopyIcon, XIcon } from 'lucide-react'
import * as React from 'react'

import { Button } from '@/components/ui/button'

export type CopyButtonProps = {
  /** Text to copy. A function is called at click time, so it can read the latest value. */
  value: string | (() => string)
  /** Accessible name while idle. Default: "Copy". */
  label?: string
  /** Icon shown while idle. Default: a copy icon. */
  icon?: React.ReactNode
  /** Called after the text has been copied. */
  onCopy?: () => void
} & Omit<React.ComponentProps<typeof Button>, 'value' | 'onClick'>

type Status = 'idle' | 'copied' | 'failed'

export function CopyButton({
  value,
  label = 'Copy',
  icon,
  onCopy,
  variant = 'ghost',
  size = 'icon-sm',
  ...props
}: CopyButtonProps) {
  const [status, setStatus] = React.useState<Status>('idle')

  React.useEffect(() => {
    if (status === 'idle') return
    const id = window.setTimeout(() => setStatus('idle'), 2000)
    return () => window.clearTimeout(id)
  }, [status])

  const name = status === 'copied' ? 'Copied' : status === 'failed' ? "Couldn't copy" : label

  async function copy() {
    try {
      await navigator.clipboard.writeText(typeof value === 'function' ? value() : value)
    } catch {
      setStatus('failed')
      return
    }
    setStatus('copied')
    // Outside the try: a throwing callback is the consumer's bug, not a failed copy.
    try {
      onCopy?.()
    } catch (error) {
      console.error(error)
    }
  }

  return (
    <Button {...props} variant={variant} size={size} aria-label={name} onClick={() => void copy()}>
      {status === 'copied' ? (
        <CheckIcon className="text-primary" />
      ) : status === 'failed' ? (
        <XIcon className="text-destructive" />
      ) : (
        (icon ?? <CopyIcon />)
      )}
      <span aria-live="polite" className="sr-only">
        {status === 'idle' ? '' : name}
      </span>
    </Button>
  )
}
