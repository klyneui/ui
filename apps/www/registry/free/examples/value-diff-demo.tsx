import { ValueDiffList } from '@/components/value-diff'

const usd = (value: unknown) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value as number)

export default function ValueDiffDemo() {
  return (
    <div className="w-full max-w-md rounded-lg border p-4">
      <ValueDiffList
        fields={[
          { label: 'Status', before: 'Draft', after: 'Paid' },
          { label: 'Amount', before: 1200, after: 1350.5, format: usd },
          { label: 'Terms', before: 'Net 30 days', after: 'Net 60 days' },
          { label: 'Owner', before: 'Ada Lovelace', after: 'Ada Lovelace' },
          { label: 'Email', before: null, after: 'billing@acme.test' },
          { label: 'Tags', before: ['vip', 'eu'], after: ['vip', 'eu', 'priority'] },
        ]}
      />
    </div>
  )
}
