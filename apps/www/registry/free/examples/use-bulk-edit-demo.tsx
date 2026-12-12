'use client'

import * as React from 'react'

import { BulkSelectionBar } from '@/components/bulk-selection-bar'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { useBulkEdit } from '@/hooks/use-bulk-edit'

type Task = { id: string; title: string; status: string; points: number }

const start: Task[] = [
  { id: '1', title: 'Write release notes', status: 'todo', points: 2 },
  { id: '2', title: 'Fix login redirect', status: 'doing', points: 3 },
  { id: '3', title: 'Update pricing page', status: 'todo', points: 1 },
  { id: '4', title: 'Archive old projects', status: 'todo', points: 5 },
]

export default function UseBulkEditDemo() {
  const [tasks, setTasks] = React.useState(start)
  const bulk = useBulkEdit<Task>({
    rows: tasks,
    getRowId: (t) => t.id,
    onRowsChange: setTasks,
    validate: (t) => (t.points > 5 ? 'Points can be at most 5' : undefined),
  })
  const last = bulk.history.find((b) => !b.undone)

  return (
    <div className="flex w-full max-w-lg flex-col gap-3">
      <BulkSelectionBar
        count={bulk.selectedCount}
        total={tasks.length}
        onSelectAll={bulk.selectAll}
        onClear={bulk.clear}
        alwaysVisible
      >
        <Button
          size="sm"
          variant="outline"
          disabled={!bulk.selectedCount}
          onClick={() =>
            bulk.apply({ type: 'set', field: 'status', value: 'done' }, 'Mark as done')
          }
        >
          Mark as done
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!bulk.selectedCount}
          onClick={() => bulk.apply({ type: 'add', field: 'points', amount: 1 }, '+1 point')}
        >
          +1 point
        </Button>
      </BulkSelectionBar>
      <ul className="divide-y rounded-md border text-sm">
        {tasks.map((t) => (
          <li key={t.id} className="flex items-center gap-3 px-3 py-2">
            <Checkbox
              checked={bulk.isSelected(t.id)}
              onCheckedChange={() => bulk.toggle(t.id)}
              aria-label={`Select ${t.title}`}
            />
            <span className="flex-1">{t.title}</span>
            <span className="text-muted-foreground">{t.status}</span>
            <span className="text-muted-foreground w-12 text-right tabular-nums">
              {t.points} pt
            </span>
          </li>
        ))}
      </ul>
      <div className="text-muted-foreground flex items-center justify-between gap-2 text-sm">
        <span aria-live="polite">
          {last
            ? `${last.label}: ${last.changes.length} changed${last.skipped ? `, ${last.skipped} skipped` : ''}`
            : 'Select tasks, then change them.'}
        </span>
        <Button size="sm" variant="ghost" disabled={!bulk.canUndo} onClick={() => bulk.undo()}>
          Undo
        </Button>
      </div>
    </div>
  )
}
