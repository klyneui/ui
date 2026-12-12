import Link from 'fumadocs-core/link'

import { CopyButton } from '@/components/copy-button'
import { Button } from '@/components/ui/button'

const INSTALL = 'npx shadcn@latest add @verdeui/importer-column-mapper'
const COLUMNS = 'ABCDEFGHIJKLMNOP'.split('')
const ROWS = Array.from({ length: 18 }, (_, i) => i + 1)

type SampleCell = {
  col: number
  row: number
  span?: number
  text: string
  error?: string
  /** Show the error as an open comment under the cell (only one, so it never covers data). */
  note?: boolean
}

// A few rows of a real-looking export, placed on the hero grid (col 6 = G, row 1 = first row).
const SAMPLE: SampleCell[] = [
  { col: 6, row: 3, text: 'Customer' },
  { col: 7, row: 3, span: 2, text: 'E-mail' },
  { col: 9, row: 3, text: 'Signed up' },
  { col: 6, row: 4, text: 'Ada Lovelace' },
  { col: 7, row: 4, span: 2, text: 'ada@example.com' },
  { col: 9, row: 4, text: '2024-01-05' },
  { col: 6, row: 5, text: 'Grace Hopper' },
  { col: 7, row: 5, span: 2, text: 'grace@example.com' },
  { col: 9, row: 5, text: '2024-02-29' },
  { col: 6, row: 6, text: 'Alan Turing' },
  { col: 7, row: 6, span: 2, text: 'alan@example.com' },
  { col: 9, row: 6, text: '05/04/2024', error: 'Use YYYY-MM-DD' },
  { col: 6, row: 7, text: 'Margaret H.' },
  {
    col: 7,
    row: 7,
    span: 2,
    text: 'margaret@example',
    error: 'Line 5: not a valid email',
    note: true,
  },
  { col: 9, row: 7, text: '2024-03-11' },
]

/**
 * Decorative: a messy export sitting in the hero's cells, with the invalid ones flagged the way
 * a spreadsheet marks a comment (red outline, corner triangle). Only on wide screens, where it
 * has room beside the headline.
 */
function SampleCells() {
  return (
    <div aria-hidden className="absolute inset-0 hidden text-[13px] select-none min-[1400px]:block">
      {SAMPLE.map((cell) => (
        <div
          key={`${cell.col}:${cell.row}`}
          className={
            cell.row === 3
              ? 'bg-muted/80 text-muted-foreground absolute flex items-center border px-2.5 font-medium'
              : cell.error
                ? 'bg-destructive/7 text-destructive outline-destructive absolute z-10 flex items-center px-2.5 outline-2 -outline-offset-1'
                : 'bg-background/80 absolute flex items-center border px-2.5'
          }
          style={{
            left: `calc(var(--gutter) + var(--cell-w) * ${cell.col})`,
            top: `calc(var(--cell-h) * ${cell.row})`,
            width: `calc(var(--cell-w) * ${cell.span ?? 1} + 1px)`,
            height: 'calc(var(--cell-h) + 1px)',
          }}
        >
          <span className="truncate">{cell.text}</span>
          {cell.error && (
            <span className="border-t-destructive absolute top-0 right-0 size-0 border-t-[7px] border-l-[7px] border-l-transparent" />
          )}
          {cell.note && (
            <span className="bg-foreground text-background absolute top-full left-0 mt-2 rounded-md px-2.5 py-1.5 text-xs whitespace-nowrap shadow-md">
              {cell.error}
            </span>
          )}
        </div>
      ))}
    </div>
  )
}

/**
 * The hero is drawn as a spreadsheet: column letters, row numbers and gridlines, with the
 * content sitting in the cells. Cell size is set once (--cell-w / --cell-h) so the ruler,
 * the gutter and the gridlines always line up.
 */
export function SheetHero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="border-b [--cell-h:2.25rem] [--cell-w:6.5rem] [--gutter:2.25rem] sm:[--cell-h:2.5rem] sm:[--cell-w:8rem] sm:[--gutter:3rem]"
    >
      {/* The sheet is centred in the same 1400px frame as the nav and the sections below, so
          its column B is where their content starts. */}
      <div className="relative mx-auto max-w-[1400px] overflow-hidden">
        {/* Gridlines, fading out towards the bottom-right so they never compete with the text. */}
        <div
          aria-hidden
          className="absolute inset-0 [mask-image:radial-gradient(ellipse_120%_90%_at_0%_0%,black_45%,transparent_90%)]"
          style={{
            backgroundImage:
              'linear-gradient(to right, var(--grid) 1px, transparent 1px), linear-gradient(to bottom, var(--grid) 1px, transparent 1px)',
            backgroundSize: 'var(--cell-w) var(--cell-h)',
            backgroundPosition: 'var(--gutter) var(--cell-h)',
          }}
        />

        {/* Column ruler and row gutter */}
        <div
          aria-hidden
          className="text-muted-foreground absolute inset-0 font-mono text-[11px] select-none"
        >
          <div className="bg-muted/70 absolute inset-x-0 top-0 flex h-(--cell-h) border-b [mask-image:linear-gradient(to_right,black_60%,transparent)] pl-(--gutter)">
            {COLUMNS.map((c) => (
              <span
                key={c}
                className="flex w-(--cell-w) shrink-0 items-center justify-center border-r"
              >
                {c}
              </span>
            ))}
          </div>
          <div className="bg-muted/70 absolute inset-y-0 left-0 w-(--gutter) border-r [mask-image:linear-gradient(to_bottom,black_55%,transparent)] pt-(--cell-h)">
            {ROWS.map((r) => (
              <span key={r} className="flex h-(--cell-h) items-center justify-center border-b">
                {r}
              </span>
            ))}
          </div>
          <div className="bg-muted absolute top-0 left-0 h-(--cell-h) w-(--gutter) border-r border-b" />
        </div>

        <SampleCells />

        <div className="relative pt-[calc(var(--cell-h)*3)] pr-6 pb-[calc(var(--cell-h)*3)] pl-[calc(var(--gutter)+1rem)] sm:pl-[calc(var(--gutter)+var(--cell-w))]">
          <div className="max-w-3xl">
            <h1
              id="hero-title"
              className="text-[clamp(2.75rem,7.5vw,5.25rem)] leading-[0.95] font-semibold tracking-[-0.035em] text-balance font-stretch-82%"
            >
              Spreadsheet import for shadcn apps.
            </h1>
            <p className="text-muted-foreground mt-6 max-w-[34rem] text-lg leading-relaxed text-pretty">
              Your users upload the CSV they already have. Columns are matched to your schema, every
              cell is checked, and bad rows come back with the line they&apos;re on. It installs
              with the shadcn CLI, so the code lives in your repo.
            </p>

            {/* The install command sits in a formula bar: the one place a sheet shows "code". */}
            <div className="bg-card mt-8 flex max-w-xl items-stretch overflow-hidden rounded-md border shadow-sm">
              <span className="text-muted-foreground bg-muted/60 hidden items-center border-r px-3 font-mono text-xs sm:flex">
                B7
              </span>
              <span
                aria-hidden
                className="text-muted-foreground flex items-center border-r px-3 font-serif text-sm italic"
              >
                fx
              </span>
              <code className="flex min-w-0 flex-1 items-center overflow-x-auto px-3 py-2.5 font-mono text-[13px] whitespace-nowrap">
                {INSTALL}
              </code>
              <span className="flex items-center border-l px-1">
                <CopyButton value={INSTALL} label="Copy install command" />
              </span>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <a href="#demo">Try the importer</a>
              </Button>
              <Button asChild size="lg" variant="outline" className="bg-background">
                <Link href="/docs">Read the docs</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
