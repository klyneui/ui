import { createFileRoute } from '@tanstack/react-router'

import { NotFound } from '@/components/not-found'

// Prerendered to dist/client/404.html, which Cloudflare serves for unknown paths.
export const Route = createFileRoute('/404')({
  head: () => ({ meta: [{ title: 'Page not found' }, { name: 'robots', content: 'noindex' }] }),
  component: NotFound,
})
