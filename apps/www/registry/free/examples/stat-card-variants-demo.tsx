import { StatCard } from '@/components/stat-card'

export default function StatCardVariantsDemo() {
  return (
    <div className="grid w-full gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard
        size="sm"
        variant="muted"
        label="Orders"
        value={1284}
        delta={-0.032}
        deltaVariant="badge"
        deltaLabel="vs yesterday"
      />
      <StatCard
        size="sm"
        label="Avg. response"
        value={1.8}
        format={(v) => `${v}s`}
        delta={-0.15}
        goodDirection="down"
        deltaVariant="badge"
      />
      <StatCard
        size="sm"
        label="Seats"
        value={12}
        description="of 20 included in your plan"
        footer={
          <a href="#seats" className="underline underline-offset-4">
            Manage seats
          </a>
        }
      />
      <StatCard size="sm" label="Imports" value={null} delta={0.2} sparkline={[1, 2, 3]} loading />
    </div>
  )
}
