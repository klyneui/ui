'use client'

import * as React from 'react'

import { ColumnPickerPopover } from '@/components/column-picker'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useExport, type ExportColumnDef } from '@/hooks/use-export'

interface Order {
  id: number
  customer: string
  total: number
  placed: Date
  status: string
}

const TOTAL = 2400
const PAGE = 300
const customers = ['Ada Lovelace', 'Grace Hopper', 'Alan Turing', 'Zoë Ångström']
const statuses = ['paid', 'refunded', 'pending']

// Pretend API: one page of orders every 250 ms.
async function fetchOrders({ page, signal }: { page: number; signal: AbortSignal }) {
  await new Promise((resolve, reject) => {
    const t = setTimeout(resolve, 250)
    signal.addEventListener('abort', () => {
      clearTimeout(t)
      reject(new DOMException('Cancelled', 'AbortError'))
    })
  })
  const start = page * PAGE
  const rows: Order[] = Array.from({ length: Math.min(PAGE, TOTAL - start) }, (_, i) => {
    const id = start + i + 1
    return {
      id,
      customer: customers[id % customers.length],
      total: Math.round(((id * 37) % 500) * 100 + 999) / 100,
      placed: new Date(2026, 10, 1 + (id % 30)),
      status: statuses[id % statuses.length],
    }
  })
  return { rows, done: start + PAGE >= TOTAL, total: TOTAL }
}

const columns: ExportColumnDef<Order>[] = [
  { id: 'id', key: 'id', header: 'Order', required: true },
  { id: 'customer', key: 'customer', header: 'Customer' },
  { id: 'total', key: 'total', header: 'Total', format: (v) => (v as number).toFixed(2) },
  { id: 'placed', key: 'placed', header: 'Placed' },
  { id: 'status', key: 'status', header: 'Status', defaultVisible: false },
]

export default function UseExportDemo() {
  const exporter = useExport({ columns, fileName: 'orders', options: { dates: 'date' } })
  const { status, progress } = exporter
  const percent = progress.total ? Math.round((progress.rows / progress.total) * 100) : 0
  const running = status === 'running'

  return (
    <div className="grid w-full max-w-md gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <ColumnPickerPopover {...exporter.getColumnPickerProps()} reorderable />
        <Select
          value={exporter.options.delimiter === ';' ? 'excel' : 'csv'}
          onValueChange={(v) =>
            exporter.setOptions(
              v === 'excel' ? { delimiter: ';', bom: true } : { delimiter: ',', bom: false },
            )
          }
        >
          <SelectTrigger className="w-44" aria-label="Format">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="csv">CSV</SelectItem>
            <SelectItem value="excel">Excel (Europe)</SelectItem>
          </SelectContent>
        </Select>
        {running ? (
          <Button variant="outline" onClick={exporter.cancel}>
            Cancel
          </Button>
        ) : (
          <Button onClick={() => exporter.run(fetchOrders)}>
            Export {TOTAL.toLocaleString()} orders
          </Button>
        )}
      </div>
      {status !== 'idle' && (
        <div className="grid gap-1.5" aria-live="polite">
          <Progress value={percent} aria-valuenow={percent} aria-label="Export progress" />
          <p className="text-muted-foreground text-xs">
            {status === 'running' &&
              `Loading ${progress.rows.toLocaleString()} of ${TOTAL.toLocaleString()}…`}
            {status === 'done' && `Exported ${progress.rows.toLocaleString()} orders.`}
            {status === 'cancelled' && 'Export cancelled.'}
            {status === 'error' && exporter.error?.message}
          </p>
        </div>
      )}
    </div>
  )
}
