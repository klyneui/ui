import { BotIcon, UploadIcon } from 'lucide-react'

import { ActivityLog, type ActivityEntry } from '@/components/activity-log'

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000)
const ada = { name: 'Ada Lovelace' }

const entries: ActivityEntry[] = [
  {
    id: 'a',
    actor: ada,
    action: 'imported',
    target: 'contacts.csv',
    time: minutesAgo(3),
    icon: <UploadIcon />,
  },
  {
    id: 'b',
    action: 'Duplicate check merged 4 contacts',
    time: minutesAgo(4),
    icon: <BotIcon />,
  },
  ...Array.from({ length: 5 }, (_, i) => ({
    id: `e${i}`,
    actor: ada,
    action: 'edited',
    target: `Contact #${210 + i}`,
    time: minutesAgo(10 + i * 7),
    changes: [{ label: 'Phone', before: '0161 496 0000', after: `+44 161 496 000${i}` }],
  })),
]

export default function ActivityLogVariantsDemo() {
  return (
    <div className="grid w-full gap-8 md:grid-cols-2">
      <div className="grid gap-2">
        <span className="text-muted-foreground font-mono text-xs">
          variant=&quot;list&quot; collapseAfter=&#123;3&#125;
        </span>
        <ActivityLog entries={entries} variant="list" collapseAfter={3} />
      </div>
      <div className="grid gap-2">
        <span className="text-muted-foreground font-mono text-xs">
          density=&quot;compact&quot; groupBy=&quot;none&quot;
        </span>
        <ActivityLog entries={entries} density="compact" groupBy="none" />
      </div>
    </div>
  )
}
