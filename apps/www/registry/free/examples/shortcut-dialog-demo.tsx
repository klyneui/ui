import { KeyboardIcon } from 'lucide-react'

import { Shortcut, ShortcutDialog, type ShortcutItem } from '@/components/shortcut-dialog'
import { Button } from '@/components/ui/button'

const shortcuts: ShortcutItem[] = [
  { keys: 'mod+k', description: 'Open command menu', group: 'General' },
  { keys: '?', description: 'Show keyboard shortcuts', group: 'General' },
  { keys: 'mod+z', description: 'Undo', group: 'General' },
  { keys: ['mod+shift+z', 'mod+y'], description: 'Redo', group: 'General' },
  { keys: 'g i', description: 'Go to invoices', group: 'Navigation' },
  { keys: 'g c', description: 'Go to customers', group: 'Navigation' },
  { keys: '/', description: 'Search', group: 'Navigation' },
  { keys: ['j', 'arrowdown'], description: 'Next row', group: 'Table' },
  { keys: ['k', 'arrowup'], description: 'Previous row', group: 'Table' },
  { keys: 'x', description: 'Select row', group: 'Table' },
  { keys: 'enter', description: 'Open row', group: 'Table' },
  { keys: 'mod+backspace', description: 'Delete selected rows', group: 'Table' },
]

export default function ShortcutDialogDemo() {
  return (
    <div className="flex flex-col items-center gap-3">
      <ShortcutDialog
        shortcuts={shortcuts}
        trigger={
          <Button variant="outline">
            <KeyboardIcon />
            Keyboard shortcuts
          </Button>
        }
      />
      <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
        Or press <Shortcut keys="?" /> anywhere on the page.
      </p>
    </div>
  )
}
