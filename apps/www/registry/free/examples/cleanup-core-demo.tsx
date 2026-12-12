'use client'

import * as React from 'react'

import { detectKind, normalizeValues, type CleanupKind } from '@/lib/cleanup'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

const samples: Record<Exclude<CleanupKind, 'text'>, string[]> = {
  email: ['  Ada@Example.COM ', 'mailto:grace@example.org', 'katherine@gmial.com', 'not-an-email'],
  phone: ['07400 123456', '0044 7400 123456', '+1 415-555-2671', '12345'],
  name: ['  ada   lovelace ', 'GRACE HOPPER', 'ronald mcdonald', 'ludwig van beethoven'],
  date: ['25/12/2026', 'December 12, 2026', '03/04/2026', '31/02/2026'],
}

export default function CleanupCoreDemo() {
  const [column, setColumn] = React.useState<keyof typeof samples>('email')
  const values = samples[column]
  const kind = detectKind('', values)
  const { results, changed, invalid } = normalizeValues(values, kind, {
    phone: { defaultCountry: 'GB' },
  })

  return (
    <div className="w-full max-w-2xl space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Select value={column} onValueChange={(v) => setColumn(v as keyof typeof samples)}>
          <SelectTrigger className="w-44" aria-label="Sample column">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="email">Emails</SelectItem>
            <SelectItem value="phone">Phone numbers</SelectItem>
            <SelectItem value="name">Names</SelectItem>
            <SelectItem value="date">Dates</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-muted-foreground text-sm">
          Detected <span className="text-foreground font-medium">{kind}</span> · {changed} fixed ·{' '}
          {invalid} invalid
        </p>
      </div>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Before</TableHead>
              <TableHead>After</TableHead>
              <TableHead className="w-24">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {results.map((r, i) => (
              <TableRow key={i}>
                <TableCell className="text-muted-foreground font-mono text-xs whitespace-pre">
                  {JSON.stringify(values[i])}
                </TableCell>
                <TableCell>
                  <div className="font-mono text-xs">{r.value}</div>
                  {r.reason && <div className="text-muted-foreground text-xs">{r.reason}</div>}
                </TableCell>
                <TableCell>
                  {!r.valid ? (
                    <Badge variant="destructive">Invalid</Badge>
                  ) : r.changed ? (
                    <Badge>Fixed</Badge>
                  ) : (
                    <Badge variant="outline">OK</Badge>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
