import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import * as React from 'react'

import { FacetedFilterBar } from '@/components/faceted-filter-bar'
import { RelativeTime } from '@/components/relative-time'
import { StatusDot } from '@/components/status-dot'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useRecordsTable, type RecordColumn } from '@/hooks/use-records-table'

interface Contact {
  id: string
  name: string
  company: string
  status: string
  lastSeen: Date
}

const MINUTE = 60_000
const firstNames = ['Ana', 'Sam', 'Kim', 'Raj', 'Lena', 'Omar', 'Yuki', 'Leo']
const lastNames = ['Ruiz', 'Lee', 'Park', 'Patel', 'Novak', 'Haddad', 'Sato', 'Rossi']
const companies = ['Acme', 'Globex', 'Initech', 'Hooli', 'Umbrella']
const statuses = ['active', 'invited', 'away']

/** 24 contacts that come out the same on every render, last seen before `base`. */
function makeContacts(base: number): Contact[] {
  return Array.from({ length: 24 }, (_, i) => ({
    id: `c-${i}`,
    name: `${firstNames[i % firstNames.length]} ${lastNames[(i * 3) % lastNames.length]}`,
    company: companies[(i * 7) % companies.length],
    status: statuses[(i * 5) % statuses.length],
    lastSeen: new Date(base - ((i * 97) % 4000) * MINUTE * 3),
  }))
}

const columns: RecordColumn<Contact>[] = [
  { id: 'name', header: 'Name', value: (c) => c.name },
  { id: 'company', header: 'Company', value: (c) => c.company, facet: true },
  {
    id: 'status',
    header: 'Status',
    value: (c) => c.status,
    type: 'status',
    facet: true,
    status: {
      active: { label: 'Active', color: 'var(--primary)' },
      invited: { label: 'Invited', color: 'var(--chart-2)' },
      away: { label: 'Away' },
    },
  },
  { id: 'lastSeen', header: 'Last seen', value: (c) => c.lastSeen, type: 'date' },
]

const sorts = {
  'name-asc': { columnId: 'name', direction: 'asc', label: 'Name A–Z' },
  'name-desc': { columnId: 'name', direction: 'desc', label: 'Name Z–A' },
  'seen-desc': { columnId: 'lastSeen', direction: 'desc', label: 'Recently seen' },
  'seen-asc': { columnId: 'lastSeen', direction: 'asc', label: 'Longest away' },
} as const
type SortKey = keyof typeof sorts

const initials = (name: string) =>
  name
    .split(' ')
    .map((part) => part[0])
    .join('')

const noSubscribe = () => () => {}

export default function UseRecordsTableDemo() {
  // Last-seen times are relative to the visitor's clock, so the cards only render in the browser.
  const isClient = React.useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  )
  const [contacts] = React.useState(() => makeContacts(Date.now()))
  const records = useRecordsTable({
    rows: contacts,
    columns,
    pageSizes: [6],
    defaultState: { sort: { columnId: 'lastSeen', direction: 'desc' } },
  })

  if (!isClient) return <div aria-hidden className="h-[30rem] w-full" />

  const sortKey = (Object.keys(sorts) as SortKey[]).find(
    (key) =>
      sorts[key].columnId === records.state.sort?.columnId &&
      sorts[key].direction === records.state.sort?.direction,
  )

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          aria-label="Search contacts"
          placeholder="Search contacts…"
          value={records.searchText}
          onChange={(event) => records.setSearch(event.target.value)}
          className="h-8 w-full sm:w-52"
        />
        <FacetedFilterBar
          filters={records.filters}
          value={records.state.filters}
          onValueChange={records.setFilters}
        />
        <Select
          value={sortKey ?? ''}
          onValueChange={(key) => {
            const { columnId, direction } = sorts[key as SortKey]
            records.setSort({ columnId, direction })
          }}
        >
          <SelectTrigger size="sm" aria-label="Sort contacts" className="ms-auto w-40">
            <SelectValue placeholder="Sort" />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(sorts) as SortKey[]).map((key) => (
              <SelectItem key={key} value={key}>
                {sorts[key].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {records.total === 0 ? (
        <div className="text-muted-foreground flex h-40 flex-col items-center justify-center gap-2 rounded-md border text-sm">
          No contacts match.
          <Button type="button" variant="outline" size="sm" onClick={records.reset}>
            Reset
          </Button>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {records.rows.map((contact) => (
            <li key={contact.id} className="bg-card flex items-start gap-3 rounded-lg border p-3">
              <span
                aria-hidden
                className="bg-muted text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-medium"
              >
                {initials(contact.name)}
              </span>
              <div className="flex min-w-0 flex-col gap-1 text-sm">
                <span className="truncate font-medium">{contact.name}</span>
                <span className="text-muted-foreground truncate">{contact.company}</span>
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <StatusDot
                    status={contact.status}
                    label={columns[2].status?.[contact.status]?.label}
                    color={columns[2].status?.[contact.status]?.color}
                  />
                  <span className="text-muted-foreground">
                    Seen <RelativeTime date={contact.lastSeen} />
                  </span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="text-muted-foreground flex items-center justify-between gap-2 text-sm">
        <span>{records.summary}</span>
        <div className="flex gap-2">
          <Button
            {...records.getPreviousPageProps()}
            variant="outline"
            size="icon"
            className="size-8"
          >
            <ChevronLeftIcon aria-hidden="true" />
          </Button>
          <Button {...records.getNextPageProps()} variant="outline" size="icon" className="size-8">
            <ChevronRightIcon aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  )
}
