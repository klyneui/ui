'use client'

import { ExportButton } from '@/components/export-button'
import type { ExportColumnDef } from '@/hooks/use-export'

interface Contact {
  name: string
  email: string
  company: string
  joined: Date
}

const contacts: Contact[] = [
  {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    company: 'Analytical Engines',
    joined: new Date(2024, 10, 27),
  },
  {
    name: 'Grace Hopper',
    email: 'grace@example.com',
    company: 'Navy Computing',
    joined: new Date(2025, 1, 3),
  },
  {
    name: 'Zoë Ångström',
    email: 'zoe@example.se',
    company: 'Nordlys AB',
    joined: new Date(2025, 6, 14),
  },
  {
    name: 'Alan Turing',
    email: 'alan@example.co.uk',
    company: 'Bletchley Labs',
    joined: new Date(2026, 0, 9),
  },
]
const selected = contacts.slice(0, 2)

const columns: ExportColumnDef<Contact>[] = [
  { id: 'name', key: 'name', header: 'Name' },
  { id: 'email', key: 'email', header: 'Email' },
  { id: 'company', key: 'company', header: 'Company' },
  { id: 'joined', key: 'joined', header: 'Joined' },
]

export default function ExportButtonDemo() {
  return (
    <div className="flex w-full max-w-md items-center justify-between gap-3 rounded-lg border px-3 py-2">
      <span className="text-muted-foreground text-sm">
        {contacts.length} contacts · {selected.length} selected
      </span>
      <ExportButton
        fileName="contacts"
        columns={columns}
        options={{ dates: 'date' }}
        formats={['csv', 'excel', 'tsv']}
        scopes={[
          { id: 'all', label: 'All contacts', rows: contacts },
          { id: 'selected', label: 'Selected', rows: selected },
        ]}
      />
    </div>
  )
}
