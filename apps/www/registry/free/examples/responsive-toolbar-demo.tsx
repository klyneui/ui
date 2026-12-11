import {
  ArchiveIcon,
  CopyIcon,
  DownloadIcon,
  MailIcon,
  PencilIcon,
  TagIcon,
  TrashIcon,
} from 'lucide-react'
import { toast } from 'sonner'

import { ResponsiveToolbar, type ToolbarItem } from '@/components/responsive-toolbar'

const run = (label: string) => () => toast(label)

const items: ToolbarItem[] = [
  { id: 'edit', label: 'Edit', icon: <PencilIcon />, onSelect: run('Edit'), pinned: true },
  { id: 'duplicate', label: 'Duplicate', icon: <CopyIcon />, onSelect: run('Duplicate') },
  { id: 'tag', label: 'Add tag', icon: <TagIcon />, onSelect: run('Add tag') },
  { id: 'email', label: 'Email', icon: <MailIcon />, onSelect: run('Email'), priority: 1 },
  { type: 'separator', id: 'sep' },
  { id: 'export', label: 'Export', icon: <DownloadIcon />, onSelect: run('Export'), priority: 2 },
  { id: 'archive', label: 'Archive', icon: <ArchiveIcon />, onSelect: run('Archive') },
  {
    id: 'delete',
    label: 'Delete',
    icon: <TrashIcon />,
    onSelect: run('Delete'),
    variant: 'destructive',
  },
]

export default function ResponsiveToolbarDemo() {
  return (
    <div className="grid w-full gap-2">
      <p className="text-muted-foreground text-xs">Drag the corner to resize.</p>
      <div className="w-full max-w-full min-w-40 resize-x overflow-hidden rounded-md border p-1">
        <ResponsiveToolbar aria-label="Row actions" items={items} />
      </div>
    </div>
  )
}
