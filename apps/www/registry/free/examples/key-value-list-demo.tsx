import { KeyValueList } from '@/components/key-value-list'

const items = [
  { label: 'Publishable key', value: <code>pk_live_51Nx4q2</code>, copyValue: 'pk_live_51Nx4q2' },
  {
    label: 'Webhook URL',
    value: 'https://example.com/api/webhooks',
    copyValue: 'https://example.com/api/webhooks',
  },
  { label: 'Region', value: 'eu-west-1' },
  { label: 'Created', value: '3 March 2026' },
]

export default function KeyValueListDemo() {
  return (
    <div className="grid w-full gap-6 sm:grid-cols-2">
      <section className="space-y-3">
        <h3 className="text-sm font-medium">API credentials</h3>
        <KeyValueList items={items} />
      </section>
      <section className="space-y-3">
        <h3 className="text-sm font-medium">Stacked</h3>
        <KeyValueList items={items} layout="stacked" />
      </section>
    </div>
  )
}
