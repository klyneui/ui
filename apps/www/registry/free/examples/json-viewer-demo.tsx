import { JsonViewer } from '@/components/json-viewer'

const result = {
  import: {
    id: 'imp_8f2c41',
    file: 'crm-contacts.csv',
    importedAt: '2026-03-03T09:41:00Z',
    rowsImported: 2,
    rowsRejected: 0,
    dryRun: false,
  },
  rows: [
    {
      'first name': 'Ada',
      'last name': 'Lovelace',
      email: 'ada@example.com',
      company: 'Analytical Engines Ltd',
      dealValue: 12500,
      subscribed: true,
      tags: ['enterprise', 'q2'],
    },
    {
      'first name': 'Zoë',
      'last name': 'Okafor',
      email: 'zoe@example.com',
      company: null,
      dealValue: 980.5,
      subscribed: false,
      tags: [],
    },
  ],
}

export default function JsonViewerDemo() {
  return (
    <div className="w-full max-w-xl">
      <JsonViewer data={result} rootName="result" defaultExpandDepth={3} />
    </div>
  )
}
