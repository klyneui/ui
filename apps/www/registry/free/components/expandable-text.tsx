'use client'

import { cn } from 'cn'
import * as React from 'react'

import { Button } from '@/components/ui/button'

export type ExpandableTextProps = {
  children: React.ReactNode
  /** Lines shown while collapsed. Default: 3. */
  lines?: number
  moreLabel?: string
  lessLabel?: string
  className?: string
}

const useIsoLayoutEffect = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect

export function ExpandableText({
  children,
  lines = 3,
  moreLabel = 'Show more',
  lessLabel = 'Show less',
  className,
}: ExpandableTextProps) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = React.useState(false)
  const [overflows, setOverflows] = React.useState(false)

  useIsoLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    // While expanded the clamp is off, so keep the last measurement.
    if (expanded) return
    const measure = () => setOverflows(el.scrollHeight > el.clientHeight + 1)
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [expanded, lines, children])

  const id = React.useId()

  return (
    <div className={className}>
      <div
        ref={ref}
        id={id}
        className={cn(!expanded && 'overflow-hidden')}
        style={
          expanded
            ? undefined
            : { display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines }
        }
      >
        {children}
      </div>
      {(overflows || expanded) && (
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto px-0"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? lessLabel : moreLabel}
        </Button>
      )}
    </div>
  )
}
