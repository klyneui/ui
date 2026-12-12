'use client'

import { ExportButton } from '@/components/export-button'

const rows = [
  { sku: 'WID-2041', name: 'Steel widget, 40 mm', stock: 128 },
  { sku: 'WID-2042', name: 'Steel widget, 60 mm', stock: 0 },
]

// Pretend API: 6 pages of 500 rows, one every 300 ms.
async function loadAll({ page, signal }: { page: number; signal: AbortSignal }) {
  await new Promise((resolve, reject) => {
    const t = setTimeout(resolve, 300)
    signal.addEventListener('abort', () => {
      clearTimeout(t)
      reject(new DOMException('Cancelled', 'AbortError'))
    })
  })
  const pageRows = Array.from({ length: 500 }, (_, i) => ({
    sku: `SKU-${page * 500 + i + 1}`,
    stock: (i * 7) % 90,
  }))
  return { rows: pageRows, done: page === 5, total: 3000 }
}

export default function ExportButtonOptionsDemo() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <ExportButton rows={rows} fileName="stock" />
      <ExportButton rows={rows} fileName="stock" iconOnly variant="ghost" />
      <ExportButton
        source={loadAll}
        fileName="inventory"
        variant="default"
        labels={{ export: 'Export 3,000 rows' }}
      />
      <ExportButton rows={[]} />
    </div>
  )
}
