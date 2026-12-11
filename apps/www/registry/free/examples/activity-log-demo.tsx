import { ActivityLog, type ActivityEntry } from '@/components/activity-log'

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000)

const ada = { name: 'Ada Lovelace' }
const grace = { name: 'Grace Hopper' }

const entries: ActivityEntry[] = [
  {
    id: '1',
    actor: grace,
    action: 'commented on',
    target: 'Invoice #1042',
    time: hoursAgo(0.2),
    comment: 'Customer confirmed the new address, sending today.',
  },
  {
    id: '2',
    actor: ada,
    action: 'updated',
    target: 'Invoice #1042',
    time: hoursAgo(2),
    changes: [
      { label: 'Status', before: 'Draft', after: 'Sent' },
      { label: 'Due date', before: '30 Dec', after: '15 Jan' },
    ],
  },
  { id: '3', action: 'Payment reminder sent automatically', time: hoursAgo(26) },
  { id: '4', actor: grace, action: 'assigned', target: 'Ada Lovelace', time: hoursAgo(30) },
  { id: '5', actor: ada, action: 'created', target: 'Invoice #1042', time: hoursAgo(75) },
]

export default function ActivityLogDemo() {
  return <ActivityLog entries={entries} className="w-full max-w-lg" />
}
