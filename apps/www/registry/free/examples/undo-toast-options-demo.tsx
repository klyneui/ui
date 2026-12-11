import { ArchiveIcon, MailIcon } from 'lucide-react'

import { undoToast } from '@/components/undo-toast'
import { Button } from '@/components/ui/button'

export default function UndoToastOptionsDemo() {
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="outline"
        onClick={() =>
          undoToast({
            message: 'Archived 24 invoices',
            icon: <ArchiveIcon />,
            countdown: 'number',
            duration: 8000,
            onUndo: () => {},
          })
        }
      >
        Number countdown, 8 s
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          undoToast({
            message: 'Email scheduled',
            description: 'Sends in 10 seconds unless you stop it.',
            icon: <MailIcon />,
            undoLabel: 'Stop sending',
            duration: 10000,
            shortcut: false,
            onUndo: () => {},
          })
        }
      >
        Custom label, no shortcut
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          undoToast({
            id: 'bulk-status',
            message: 'Marked 3 rows as paid',
            countdown: 'none',
            onUndo: () => {},
          })
        }
      >
        No countdown, replaces itself
      </Button>
    </div>
  )
}
