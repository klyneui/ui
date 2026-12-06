import { createFromSource } from 'fumadocs-core/search/server'

import { source } from '@/lib/source'

// Built once at build time into a static index (out/api/search) for the static export.
export const revalidate = false
export const { staticGET: GET } = createFromSource(source)
