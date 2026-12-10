import { StatusDot } from '@/components/status-dot'

const statuses = ['online', 'offline', 'syncing', 'failed', 'warning'] as const

export default function StatusDotDemo() {
  return (
    <ul className="flex flex-col gap-2">
      {statuses.map((status) => (
        <li key={status}>
          <StatusDot status={status} />
        </li>
      ))}
    </ul>
  )
}
