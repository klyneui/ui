import * as React from 'react'

import { RecordsTable, type RecordColumn } from '@/components/records-table'

interface Invoice {
  id: string
  customer: string
  status: string
  owner: string
  tags: string[]
  amount: number | null
  updated: Date
  note: string
}

const DAY = 24 * 60 * 60 * 1000
const customers = ['Acme Ltd', 'Globex', 'Initech', 'Umbrella', 'Hooli', 'Stark & Co', 'Wayne Ent']
const statuses = ['paid', 'open', 'overdue', 'draft']
const owners = ['Sam', 'Kim', 'Ana', 'Raj']
const tagSets = [['retainer'], [], ['urgent'], ['retainer', 'eu'], ['eu'], []]
const notes = [
  'Paid by bank transfer, reference on the remittance slip.',
  '',
  'Customer asked to split this invoice across two cost centres next quarter, keep both PO numbers on the PDF.',
  'Reminder sent.',
]

/** 60 invoices that come out the same on every render, dated back from `base`. */
function makeInvoices(base: number): Invoice[] {
  return Array.from({ length: 60 }, (_, i) => ({
    id: `INV-${1040 + i}`,
    customer: customers[(i * 3) % customers.length],
    status: statuses[(i * 7) % statuses.length],
    owner: owners[i % owners.length],
    tags: tagSets[i % tagSets.length],
    amount: i % 13 === 5 ? null : ((i * 7919) % 4800) + 120,
    updated: new Date(base - ((i * 37) % 90) * DAY - (i % 5) * 3_600_000),
    note: notes[i % notes.length],
  }))
}

const columns: RecordColumn<Invoice>[] = [
  { id: 'id', header: 'Invoice', value: (r) => r.id, type: 'id', required: true },
  { id: 'customer', header: 'Customer', value: (r) => r.customer },
  {
    id: 'status',
    header: 'Status',
    value: (r) => r.status,
    type: 'status',
    facet: true,
    status: {
      paid: { label: 'Paid', color: 'var(--primary)' },
      open: { label: 'Open', color: 'var(--chart-2)' },
      overdue: { label: 'Overdue', color: 'var(--destructive)' },
      draft: { label: 'Draft' },
    },
  },
  { id: 'owner', header: 'Owner', value: (r) => r.owner, facet: true },
  { id: 'tags', header: 'Tags', value: (r) => r.tags, facet: { multiple: true }, hidden: true },
  {
    id: 'amount',
    header: 'Amount',
    value: (r) => r.amount,
    type: 'number',
    number: { style: 'currency', currency: 'USD' },
  },
  { id: 'updated', header: 'Updated', value: (r) => r.updated, type: 'date' },
  { id: 'note', header: 'Note', value: (r) => r.note, type: 'long-text', sortable: false },
]

const noSubscribe = () => () => {}

export default function RecordsTableDemo() {
  // The dates are relative to the visitor's clock, so the table only renders in the browser.
  const isClient = React.useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  )
  const [rows] = React.useState(() => makeInvoices(Date.now()))

  if (!isClient) return <div aria-hidden className="h-[34rem] w-full" />

  return (
    <RecordsTable
      rows={rows}
      columns={columns}
      getRowId={(r) => r.id}
      dateFilter={{ columnId: 'updated', label: 'Updated' }}
      defaultState={{ sort: { columnId: 'updated', direction: 'desc' } }}
      className="w-full"
    />
  )
}
