import { CreditCardIcon, UserMinusIcon, UsersIcon } from 'lucide-react'

import { StatCard } from '@/components/stat-card'

export default function StatCardDemo() {
  return (
    <div className="grid w-full gap-4 sm:grid-cols-3">
      <StatCard
        label="Revenue"
        value={48210}
        format={{ style: 'currency', currency: 'USD', maximumFractionDigits: 0 }}
        delta={0.124}
        deltaLabel="vs last month"
        sparkline={[31, 34, 33, 38, 36, 41, 44, 48]}
        sparklineVariant="area"
        icon={<CreditCardIcon />}
      />
      <StatCard
        label="Active users"
        value={2318}
        previousValue={2104}
        deltaLabel="vs last week"
        sparkline={[180, 220, 260, 240, 300, 310, 330]}
        sparklineVariant="bar"
        icon={<UsersIcon />}
      />
      <StatCard
        label="Churn"
        value={0.031}
        format={{ style: 'percent', maximumFractionDigits: 1 }}
        delta={0.004}
        deltaFormat="number"
        goodDirection="down"
        deltaLabel="vs last month"
        sparkline={[2.4, 2.6, 2.5, 2.8, 2.9, 3.1]}
        icon={<UserMinusIcon />}
      />
    </div>
  )
}
