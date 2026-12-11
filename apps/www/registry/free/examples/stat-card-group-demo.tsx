import { StatCard, StatGroup } from '@/components/stat-card'

const usd = { style: 'currency', currency: 'USD', maximumFractionDigits: 0 } as const

export default function StatCardGroupDemo() {
  return (
    <StatGroup columns={4} className="w-full">
      <StatCard
        label="Revenue"
        value={48210}
        format={usd}
        delta={0.124}
        deltaLabel="vs last month"
      />
      <StatCard label="Orders" value={1284} delta={0.031} deltaLabel="vs last month" />
      <StatCard
        label="Refunds"
        value={2140}
        format={usd}
        delta={0.12}
        goodDirection="down"
        deltaLabel="vs last month"
      />
      <StatCard
        label="Conversion"
        value={0.0342}
        format={{ style: 'percent', maximumFractionDigits: 2 }}
        delta={0}
        deltaLabel="vs last month"
      />
    </StatGroup>
  )
}
