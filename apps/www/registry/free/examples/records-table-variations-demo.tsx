import { PlusIcon } from 'lucide-react'
import * as React from 'react'

import { RecordsTable, type RecordColumn } from '@/components/records-table'
import { Button } from '@/components/ui/button'

interface Task {
  id: string
  title: string
  owner: string
  stage: string
  points: number
}

const owners = ['Sam Lee', 'Kim Park', 'Ana Ruiz', 'Raj Patel']
const stages = ['todo', 'doing', 'review', 'done']
const titles = [
  'Import contacts from CSV',
  'Fix date parsing',
  'Billing page copy',
  'Export to Excel',
  'Dark mode audit',
  'Keyboard shortcuts',
]

const tasks: Task[] = Array.from({ length: 18 }, (_, i) => ({
  id: `T-${210 + i}`,
  title: titles[i % titles.length],
  owner: owners[(i * 3) % owners.length],
  stage: stages[(i * 5) % stages.length],
  points: [1, 2, 3, 5, 8][i % 5],
}))

const columns: RecordColumn<Task>[] = [
  { id: 'id', header: 'Task', value: (r) => r.id, type: 'id' },
  { id: 'title', header: 'Title', value: (r) => r.title, editable: true },
  {
    id: 'owner',
    header: 'Owner',
    value: (r) => r.owner,
    facet: true,
    // A custom cell: an initial badge next to the name.
    cell: (r) => (
      <span className="flex items-center gap-2">
        <span
          aria-hidden
          className="bg-muted text-muted-foreground flex size-6 items-center justify-center rounded-full text-[11px] font-medium"
        >
          {r.owner
            .split(' ')
            .map((part) => part[0])
            .join('')}
        </span>
        {r.owner}
      </span>
    ),
  },
  {
    id: 'stage',
    header: 'Stage',
    value: (r) => r.stage,
    type: 'status',
    facet: { label: 'Stage' },
    status: {
      todo: { label: 'To do' },
      doing: { label: 'In progress', color: 'var(--chart-2)' },
      review: { label: 'In review', color: 'var(--chart-4)' },
      done: { label: 'Done', color: 'var(--primary)' },
    },
  },
  { id: 'points', header: 'Points', value: (r) => r.points, type: 'number' },
]

export default function RecordsTableVariationsDemo() {
  const [rows, setRows] = React.useState(tasks)

  return (
    <RecordsTable
      rows={rows}
      columns={columns}
      getRowId={(r) => r.id}
      density="compact"
      striped
      pageSizes={[5, 10]}
      maxHeight={200}
      onCellEdit={(row, _columnId, title) =>
        setRows((current) => current.map((r) => (r.id === row.id ? { ...r, title } : r)))
      }
      toolbarEnd={
        <Button type="button" size="sm" variant="outline">
          <PlusIcon />
          New task
        </Button>
      }
      className="w-full"
    />
  )
}
