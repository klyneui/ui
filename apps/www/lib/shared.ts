import { createGetUrl } from 'fumadocs-core/source'

export const appName = 'Verde UI'

// Public site URL, used for social preview images and canonical links.
// TODO: set VITE_SITE_URL (or change the fallback) once the domain is live.
export const siteUrl = import.meta.env.VITE_SITE_URL || 'https://example.com'
// Where the private Pro previews live, embedded with <ProEmbed />.
// Set VITE_PRO_PREVIEW_URL in CI once it is deployed.
export const proPreviewUrl =
  import.meta.env.VITE_PRO_PREVIEW_URL ||
  (import.meta.env.DEV ? 'http://localhost:3001' : 'https://preview.example.com')
export const docsRoute = '/docs'
export const docsImageRoute = '/og/docs'

// fill this with your actual GitHub info, for example:
export const gitConfig = {
  user: 'verdeui', // GitHub organisation
  repo: 'ui', // the PUBLIC mirror
  branch: 'main',
}

const getImageUrl = createGetUrl(docsImageRoute)

export function getPageImageUrl(page: { slugs: string[]; locale?: string }) {
  const segments = [...page.slugs, 'image.png']

  return { segments, url: getImageUrl(segments, page.locale) }
}
