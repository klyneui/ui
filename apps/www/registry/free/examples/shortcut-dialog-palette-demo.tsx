import {
  ArrowDownIcon,
  ArrowUpIcon,
  FileTextIcon,
  MoonIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  UsersIcon,
} from 'lucide-react'
import { toast } from 'sonner'

import { ShortcutDialog, type ShortcutItem } from '@/components/shortcut-dialog'
import { Button } from '@/components/ui/button'

const run = (label: string) => () => toast(label)

const shortcuts: ShortcutItem[] = [
  {
    keys: 'c',
    description: 'Create invoice',
    group: 'Actions',
    icon: <PlusIcon />,
    keywords: ['new', 'add'],
    onSelect: run('Create invoice'),
  },
  {
    keys: 'mod+k',
    description: 'Search everything',
    group: 'Actions',
    icon: <SearchIcon />,
    onSelect: run('Search'),
  },
  {
    keys: 'mod+shift+l',
    description: 'Toggle dark mode',
    group: 'Actions',
    icon: <MoonIcon />,
    keywords: ['theme', 'light'],
    onSelect: run('Toggle dark mode'),
  },
  {
    keys: 'g i',
    description: 'Go to invoices',
    group: 'Navigation',
    icon: <FileTextIcon />,
    keywords: ['billing'],
    onSelect: run('Go to invoices'),
  },
  {
    keys: 'g c',
    description: 'Go to customers',
    group: 'Navigation',
    icon: <UsersIcon />,
    keywords: ['contacts', 'clients'],
    onSelect: run('Go to customers'),
  },
  {
    keys: 'g s',
    description: 'Go to settings',
    group: 'Navigation',
    icon: <SettingsIcon />,
    keywords: ['preferences'],
    onSelect: run('Go to settings'),
  },
  { keys: ['j', 'arrowdown'], description: 'Next row', group: 'Table', icon: <ArrowDownIcon /> },
  { keys: ['k', 'arrowup'], description: 'Previous row', group: 'Table', icon: <ArrowUpIcon /> },
]

export default function ShortcutDialogPaletteDemo() {
  return (
    <ShortcutDialog
      variant="palette"
      hotkey={false}
      shortcuts={shortcuts}
      trigger={<Button variant="outline">Open the palette</Button>}
    />
  )
}
