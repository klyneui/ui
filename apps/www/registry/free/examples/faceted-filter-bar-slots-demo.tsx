import * as React from 'react'

import { DateRangePicker, type DateRange } from '@/components/date-range-picker'
import {
  FacetedFilterBar,
  type FacetFilter,
  type FacetValue,
} from '@/components/faceted-filter-bar'
import { Input } from '@/components/ui/input'

const filters: FacetFilter[] = [
  {
    id: 'status',
    label: 'Status',
    options: [
      { value: 'paid', label: 'Paid', count: 42 },
      { value: 'open', label: 'Open', count: 9 },
      { value: 'overdue', label: 'Overdue', count: 3 },
    ],
  },
  {
    id: 'currency',
    label: 'Currency',
    options: [
      { value: 'usd', label: 'USD', count: 30 },
      { value: 'eur', label: 'EUR', count: 18 },
      { value: 'bdt', label: 'BDT', count: 6 },
    ],
  },
]

export default function FacetedFilterBarSlotsDemo() {
  const [value, setValue] = React.useState<FacetValue>({})
  const [range, setRange] = React.useState<DateRange>()
  return (
    <FacetedFilterBar
      filters={filters}
      value={value}
      onValueChange={setValue}
      start={
        <Input aria-label="Search invoices" placeholder="Search invoices" className="h-8 w-48" />
      }
      end={
        <DateRangePicker
          value={range}
          onValueChange={setRange}
          placeholder="Issued"
          className="h-8"
        />
      }
    />
  )
}
