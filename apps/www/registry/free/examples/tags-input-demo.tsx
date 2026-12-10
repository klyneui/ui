import * as React from 'react'

import { TagsInput } from '@/components/tags-input'

export default function TagsInputDemo() {
  const [emails, setEmails] = React.useState<string[]>(['ada@example.com'])

  return (
    <div className="w-full max-w-sm">
      <TagsInput
        label="Invite by email"
        placeholder="Type or paste emails"
        value={emails}
        onChange={setEmails}
        max={10}
        validate={(tag) =>
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(tag) ? undefined : `"${tag}" is not an email`
        }
      />
    </div>
  )
}
