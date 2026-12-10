import { UsageMeter } from '@/components/usage-meter'

const format = (n: number) => n.toLocaleString('en-US')

export default function UsageMeterDemo() {
  return (
    <div className="w-full max-w-sm space-y-6">
      <UsageMeter label="Rows imported" used={4200} limit={10000} unit="rows" format={format} />
      <UsageMeter label="Storage" used={8600} limit={10000} unit="MB" format={format} />
      <UsageMeter label="API calls" used={11200} limit={10000} unit="calls" format={format} />
    </div>
  )
}
