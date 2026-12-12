'use client'

import * as React from 'react'

import { BulkSelectionBar } from '@/components/bulk-selection-bar'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'

const invoices = Array.from({ length: 6 }, (_, i) => ({
  id: `INV-${1040 + i}`,
  customer: ['Northwind', 'Contoso', 'Fabrikam', 'Tailspin', 'Wide World', 'Litware'][i]!,
}))

export default function BulkSelectionBarDemo() {
  const [selected, setSelected] = React.useState<Set<string>>(new Set(['INV-1041', 'INV-1043']))
  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <div className="flex w-full max-w-md flex-col gap-3">
      <BulkSelectionBar
        count={selected.size}
        total={invoices.length}
        onSelectAll={() => setSelected(new Set(invoices.map((i) => i.id)))}
        onClear={() => setSelected(new Set())}
        alwaysVisible
      >
        <Button size="sm" variant="outline" disabled={selected.size === 0}>
          Mark as paid
        </Button>
        <Button size="sm" variant="outline" disabled={selected.size === 0}>
          Send reminder
        </Button>
      </BulkSelectionBar>
      <ul className="divide-y rounded-md border text-sm">
        {invoices.map((inv) => (
          <li key={inv.id} className="flex items-center gap-3 px-3 py-2">
            <Checkbox
              checked={selected.has(inv.id)}
              onCheckedChange={() => toggle(inv.id)}
              aria-label={`Select ${inv.id}`}
            />
            <span className="font-medium">{inv.id}</span>
            <span className="text-muted-foreground">{inv.customer}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
