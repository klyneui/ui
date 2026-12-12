'use client'

import * as React from 'react'

import { downloadFile, exportFileName, toCsv, type ExportColumn } from '@/lib/export'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface Contact {
  name: string
  email: string
  joined: Date
  spend: number
  note: string
}

const contacts: Contact[] = [
  {
    name: 'Zoë Ångström',
    email: 'zoe@example.se',
    joined: new Date(2025, 2, 4),
    spend: 1240.5,
    note: 'Prefers email',
  },
  {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    joined: new Date(2024, 10, 27),
    spend: 980,
    note: 'Said "call me Ada"',
  },
  {
    name: 'Mallory',
    email: 'mallory@example.com',
    joined: new Date(2026, 0, 9),
    spend: 0,
    note: '=HYPERLINK("http://evil.example")',
  },
]

const columns: ExportColumn<Contact>[] = [
  { key: 'name', header: 'Name' },
  { key: 'email', header: 'Email' },
  { key: 'joined', header: 'Joined' },
  { key: 'spend', header: 'Spend (EUR)', format: (v) => (v as number).toFixed(2) },
  { key: 'note', header: 'Note' },
]

export default function ExportCoreDemo() {
  const [preset, setPreset] = React.useState<'standard' | 'excel-eu' | 'tsv'>('standard')
  const options =
    preset === 'excel-eu'
      ? { delimiter: ';', bom: true, dates: 'date' as const }
      : preset === 'tsv'
        ? { delimiter: '\t', dates: 'date' as const }
        : { dates: 'date' as const }
  const csv = toCsv(contacts, columns, options)

  return (
    <div className="grid w-full max-w-2xl gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={preset} onValueChange={(v) => setPreset(v as typeof preset)}>
          <SelectTrigger className="w-48" aria-label="Format">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="standard">CSV (comma)</SelectItem>
            <SelectItem value="excel-eu">Excel, Europe (semicolon)</SelectItem>
            <SelectItem value="tsv">Tab-separated</SelectItem>
          </SelectContent>
        </Select>
        <Button
          onClick={() =>
            downloadFile(
              csv,
              exportFileName('contacts', { extension: preset === 'tsv' ? 'tsv' : 'csv' }),
              preset === 'tsv' ? 'text/tab-separated-values;charset=utf-8' : undefined,
            )
          }
        >
          Download
        </Button>
      </div>
      <pre className="bg-muted overflow-x-auto rounded-lg p-3 text-xs leading-relaxed">
        {csv.replace('﻿', '').replaceAll('\t', '  →  ')}
      </pre>
    </div>
  )
}
