import { createFileRoute } from '@tanstack/react-router'
import { HomeLayout } from 'fumadocs-ui/layouts/home'

import { PlanTable } from '@/components/home/plan-table'
import { SiteFooter, frame, siteLinks } from '@/components/home/site-chrome'
import { baseOptions } from '@/lib/layout.shared'

const questions = [
  {
    q: 'Is it really a one-time payment?',
    a: 'Yes. You pay once and keep the code. There is no subscription.',
  },
  {
    q: 'What does All Access include that Pro does not?',
    a: 'Pro covers the CSV importer. All Access covers every Verde UI product: the importer now, and Data Export, Resource Scheduler, Bulk Edit and Data Cleanup as each one ships.',
  },
  {
    q: 'Do I need Pro to use the free components?',
    a: 'No. The free components are MIT-licensed and work on their own. Pro blocks build on them.',
  },
]

export const Route = createFileRoute('/pricing')({
  component: PricingPage,
  head: () => ({ meta: [{ title: 'Pricing | Verde UI' }] }),
})

function PricingPage() {
  return (
    <HomeLayout {...baseOptions()} links={siteLinks}>
      <main className="flex flex-1 flex-col">
        <section aria-labelledby="pricing-title" className={`${frame} pt-20 pb-16 sm:pt-24`}>
          <div className="max-w-5xl">
            <div className="mb-10 max-w-2xl">
              <h1
                id="pricing-title"
                className="text-[clamp(2.5rem,6vw,4rem)] leading-[0.95] font-semibold tracking-[-0.03em] text-balance font-stretch-82%"
              >
                Pay once. Own the code.
              </h1>
              <p className="text-muted-foreground mt-5 text-lg leading-relaxed text-pretty">
                Start with the free components. Buy Pro when you need the blocks that take longest
                to build, or All Access for every product, including the ones on the way.
              </p>
            </div>
            <PlanTable allAccess />
          </div>
        </section>

        <section aria-labelledby="faq-title" className="bg-muted/40 border-t">
          <div className={`${frame} py-20`}>
            <div className="max-w-5xl">
              <h2 id="faq-title" className="text-3xl font-semibold tracking-tight font-stretch-88%">
                Questions
              </h2>
              <dl className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">
                {questions.map(({ q, a }) => (
                  <div key={q}>
                    <dt className="font-medium">{q}</dt>
                    <dd className="text-muted-foreground mt-2 text-sm leading-relaxed text-pretty">
                      {a}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        <SiteFooter />
      </main>
    </HomeLayout>
  )
}
