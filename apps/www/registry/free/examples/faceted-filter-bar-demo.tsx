import * as React from 'react'

import {
  FacetedFilterBar,
  facetOptions,
  filterRows,
  type FacetFilter,
  type FacetGetter,
  type FacetValue,
} from '@/components/faceted-filter-bar'

type Task = { title: string; status: string; priority: string; assignee: string }

const tasks: Task[] = [
  { title: 'Import March invoices', status: 'Done', priority: 'High', assignee: 'Ada' },
  { title: 'Fix duplicate emails', status: 'In progress', priority: 'High', assignee: 'Ben' },
  { title: 'Map supplier columns', status: 'In progress', priority: 'Medium', assignee: 'Ada' },
  { title: 'Review rejected rows', status: 'Todo', priority: 'Medium', assignee: 'Cy' },
  { title: 'Export Q1 report', status: 'Todo', priority: 'Low', assignee: 'Ben' },
  { title: 'Clean phone numbers', status: 'Done', priority: 'Low', assignee: 'Cy' },
  { title: 'Merge customer records', status: 'Todo', priority: 'High', assignee: 'Ada' },
  { title: 'Archive old uploads', status: 'Done', priority: 'Low', assignee: 'Ben' },
  { title: 'Validate VAT numbers', status: 'In progress', priority: 'Medium', assignee: 'Cy' },
  { title: 'Schedule weekly sync', status: 'Todo', priority: 'Low', assignee: 'Ada' },
  { title: 'Retry failed batch', status: 'In progress', priority: 'High', assignee: 'Cy' },
  { title: 'Tag imported leads', status: 'Done', priority: 'Medium', assignee: 'Ben' },
]

const getters: Record<string, FacetGetter<Task>> = {
  status: (t) => t.status,
  priority: (t) => t.priority,
  assignee: (t) => t.assignee,
}
const labels: Record<string, string> = {
  status: 'Status',
  priority: 'Priority',
  assignee: 'Assignee',
}

export default function FacetedFilterBarDemo() {
  const [value, setValue] = React.useState<FacetValue>({})
  // Each filter counts the rows that match every other filter.
  const filters: FacetFilter[] = Object.keys(getters).map((id) => ({
    id,
    label: labels[id],
    options: facetOptions(filterRows(tasks, value, getters, { except: id }), getters[id]),
  }))
  const shown = filterRows(tasks, value, getters)

  return (
    <div className="flex w-full max-w-xl flex-col gap-3 text-sm">
      <FacetedFilterBar filters={filters} value={value} onValueChange={setValue} />
      <ul className="divide-y rounded-md border">
        {shown.map((task) => (
          <li key={task.title} className="flex items-center justify-between gap-3 px-3 py-2">
            <span>{task.title}</span>
            <span className="text-muted-foreground text-xs">
              {task.status} · {task.assignee}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground text-xs">
        {shown.length} of {tasks.length} tasks
      </p>
    </div>
  )
}
