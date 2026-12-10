import * as React from 'react'

import { CopyButton } from '@/components/copy-button'
import { Input } from '@/components/ui/input'

const API_KEY = 'sk_live_4eC39HqLyjWDarjtT1zdp7dc'

export default function CopyButtonDemo() {
  const [draft, setDraft] = React.useState('Order #1042')

  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <div className="flex items-center gap-1 rounded-md border pr-1">
        <Input
          readOnly
          aria-label="API key"
          value={API_KEY}
          className="border-0 font-mono shadow-none focus-visible:ring-0"
        />
        <CopyButton value={API_KEY} label="Copy API key" />
      </div>
      <div className="flex items-center gap-2">
        <Input aria-label="Note" value={draft} onChange={(e) => setDraft(e.target.value)} />
        <CopyButton value={() => draft} label="Copy note" variant="outline" />
      </div>
    </div>
  )
}
