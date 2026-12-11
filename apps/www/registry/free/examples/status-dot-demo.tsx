import { StatusDot } from '@/components/status-dot'

const statuses = ['online', 'offline', 'syncing', 'failed', 'warning'] as const

export default function StatusDotDemo() {
  return (
    <div className="flex flex-wrap gap-x-12 gap-y-6">
      <ul className="flex flex-col gap-2">
        {statuses.map((status) => (
          <li key={status}>
            <StatusDot status={status} />
          </li>
        ))}
      </ul>
      <ul className="flex flex-col gap-2">
        <li>
          <StatusDot status="in-review" color="#8b5cf6" />
        </li>
        <li>
          <StatusDot status="deploying" label="Deploying to production" color="#0ea5e9" pulse />
        </li>
        <li>
          <StatusDot status="paused" />
        </li>
      </ul>
    </div>
  )
}
