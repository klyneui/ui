import { CheckIcon, MinusIcon } from 'lucide-react'
import Link from 'fumadocs-core/link'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type Cell = 'yes' | 'no' | 'soon'

// Prices are the planned launch prices (see CLAUDE.md); update when Gumroad is live.
type Row = { feature: string; detail?: string; free: Cell; pro: Cell; all?: Cell }

const rows: Row[] = [
  {
    feature: 'CSV and TSV parsing',
    detail: 'Any delimiter, byte-order marks, line breaks inside quotes',
    free: 'yes',
    pro: 'yes',
  },
  {
    feature: 'Column matching',
    detail: 'Fuzzy header names and your own aliases',
    free: 'yes',
    pro: 'yes',
  },
  {
    feature: 'Cell validation',
    detail: 'Zod, Valibot, ArkType or any Standard Schema',
    free: 'yes',
    pro: 'yes',
  },
  { feature: 'Errors with the line number from the file', free: 'yes', pro: 'yes' },
  { feature: 'Clean and rejected CSV downloads', free: 'yes', pro: 'yes' },
  { feature: 'Drag-and-drop file dropzone', free: 'yes', pro: 'yes' },
  { feature: 'Import wizard block', free: 'no', pro: 'yes' },
  { feature: 'Excel (.xlsx) files', free: 'no', pro: 'yes' },
  { feature: 'Large files (100k+ rows) without freezing the page', free: 'no', pro: 'yes' },
  { feature: 'Fix errors in an editable grid', free: 'no', pro: 'yes' },
  { feature: 'Find and merge duplicate rows', free: 'no', pro: 'yes' },
  {
    feature: 'Backend adapters',
    detail: 'Server Actions, Supabase, Prisma, Drizzle',
    free: 'no',
    pro: 'yes',
  },
]

// Only shown with the All Access column: what it adds beyond the importer.
const allAccessRows: Row[] = [
  {
    feature: 'Pro blocks for every other product',
    detail: 'Data Export, Resource Scheduler, Bulk Edit and Data Cleanup, as each one ships',
    free: 'no',
    pro: 'no',
    all: 'soon',
  },
]

function Mark({ value }: { value: Cell }) {
  if (value === 'yes') {
    return <CheckIcon className="text-primary mx-auto size-4" aria-label="Included" />
  }
  if (value === 'soon') {
    return (
      <Badge variant="outline" className="mx-auto font-normal">
        Soon
      </Badge>
    )
  }
  return <MinusIcon className="text-muted-foreground/60 mx-auto size-4" aria-label="Not included" />
}

/**
 * Free vs Pro for the CSV importer. With `allAccess`, adds the All Access column and the rows
 * it adds (used on the pricing page).
 */
export function PlanTable({ allAccess = false }: { allAccess?: boolean }) {
  const shown = allAccess ? [...rows, ...allAccessRows] : rows
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <caption className="sr-only">
          {allAccess
            ? 'What the Free, Pro and All Access licences include'
            : 'What the free and Pro licences include'}
        </caption>
        <thead>
          <tr className="bg-muted/50 border-b align-bottom">
            <th scope="col" className="p-3 text-left font-medium sm:p-4">
              <span className="sr-only">Feature</span>
            </th>
            <PlanHeading
              name="Free"
              price="$0"
              note="MIT licence, public repo"
              action={
                <Button asChild variant="outline" size="sm" className="w-full">
                  <Link href="/docs/installation">Install</Link>
                </Button>
              }
            />
            <PlanHeading
              name="Pro"
              price="$99"
              note="One-time payment"
              highlight
              action={
                <Button asChild size="sm" className="w-full">
                  <Link href="/docs/pro">Get Pro</Link>
                </Button>
              }
            />
            {allAccess && (
              <PlanHeading
                name="All Access"
                divider
                price="$199"
                note="Every product, one payment"
                action={
                  <Button asChild variant="outline" size="sm" className="w-full">
                    <Link href="/docs/pro">Get All Access</Link>
                  </Button>
                }
              />
            )}
          </tr>
        </thead>
        <tbody>
          {shown.map((row) => (
            <tr key={row.feature} className="border-b last:border-0">
              <th scope="row" className="p-3 text-left font-normal sm:p-4">
                <span className="block font-medium">{row.feature}</span>
                {row.detail && (
                  <span className="text-muted-foreground block text-xs">{row.detail}</span>
                )}
              </th>
              <td className="w-20 p-3 text-center sm:w-44 sm:p-4">
                <Mark value={row.free} />
              </td>
              <td className="bg-primary/4 w-20 border-l p-3 text-center sm:w-44 sm:p-4">
                <Mark value={row.pro} />
              </td>
              {allAccess && (
                <td className="w-20 border-l p-3 text-center sm:w-44 sm:p-4">
                  <Mark value={row.all ?? row.pro} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function PlanHeading({
  name,
  price,
  note,
  action,
  highlight = false,
  divider = false,
}: {
  name: string
  price: string
  note: string
  action: React.ReactNode
  highlight?: boolean
  /** Border on the left, for a column after the highlighted one. */
  divider?: boolean
}) {
  return (
    <th
      scope="col"
      className={cn(
        'w-20 space-y-3 p-3 text-left font-normal sm:w-44 sm:p-4',
        highlight && 'bg-primary/6 border-l',
        divider && 'border-l',
      )}
    >
      <span className="block text-sm font-medium">{name}</span>
      <span className="block text-2xl font-semibold tracking-tight font-stretch-85% sm:text-3xl">
        {price}
      </span>
      <span className="text-muted-foreground hidden text-xs sm:block">{note}</span>
      <span className="block pt-1">{action}</span>
    </th>
  )
}
