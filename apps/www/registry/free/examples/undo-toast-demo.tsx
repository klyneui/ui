import { TrashIcon } from 'lucide-react'
import * as React from 'react'

import { undoToast } from '@/components/undo-toast'
import { Button } from '@/components/ui/button'

const initial = ['Acme Ltd', 'Globex', 'Initech', 'Umbrella', 'Hooli']

export default function UndoToastDemo() {
  const [rows, setRows] = React.useState(initial)
  const [deleted, setDeleted] = React.useState<string[]>([])

  function remove(name: string) {
    const index = rows.indexOf(name)
    // Hide the row at once; only delete it for real when the toast commits.
    setRows((current) => current.filter((row) => row !== name))
    undoToast({
      message: `Deleted ${name}`,
      description: 'Press Undo or Ctrl+Z to bring it back.',
      icon: <TrashIcon />,
      onUndo: () =>
        setRows((current) => {
          const next = [...current]
          next.splice(Math.min(index, next.length), 0, name)
          return next
        }),
      onCommit: () => setDeleted((current) => [...current, name]),
    })
  }

  return (
    <div className="flex w-full max-w-sm flex-col gap-3 text-sm">
      <ul className="divide-y rounded-md border">
        {rows.map((name) => (
          <li key={name} className="flex items-center justify-between px-3 py-1.5">
            {name}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Delete ${name}`}
              onClick={() => remove(name)}
            >
              <TrashIcon />
            </Button>
          </li>
        ))}
        {rows.length === 0 && (
          <li className="text-muted-foreground px-3 py-4 text-center">
            No rows.{' '}
            <button
              type="button"
              className="underline underline-offset-4"
              onClick={() => {
                setRows(initial)
                setDeleted([])
              }}
            >
              Reset
            </button>
          </li>
        )}
      </ul>
      <p className="text-muted-foreground text-xs">
        Deleted for real: {deleted.length > 0 ? deleted.join(', ') : 'none yet'}
      </p>
    </div>
  )
}
