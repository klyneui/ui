import { DollarSignIcon, ShoppingCartIcon, TimerIcon, UsersIcon } from 'lucide-react'

import { StatCard } from '@/components/stat-card'

const usd = { style: 'currency', currency: 'USD', maximumFractionDigits: 0 } as const

export default function StatCardLayoutsDemo() {
  return (
    <div className="grid w-full gap-4 sm:grid-cols-2">
      <StatCard
        layout="split"
        label="Revenue"
        value={48210}
        format={usd}
        previousValue={42800}
        showPrevious
        sparkline={[31, 34, 33, 38, 36, 41, 44, 48]}
        sparklineVariant="area"
      />
      <StatCard
        layout="icon"
        label="Active users"
        value={2318}
        delta={0.08}
        deltaVariant="badge"
        deltaLabel="this week"
        icon={<UsersIcon />}
      />
      <StatCard
        variant="accent"
        label="Avg. response"
        value={1.8}
        format={(v) => `${v}s`}
        delta={0.21}
        goodDirection="down"
        deltaLabel="vs last week"
        icon={<TimerIcon />}
      />
      <StatCard
        variant="outline"
        label="Quarterly sales"
        value={43200}
        format={usd}
        target={60000}
        icon={<DollarSignIcon />}
      />
      <StatCard
        variant="ghost"
        size="sm"
        layout="icon"
        label="Orders today"
        value={128}
        delta={-0.04}
        icon={<ShoppingCartIcon />}
        className="sm:col-span-2"
      />
    </div>
  )
}
