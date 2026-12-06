import Link from 'next/link'

import { ImportDemo } from '@/components/demo/import-demo'

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col items-center gap-8 px-4 py-16 text-center">
      <div className="max-w-2xl space-y-4">
        <p className="text-fd-muted-foreground text-sm font-medium tracking-wide uppercase">
          Klyne UI
        </p>
        <h1 className="text-4xl font-bold tracking-tight">The hard components, done right.</h1>
        <p className="text-fd-muted-foreground text-lg">
          Production-ready shadcn components for data-heavy apps. Install with one command, own the
          code.
        </p>
      </div>

      <section className="w-full max-w-3xl space-y-4">
        <div className="space-y-2">
          <h2 className="text-2xl font-semibold">CSV Importer</h2>
          <p className="text-fd-muted-foreground">
            Parse, map and validate spreadsheets. Try it with your messiest file.
          </p>
          <code className="bg-fd-muted inline-block rounded-md px-3 py-1.5 text-sm">
            npx shadcn@latest add @klyneui/column-mapper
          </code>
        </div>
        <ImportDemo />
        <p>
          <Link href="/docs" className="font-medium underline">
            Read the docs →
          </Link>
        </p>
      </section>
    </main>
  )
}
