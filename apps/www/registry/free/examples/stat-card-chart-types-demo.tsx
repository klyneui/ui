import { StatCardChart } from '@/components/stat-card-chart'

const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const usd = { style: 'currency', currency: 'USD', maximumFractionDigits: 0 } as const

export default function StatCardChartTypesDemo() {
  return (
    <div className="grid w-full gap-4 md:grid-cols-3">
      <StatCardChart
        label="Revenue"
        value={48210}
        format={usd}
        delta={0.124}
        data={months.map((date, i) => ({ date, value: [31, 34, 33, 38, 41, 48][i] * 1000 }))}
      />
      <StatCardChart
        label="Orders"
        value={1284}
        delta={0.031}
        chartType="bar"
        size="sm"
        data={months.map((date, i) => ({ date, value: [880, 940, 1010, 1100, 1190, 1284][i] }))}
      />
      <StatCardChart
        label="Error rate"
        value={0.021}
        format={{ style: 'percent', maximumFractionDigits: 1 }}
        delta={0.004}
        deltaFormat="number"
        goodDirection="down"
        chartType="line"
        curve="step"
        showGrid
        variant="outline"
        data={months.map((date, i) => ({
          date,
          value: [0.012, 0.014, 0.013, 0.017, 0.019, 0.021][i],
        }))}
      />
    </div>
  )
}
