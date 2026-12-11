import {
  AlignCenterIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  ItalicIcon,
  LinkIcon,
  ListIcon,
  UnderlineIcon,
} from 'lucide-react'

import { ResponsiveToolbar, type ToolbarItem } from '@/components/responsive-toolbar'

const format: ToolbarItem[] = [
  { id: 'bold', label: 'Bold', icon: <BoldIcon />, pinned: true },
  { id: 'italic', label: 'Italic', icon: <ItalicIcon />, pinned: true },
  { id: 'underline', label: 'Underline', icon: <UnderlineIcon /> },
  { type: 'separator', id: 's1' },
  { id: 'left', label: 'Align left', icon: <AlignLeftIcon /> },
  { id: 'center', label: 'Align centre', icon: <AlignCenterIcon /> },
  { id: 'right', label: 'Align right', icon: <AlignRightIcon /> },
  { type: 'separator', id: 's2' },
  { id: 'list', label: 'List', icon: <ListIcon />, priority: 1 },
  { id: 'link', label: 'Link', icon: <LinkIcon />, priority: 2 },
]

export default function ResponsiveToolbarOptionsDemo() {
  return (
    <div className="grid w-full gap-4">
      <div className="grid gap-1">
        <span className="text-muted-foreground font-mono text-xs">collapse=&quot;icons&quot;</span>
        <div className="w-full max-w-full min-w-28 resize-x overflow-hidden rounded-md border p-1">
          <ResponsiveToolbar aria-label="Formatting" items={format} collapse="icons" />
        </div>
      </div>
      <div className="grid gap-1">
        <span className="text-muted-foreground font-mono text-xs">
          size=&quot;default&quot; align=&quot;end&quot; moreLabel=&quot;More formatting&quot;
        </span>
        <div className="w-full max-w-full min-w-28 resize-x overflow-hidden rounded-md border p-1">
          <ResponsiveToolbar
            aria-label="Formatting, large"
            items={format.map((item) =>
              item.type === 'separator' ? item : { ...item, iconOnly: true },
            )}
            size="default"
            align="end"
            moreLabel="More formatting"
          />
        </div>
      </div>
    </div>
  )
}
