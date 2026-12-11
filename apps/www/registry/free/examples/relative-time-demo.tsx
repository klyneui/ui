import * as React from 'react'

import { RelativeTime } from '@/components/relative-time'
import { Button } from '@/components/ui/button'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
const noSubscribe = () => () => {}

export default function RelativeTimeDemo() {
  // The example dates depend on the visitor's clock, so they only render in the browser; the
  // server and the hydrating browser both render the placeholder below.
  const isClient = React.useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  )
  const [base] = React.useState(() => Date.now())
  const [savedAt, setSavedAt] = React.useState<Date>()
  const saved = savedAt ?? new Date(base)

  if (!isClient) return <div aria-hidden className="h-52 w-72" />

  const rows = [
    { label: '3 minutes ago', date: new Date(base - 3 * MINUTE) },
    { label: 'Yesterday', date: new Date(base - 1.2 * DAY) },
    { label: 'In 2 days', date: new Date(base + 2 * DAY) },
    { label: '10 days ago', date: new Date(base - 10 * DAY) },
  ]

  return (
    <div className="flex w-fit max-w-full flex-col gap-4 text-sm">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-3">
          <span>
            Saved <RelativeTime date={saved} className="text-muted-foreground" />
          </span>
          <Button type="button" size="sm" variant="outline" onClick={() => setSavedAt(new Date())}>
            Save again
          </Button>
        </div>
        <p className="text-muted-foreground text-xs">
          Click it, then watch “now” turn into “10 seconds ago”.
        </p>
      </div>
      <dl className="grid grid-cols-[auto_auto] gap-x-6 gap-y-1.5">
        {rows.map((row) => (
          <React.Fragment key={row.label}>
            <dt className="text-muted-foreground">{row.label}</dt>
            <dd>
              <RelativeTime date={row.date} />
            </dd>
          </React.Fragment>
        ))}
        <dt className="text-muted-foreground">10 days ago, always relative</dt>
        <dd>
          <RelativeTime date={new Date(base - 10 * DAY)} cutoffDays={null} />
        </dd>
      </dl>
    </div>
  )
}
