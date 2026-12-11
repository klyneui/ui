import { StatCardChart } from '@/components/stat-card-chart'

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const visitors = [1840, 2120, 1990, 2460, 2380, 1620, 1710]
const lastWeek = [1700, 1810, 1920, 2050, 2010, 1500, 1580]

export default function StatCardChartDemo() {
  return (
    <StatCardChart
      className="w-full max-w-md"
      label="Visitors"
      value={visitors.reduce((a, b) => a + b, 0)}
      previousValue={lastWeek.reduce((a, b) => a + b, 0)}
      deltaLabel="vs last week"
      data={days.map((date, i) => ({ date, value: visitors[i], previous: lastWeek[i] }))}
      compareKey="previous"
      seriesLabel="This week"
      compareLabel="Last week"
      showXAxis
      height={140}
    />
  )
}
