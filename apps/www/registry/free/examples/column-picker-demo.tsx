import * as React from 'react'

import { ColumnPicker, type ColumnState } from '@/components/column-picker'

const columns = [
  { id: 'name', label: 'Name', required: true },
  { id: 'email', label: 'Email', description: 'Primary address' },
  { id: 'phone', label: 'Phone' },
  { id: 'company', label: 'Company' },
  { id: 'title', label: 'Job title' },
  { id: 'city', label: 'City' },
  { id: 'country', label: 'Country' },
  { id: 'plan', label: 'Plan' },
  { id: 'created', label: 'Created', description: 'Date the contact was added' },
  { id: 'notes', label: 'Notes' },
]

const defaults: ColumnState[] = columns.map((c) => ({
  id: c.id,
  visible: !['title', 'notes', 'created'].includes(c.id),
}))

export default function ColumnPickerDemo() {
  const [value, setValue] = React.useState(defaults)
  const order = value
    .filter((c) => c.visible)
    .map((c) => columns.find((col) => col.id === c.id)!.label)
  return (
    <div className="flex w-full max-w-xs flex-col gap-3">
      <ColumnPicker
        columns={columns}
        value={value}
        onChange={setValue}
        defaultValue={defaults}
        className="rounded-lg border p-2"
      />
      <p className="text-muted-foreground text-xs">Export order: {order.join(', ')}</p>
    </div>
  )
}
