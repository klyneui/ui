import { createFileRoute } from '@tanstack/react-router'
import Link from 'fumadocs-core/link'
import { HomeLayout } from 'fumadocs-ui/layouts/home'

import { ProductSpotlight } from '@/components/home/product-spotlight'
import { SiteFooter, frame, siteLinks } from '@/components/home/site-chrome'
import { Button } from '@/components/ui/button'
import { baseOptions } from '@/lib/layout.shared'
import KeyValueListDemo from '@/registry/free/examples/key-value-list-demo'
import TagsInputDemo from '@/registry/free/examples/tags-input-demo'
import UsageMeterDemo from '@/registry/free/examples/usage-meter-demo'

const showcase = [
  { name: 'Usage meter', url: '/docs/components/usage-meter', Demo: UsageMeterDemo },
  { name: 'Tags input', url: '/docs/components/tags-input', Demo: TagsInputDemo },
  { name: 'Key-value list', url: '/docs/components/key-value-list', Demo: KeyValueListDemo },
]

const principles = [
  {
    title: 'The code is yours',
    body: 'The shadcn CLI copies every file into your repo. No runtime package to upgrade, nothing to eject from.',
  },
  {
    title: 'Built on your shadcn setup',
    body: 'Components use the primitives and theme you already have, so they match the rest of your app in light and dark mode.',
  },
  {
    title: 'Made for messy, real data',
    body: 'Odd encodings, 100,000-row files, half-filled forms. The edge cases are handled and tested, not left for you to find.',
  },
]

export const Route = createFileRoute('/')({ component: HomePage })

function HomePage() {
  return (
    <HomeLayout {...baseOptions()} links={siteLinks}>
      <main className="flex flex-1 flex-col">
        <section aria-labelledby="hero-title" className="border-b">
          <div className={`${frame} pt-20 pb-16 sm:pt-28`}>
            <div className="max-w-5xl">
              <h1
                id="hero-title"
                className="max-w-4xl text-[clamp(2.75rem,7vw,5rem)] leading-[0.95] font-semibold tracking-[-0.035em] text-balance font-stretch-82%"
              >
                The hard parts of data-heavy apps, as shadcn components.
              </h1>
              <p className="text-muted-foreground mt-6 max-w-xl text-lg leading-relaxed text-pretty">
                Imports, exports, schedules and bulk edits take weeks to get right. Verde UI ships
                them as components you install with the shadcn CLI and own outright. The basics are
                free; Pro blocks are a one-time purchase.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <Link href="/csv-importer">See the CSV importer</Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href="/docs/components">Browse components</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="spotlight-title" className={`${frame} py-20`}>
          <ProductSpotlight />
        </section>

        <section aria-labelledby="components-title" className="bg-muted/40 border-y">
          <div className={`${frame} py-20`}>
            <div className="max-w-5xl">
              <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div className="max-w-2xl">
                  <h2
                    id="components-title"
                    className="text-3xl font-semibold tracking-tight font-stretch-88%"
                  >
                    Free components for everyday screens
                  </h2>
                  <p className="text-muted-foreground mt-3 text-pretty">
                    The small pieces every data app needs, MIT-licensed. These are the real
                    components, running on this page.
                  </p>
                </div>
                <Button asChild variant="outline">
                  <Link href="/docs/components">All components</Link>
                </Button>
              </div>
              <div className="bg-background grid overflow-hidden rounded-md border lg:grid-cols-3">
                {showcase.map(({ name, url, Demo }) => (
                  <figure
                    key={name}
                    className="flex min-w-0 flex-col border-b last:border-b-0 lg:border-r lg:border-b-0 lg:last:border-r-0"
                  >
                    <div className="flex flex-1 items-center justify-center p-6 sm:p-8">
                      <Demo />
                    </div>
                    <figcaption className="bg-muted/40 border-t px-4 py-2.5 text-sm">
                      <Link href={url} className="font-medium underline-offset-4 hover:underline">
                        {name}
                      </Link>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="principles-title">
          <div className={`${frame} py-20`}>
            <div className="max-w-5xl">
              <h2
                id="principles-title"
                className="max-w-2xl text-3xl font-semibold tracking-tight font-stretch-88%"
              >
                Install it like shadcn. Keep it like your own code.
              </h2>
              <dl className="mt-10 grid gap-8 sm:grid-cols-3">
                {principles.map((p) => (
                  <div key={p.title}>
                    <dt className="font-medium">{p.title}</dt>
                    <dd className="text-muted-foreground mt-2 text-sm leading-relaxed text-pretty">
                      {p.body}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        <section aria-labelledby="pricing-title" className={`${frame} border-t py-20`}>
          <div className="flex max-w-5xl flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <h2
                id="pricing-title"
                className="text-3xl font-semibold tracking-tight font-stretch-88%"
              >
                Free to start, pay once for Pro
              </h2>
              <p className="text-muted-foreground mt-3 text-pretty">
                The core of every product is open source. Pro adds the blocks that take longest to
                build yourself: $99 for one product, or $199 for everything, including what ships
                next.
              </p>
            </div>
            <Button asChild size="lg">
              <Link href="/pricing">See pricing</Link>
            </Button>
          </div>
        </section>

        <SiteFooter />
      </main>
    </HomeLayout>
  )
}
