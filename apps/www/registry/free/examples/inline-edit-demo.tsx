import * as React from 'react'

import { InlineEdit } from '@/components/inline-edit'

export default function InlineEditDemo() {
  const [name, setName] = React.useState('Quarterly import')

  return (
    <div className="flex w-full max-w-sm flex-col gap-2">
      <InlineEdit
        label="Project name"
        placeholder="Name this project"
        value={name}
        validate={(next) => (next.trim() ? undefined : 'A project name is required')}
        onSave={async (next) => {
          await new Promise((resolve) => setTimeout(resolve, 600))
          if (next.trim().toLowerCase() === 'error')
            throw new Error('The server rejected that name')
          setName(next.trim())
        }}
      />
      <p className="text-muted-foreground px-3 text-sm">
        Try saving the name &quot;error&quot; to see a failed save.
      </p>
    </div>
  )
}
