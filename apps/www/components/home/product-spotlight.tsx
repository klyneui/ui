import { ArrowRightIcon, CheckIcon, TriangleAlertIcon } from 'lucide-react'
import Link from 'fumadocs-core/link'

import { products } from '@/components/home/products'
import { Button } from '@/components/ui/button'

const mapping: { from: string; to: string; ok: boolean }[] = [
  { from: 'Full name', to: 'Name', ok: true },
  { from: 'E-mail address', to: 'Email', ok: true },
  { from: 'Seats (qty)', to: 'Seats', ok: true },
  { from: 'Signed up', to: 'Joined', ok: false },
]

/**
 * Decorative: what the column mapper does, in four rows. The real thing is on the importer page.
 */
function MappingPreview() {
  return (
    <div aria-hidden className="bg-card rounded-md border text-sm shadow-sm select-none">
      <div className="text-muted-foreground bg-muted/60 grid grid-cols-[1fr_auto_1fr] gap-3 border-b px-4 py-2 text-xs font-medium">
        <span>Column in customers.csv</span>
        <span className="w-4" />
        <span>Your field</span>
      </div>
      <ul>
        {mapping.map((row) => (
          <li
            key={row.from}
            className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b px-4 py-2.5 last:border-b-0"
          >
            <span className="truncate">{row.from}</span>
            <ArrowRightIcon className="text-muted-foreground size-4" />
            <span className="flex items-center justify-between gap-2">
              <span className="truncate font-medium">{row.to}</span>
              {row.ok ? (
                <CheckIcon className="text-primary size-4 shrink-0" />
              ) : (
                <span className="text-destructive flex shrink-0 items-center gap-1 text-xs">
                  <TriangleAlertIcon className="size-3.5" />3 dates
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
      <div className="text-muted-foreground bg-muted/40 border-t px-4 py-2 text-xs">
        248 rows checked. 245 ready to import, 3 to fix.
      </div>
    </div>
  )
}

/** The live product, shown big, with the ones still to come named underneath. */
export function ProductSpotlight() {
  const upcoming = products.filter((p) => !p.url).map((p) => p.name)
  return (
    <div className="max-w-5xl">
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div>
          <h2
            id="spotlight-title"
            className="text-3xl font-semibold tracking-tight font-stretch-88%"
          >
            CSV Importer
          </h2>
          <p className="text-muted-foreground mt-3 text-pretty">
            Your users upload the spreadsheet they already have. Columns are matched to your schema,
            every cell is checked, and bad rows come back with the line they are on.
          </p>
          <ul className="mt-6 space-y-2 text-sm">
            <li>
              <span className="font-medium">Free:</span>{' '}
              <span className="text-muted-foreground">
                CSV parsing, column mapper, validation, dropzone.
              </span>
            </li>
            <li>
              <span className="font-medium">Pro:</span>{' '}
              <span className="text-muted-foreground">
                Excel files, 100k+ rows, a grid to fix errors, duplicate merging, backend adapters.
              </span>
            </li>
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/csv-importer">Try the importer</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/docs/components/importer-column-mapper">Read the docs</Link>
            </Button>
          </div>
        </div>
        <MappingPreview />
      </div>
      <p className="text-muted-foreground mt-12 border-t pt-6 text-sm">
        <span className="text-foreground font-medium">Next up:</span> {upcoming.join(', ')}.
      </p>
    </div>
  )
}
