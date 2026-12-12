'use client'

import { cn } from 'cn'
import { XIcon } from 'lucide-react'
import * as React from 'react'

import { Button } from '@/components/ui/button'

export interface BulkSelectionBarLabels {
  region: string
  selected: (count: number) => string
  allSelected: (count: number) => string
  selectAll: (total: number) => string
  clear: string
}

export const defaultBulkSelectionBarLabels: BulkSelectionBarLabels = {
  region: 'Bulk actions',
  selected: (n) => `${n.toLocaleString()} selected`,
  allSelected: (n) => `All ${n.toLocaleString()} selected`,
  selectAll: (n) => `Select all ${n.toLocaleString()}`,
  clear: 'Clear selection',
}

export interface BulkSelectionBarProps {
  /** How many rows are selected. */
  count: number
  /** How many rows there are, for "Select all 1,250". */
  total?: number
  onSelectAll?: () => void
  onClear: () => void
  /** Your actions: Edit, Export, Delete… */
  children?: React.ReactNode
  /** `inline` (default) sits in the page; `floating` sticks to the bottom of the screen. */
  position?: 'inline' | 'floating'
  /** Show even with nothing selected. Default false. */
  alwaysVisible?: boolean
  labels?: Partial<BulkSelectionBarLabels>
  className?: string
}

/** "3 selected · Select all 1,250 · ×" with your bulk actions. Escape clears the selection. */
export function BulkSelectionBar({
  count,
  total,
  onSelectAll,
  onClear,
  children,
  position = 'inline',
  alwaysVisible = false,
  labels: labelsProp,
  className,
}: BulkSelectionBarProps) {
  const labels = { ...defaultBulkSelectionBarLabels, ...labelsProp }
  const [announce, setAnnounce] = React.useState('')
  const first = React.useRef(true)
  React.useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    setAnnounce(labels.selected(count))
    // Only the count matters; labels are usually inline functions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count])

  const all = total !== undefined && count >= total && total > 0
  const status = (
    <span role="status" className="sr-only">
      {announce}
    </span>
  )
  if (count === 0 && !alwaysVisible) return status

  return (
    <>
      {status}
      <div
        role="region"
        aria-label={labels.region}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && count > 0) {
            e.stopPropagation()
            onClear()
          }
        }}
        className={cn(
          'bg-background flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-sm shadow-sm',
          position === 'floating' &&
            'animate-in fade-in slide-in-from-bottom-2 fixed inset-x-4 bottom-4 z-40 mx-auto w-fit max-w-[calc(100%-2rem)] shadow-lg',
          className,
        )}
      >
        <span className="font-medium tabular-nums">
          {all ? labels.allSelected(count) : labels.selected(count)}
        </span>
        {onSelectAll && total !== undefined && !all && (
          <Button variant="link" size="sm" className="h-auto px-1" onClick={onSelectAll}>
            {labels.selectAll(total)}
          </Button>
        )}
        {children && (
          <>
            <span aria-hidden className="bg-border mx-1 h-5 w-px" />
            <div className="flex flex-wrap items-center gap-2">{children}</div>
          </>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="ml-auto size-7"
          aria-label={labels.clear}
          onClick={onClear}
          disabled={count === 0}
        >
          <XIcon />
        </Button>
      </div>
    </>
  )
}
