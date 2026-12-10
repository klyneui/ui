import * as React from 'react'

import { ColumnPickerPopover, type ColumnState } from '@/components/column-picker'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

const columns = [
  { id: 'name', label: 'Name', required: true },
  { id: 'email', label: 'Email' },
  { id: 'plan', label: 'Plan' },
  { id: 'seats', label: 'Seats' },
  { id: 'country', label: 'Country' },
]

const rows: Record<string, string>[] = [
  { name: 'Ayesha Rahman', email: 'ayesha@example.com', plan: 'Team', seats: '12', country: 'BD' },
  { name: 'Jonas Weber', email: 'jonas@example.com', plan: 'Starter', seats: '3', country: 'DE' },
  {
    name: 'Lucía Torres',
    email: 'lucia@example.com',
    plan: 'Business',
    seats: '40',
    country: 'ES',
  },
]

export default function ColumnPickerPopoverDemo() {
  const [value, setValue] = React.useState<ColumnState[]>(
    columns.map((c) => ({ id: c.id, visible: c.id !== 'country' })),
  )
  const shown = value.filter((c) => c.visible).map((c) => columns.find((col) => col.id === c.id)!)
  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex justify-end">
        <ColumnPickerPopover columns={columns} value={value} onChange={setValue} />
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            {shown.map((c) => (
              <TableHead key={c.id}>{c.label}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.email}>
              {shown.map((c) => (
                <TableCell key={c.id}>{row[c.id]}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
