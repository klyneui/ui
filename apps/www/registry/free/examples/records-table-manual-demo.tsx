import * as React from 'react'

import { RecordsTable, type RecordColumn, type RecordsTableState } from '@/components/records-table'
import { defaultRecordsState, queryRecords, type QueryResult } from '@/lib/query-records'

interface Customer {
  id: string
  name: string
  plan: string
  country: string
  seats: number
}

const names = ['Acme', 'Globex', 'Initech', 'Umbrella', 'Hooli', 'Vandelay', 'Soylent', 'Tyrell']
const plans = ['free', 'team', 'business']
const countries = ['BD', 'DE', 'US', 'JP', 'BR']

// Stands in for a database table.
const table: Customer[] = Array.from({ length: 240 }, (_, i) => ({
  id: `C-${5000 + i}`,
  name: `${names[i % names.length]} ${Math.floor(i / names.length) + 1}`,
  plan: plans[(i * 7) % plans.length],
  country: countries[(i * 3) % countries.length],
  seats: ((i * 37) % 120) + 1,
}))

const columns: RecordColumn<Customer>[] = [
  { id: 'id', header: 'ID', value: (r) => r.id, type: 'id' },
  { id: 'name', header: 'Name', value: (r) => r.name },
  {
    id: 'plan',
    header: 'Plan',
    value: (r) => r.plan,
    type: 'status',
    facet: true,
    status: {
      free: { label: 'Free' },
      team: { label: 'Team', color: 'var(--chart-2)' },
      business: { label: 'Business', color: 'var(--primary)' },
    },
  },
  { id: 'country', header: 'Country', value: (r) => r.country, facet: true },
  { id: 'seats', header: 'Seats', value: (r) => r.seats, type: 'number' },
]

/** A fake API: the same query a server would run, 300 ms later. */
function fetchCustomers(state: RecordsTableState): Promise<QueryResult<Customer>> {
  return new Promise((resolve) =>
    setTimeout(() => resolve(queryRecords(table, columns, state)), 300),
  )
}

const initial = defaultRecordsState(columns)
const first = queryRecords(table, columns, initial)

export default function RecordsTableManualDemo() {
  const [state, setState] = React.useState(initial)
  const [result, setResult] = React.useState(first)
  const [loading, setLoading] = React.useState(false)
  const latest = React.useRef(0)

  function handleStateChange(next: RecordsTableState) {
    setState(next)
    setLoading(true)
    const request = ++latest.current
    void fetchCustomers(next).then((response) => {
      // Ignore answers to requests that were overtaken by newer ones.
      if (request !== latest.current) return
      setResult(response)
      setState((current) =>
        current.page === response.page ? current : { ...current, page: response.page },
      )
      setLoading(false)
    })
  }

  return (
    <RecordsTable
      manual
      rows={result.rows}
      total={result.total}
      facets={result.facets}
      loading={loading}
      columns={columns}
      getRowId={(r) => r.id}
      state={state}
      onStateChange={handleStateChange}
      className="w-full"
    />
  )
}
