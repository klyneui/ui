import { DynamicCodeBlock } from 'fumadocs-ui/components/dynamic-codeblock'
import { createFileRoute } from '@tanstack/react-router'
import Link from 'fumadocs-core/link'
import { HomeLayout } from 'fumadocs-ui/layouts/home'

import { ImportDemo } from '@/components/demo/import-demo'
import { PlanTable } from '@/components/home/plan-table'
import { SheetHero } from '@/components/home/sheet-hero'
import { baseOptions } from '@/lib/layout.shared'
import { gitConfig } from '@/lib/shared'

const usage = `import { z } from 'zod'
import { useCsvImport } from '@/hooks/use-csv-import'
import { FileDropzone } from '@/components/file-dropzone'
import { ColumnMapper } from '@/components/column-mapper'

const fields = [
  { key: 'name', label: 'Name', required: true },
  { key: 'email', label: 'Email', schema: z.email() },
  { key: 'seats', label: 'Seats', schema: z.coerce.number() },
]

export function ImportCustomers() {
  const importer = useCsvImport(fields)

  if (!importer.table) {
    return <FileDropzone onFile={importer.loadFile} />
  }
  return (
    <ColumnMapper
      table={importer.table}
      fields={fields}
      mapping={importer.mapping}
      onChange={importer.setColumn}
    />
  )
}

// await importer.validate()
// valid[0].data  { name: 'Ada', email: 'ada@…', seats: 12 }
// errors[0]      { line: 4, field: 'email', message: … }`

// Same width as the Fumadocs nav (--fd-layout-width: 1400px), so the page and the header share
// one centred frame. Inside it, content starts at the hero sheet's column B (gutter 3rem +
// one 8rem cell) and is capped at max-w-5xl, so every section has the same left and right edge.
const frame = 'mx-auto w-full max-w-[1400px] px-4 sm:pr-8 sm:pl-[11rem]'

export const Route = createFileRoute('/')({ component: HomePage })

function HomePage() {
  return (
    <HomeLayout
      {...baseOptions()}
      links={[
        { text: 'Docs', url: '/docs' },
        { text: 'Components', url: '/docs/components' },
      ]}
    >
      <main className="flex flex-1 flex-col">
        <SheetHero />

        <section id="demo" aria-labelledby="demo-title" className={`${frame} scroll-mt-16 py-20`}>
          <div className="mb-8 max-w-2xl">
            <h2 id="demo-title" className="text-3xl font-semibold tracking-tight font-stretch-88%">
              Try it with a messy file
            </h2>
            <p className="text-muted-foreground mt-3 text-pretty">
              Drop in your own CSV, paste cells from a spreadsheet, or start from a sample. This is
              the free version of the components, running in this tab.
            </p>
          </div>
          <div className="max-w-5xl">
            <ImportDemo />
          </div>
        </section>

        <section aria-labelledby="code-title" className="bg-muted/40 border-y">
          <div className={`${frame} py-20`}>
            <div className="grid max-w-5xl gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <div className="max-w-md">
                <h2
                  id="code-title"
                  className="text-3xl font-semibold tracking-tight font-stretch-88%"
                >
                  You write the schema. Your app gets typed rows.
                </h2>
                <p className="text-muted-foreground mt-3 text-pretty">
                  Describe the columns you need with the validation library you already use. The
                  hook handles parsing, matching and checking; the components are plain shadcn code
                  you can restyle or rewrite.
                </p>
                <ul className="mt-6 space-y-3 text-sm">
                  <li>
                    <span className="font-medium">Your files, your code.</span>{' '}
                    <span className="text-muted-foreground">
                      The CLI copies everything into your project. No runtime package, no lock-in.
                    </span>
                  </li>
                  <li>
                    <span className="font-medium">Errors users can act on.</span>{' '}
                    <span className="text-muted-foreground">
                      Each one names the field and the line in the original file.
                    </span>
                  </li>
                  <li>
                    <span className="font-medium">Nothing leaves the browser</span>{' '}
                    <span className="text-muted-foreground">
                      until your own handler sends the valid rows to your backend.
                    </span>
                  </li>
                </ul>
              </div>
              <div className="min-w-0 [&_figure]:my-0">
                <DynamicCodeBlock lang="tsx" code={usage} />
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="plans-title" className={`${frame} py-20`}>
          <div className="max-w-5xl">
            <div className="mb-8 max-w-2xl">
              <h2
                id="plans-title"
                className="text-3xl font-semibold tracking-tight font-stretch-88%"
              >
                Free to start, Pro when you need more
              </h2>
              <p className="text-muted-foreground mt-3 text-pretty">
                The core importer is open source. Pro adds the blocks that take the longest to build
                yourself, for a one-time price.
              </p>
            </div>
            <PlanTable />
            <p className="text-muted-foreground mt-4 text-sm">
              Building more than an importer? All Access ($199) covers every Klyne UI product,
              including the export and scheduler components that are on the way.
            </p>
          </div>
        </section>

        <footer className="text-muted-foreground border-t">
          <div className={`${frame} py-8`}>
            <div className="flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 text-sm">
              <span className="text-foreground font-medium">Klyne UI</span>
              <span>The core is MIT-licensed.</span>
              <nav aria-label="Footer" className="ml-auto flex gap-5">
                <Link href="/docs" className="hover:text-foreground">
                  Docs
                </Link>
                <Link href="/docs/pro" className="hover:text-foreground">
                  Pro
                </Link>
                <a
                  href={`https://github.com/${gitConfig.user}/${gitConfig.repo}`}
                  className="hover:text-foreground"
                >
                  GitHub
                </a>
              </nav>
            </div>
          </div>
        </footer>
      </main>
    </HomeLayout>
  )
}
