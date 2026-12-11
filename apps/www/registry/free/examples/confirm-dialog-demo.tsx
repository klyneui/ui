import { TrashIcon, TriangleAlertIcon } from 'lucide-react'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export default function ConfirmDialogDemo() {
  return (
    <div className="flex flex-wrap gap-3">
      <ConfirmDialog
        trigger={<Button variant="outline">Archive 12 rows</Button>}
        title="Archive 12 rows?"
        description="Archived rows leave the table but can be restored from Settings."
        confirmLabel="Archive"
        onConfirm={() => wait(1200)}
      />
      <ConfirmDialog
        trigger={
          <Button variant="destructive">
            <TrashIcon />
            Delete project
          </Button>
        }
        variant="destructive"
        icon={<TriangleAlertIcon />}
        title="Delete “Customers 2026”?"
        description="This deletes the project and its 4,212 rows. It can't be undone."
        confirmText="Customers 2026"
        confirmLabel="Delete project"
        onConfirm={() => wait(1200)}
      />
    </div>
  )
}
