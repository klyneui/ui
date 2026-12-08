import { createFileRoute } from '@tanstack/react-router'
import { createFromSource } from 'fumadocs-core/search/server'

import { source } from '@/lib/source'

// Prerendered once at build time into a static index (dist/client/api/search), which
// components/search.tsx downloads and searches in the browser.
const server = createFromSource(source)

export const Route = createFileRoute('/api/search')({
  server: { handlers: { GET: () => server.staticGET() } },
})
