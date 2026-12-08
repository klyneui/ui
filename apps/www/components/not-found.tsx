import Link from 'fumadocs-core/link'
import { HomeLayout } from 'fumadocs-ui/layouts/home'

import { baseOptions } from '@/lib/layout.shared'

export function NotFound() {
  return (
    <HomeLayout {...baseOptions()}>
      <main className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-24 text-center">
        <p className="text-muted-foreground font-mono text-sm">404</p>
        <h1 className="text-2xl font-semibold tracking-tight">This page doesn't exist</h1>
        <p className="text-muted-foreground">
          <Link href="/docs" className="text-foreground underline underline-offset-4">
            Go to the docs
          </Link>{' '}
          or{' '}
          <Link href="/" className="text-foreground underline underline-offset-4">
            the home page
          </Link>
          .
        </p>
      </main>
    </HomeLayout>
  )
}
