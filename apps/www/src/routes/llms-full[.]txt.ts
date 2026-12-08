import { createFileRoute } from '@tanstack/react-router'

import { docsLlms } from '@/lib/source'

// Markdown for AI tools, prerendered to a static file at build time.
// (The prerenderer requests paths with a trailing slash, hence the replace.)
export const Route = createFileRoute('/llms-full.txt')({
  server: {
    handlers: {
      GET: async ({ request }) =>
        (await docsLlms.serve(new URL(request.url).pathname.replace(/\/$/, ''))) ??
        new Response(null, { status: 404 }),
    },
  },
})
