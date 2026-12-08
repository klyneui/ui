import { createFileRoute } from '@tanstack/react-router'
import { generateOGImage } from 'fumadocs-ui/og/takumi'

import { appName } from '@/lib/shared'
import { source } from '@/lib/source'

// Social preview image for each docs page. Written to dist/client by scripts/prerender-og.mjs
// after the build (the prerenderer reads responses as text, which would corrupt the PNG).
export const Route = createFileRoute('/og/docs/$')({
  server: {
    handlers: {
      GET: ({ params }) => {
        const slugs = (params._splat ?? '').split('/').filter(Boolean).slice(0, -1)
        const page = source.getPage(slugs)
        if (!page) return new Response(null, { status: 404 })

        return generateOGImage({
          title: page.data.title,
          // The image font has no arrow glyph: "Upload → review" becomes "Upload, review".
          description: page.data.description?.replace(/\s*→\s*/g, ', '),
          site: appName,
          format: 'png',
        })
      },
    },
  },
})
