import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// The sidebar lists component pages by hand (importer vs general), so a new page that isn't added
// to content/docs/meta.json would be hidden.
describe('docs sidebar', () => {
  it('lists every component page exactly once', () => {
    const docs = join(process.cwd(), 'content/docs')
    const pages = (JSON.parse(readFileSync(join(docs, 'meta.json'), 'utf8')) as { pages: string[] })
      .pages
    const listed = pages.filter((p) => p.startsWith('components/'))
    const files = readdirSync(join(docs, 'components'))
      .filter((f) => f.endsWith('.mdx'))
      .map((f) => `components/${f.replace(/\.mdx$/, '')}`)

    expect([...listed].sort()).toEqual([...files].sort())
    expect(new Set(listed).size).toBe(listed.length)
  })
})
