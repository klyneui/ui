import * as React from 'react'
import { cn } from 'cn'

import { CopyButton } from '@/components/copy-button'

export type KeyValueItem = {
  label: React.ReactNode
  value: React.ReactNode
  /** Adds a copy button that copies this text. */
  copyValue?: string
}

export type KeyValueListProps = {
  items: KeyValueItem[]
  /** Side-by-side collapses to stacked when the container is narrow. */
  layout?: 'side-by-side' | 'stacked'
  className?: string
}

export function KeyValueList({ items, layout = 'side-by-side', className }: KeyValueListProps) {
  const sideBySide = layout === 'side-by-side'
  return (
    <div className={cn('@container', className)}>
      <dl className="divide-y text-sm">
        {items.map((item, i) => (
          <div
            key={i}
            className={cn(
              'flex flex-col gap-1 py-3 first:pt-0 last:pb-0',
              sideBySide && '@sm:grid @sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] @sm:gap-4',
            )}
          >
            <dt className="text-muted-foreground">{item.label}</dt>
            <dd className="flex min-w-0 items-center justify-between gap-2 break-words">
              <span className="min-w-0">{item.value}</span>
              {item.copyValue !== undefined && (
                <CopyButton
                  value={item.copyValue}
                  label={typeof item.label === 'string' ? `Copy ${item.label}` : 'Copy value'}
                />
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
