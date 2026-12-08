import { readdirSync } from 'node:fs'
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net'

import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { fumadocsMdx } from 'fumadocs-mdx/vite'
import { defineConfig } from 'vite'

/** Docs URLs from content/docs (index.mdx → its folder), for prerendering the Markdown copies. */
function docsUrls(dir = 'content/docs'): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.mdx'))
    .map((file) => {
      const slug = file
        .replace(/\\/g, '/')
        .replace(/(^|\/)index\.mdx$/, '')
        .replace(/\.mdx$/, '')
      return slug ? `/docs/${slug}` : '/docs'
    })
}

// Prerendering fetches pages from a temporary server in this same process. While it renders a
// batch of pages, a new connection can wait longer than Node's 250 ms per-address limit for
// "localhost"; Node then tries 127.0.0.1, where nothing listens, and the build fails at random.
setDefaultAutoSelectFamilyAttemptTimeout(10_000)

export default defineConfig({
  server: { port: 3000, strictPort: true },
  // "@/…" imports, including the registry fallbacks, come from tsconfig paths.
  resolve: { tsconfigPaths: true },
  plugins: [
    fumadocsMdx(),
    tailwindcss(),
    tanstackStart({
      // The whole site is prerendered to plain files in dist/client, served by Cloudflare.
      // Pages are found by following links; files that nothing links to are listed here.
      pages: [
        { path: '/404', prerender: { outputPath: '/404.html' } },
        { path: '/api/search' },
        { path: '/llms.txt' },
        { path: '/llms-full.txt' },
        ...docsUrls().map((url) => ({ path: `${url}.md` })),
      ],
      prerender: {
        enabled: true,
        crawlLinks: true,
        // OG images are binary: scripts/prerender-og.mjs writes them after the build.
        filter: (page) => !page.path.startsWith('/og/'),
      },
    }),
    react(),
  ],
})
