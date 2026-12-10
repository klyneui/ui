'use client'

import Link from 'fumadocs-core/link'
import type * as PageTree from 'fumadocs-core/page-tree'
import { useTreeContext } from 'fumadocs-ui/contexts/tree'
import * as React from 'react'

const PREFIX = '/docs/components/'

interface Section {
  name: React.ReactNode
  key: string
  pages: PageTree.Item[]
}

/**
 * Every component page, grouped under the same sidebar sections as in content/docs/meta.json
 * ("Importer components", "General components"). Read from the page tree, so a page added to the
 * sidebar shows up here too.
 */
export function ComponentIndex() {
  const { full } = useTreeContext()

  const sections: Section[] = []
  let current: Section | undefined
  for (const node of full.children) {
    if (node.type === 'separator') {
      current = { name: node.name, key: node.$id ?? String(node.name), pages: [] }
      sections.push(current)
    } else if (node.type === 'page' && node.url.startsWith(PREFIX) && current) {
      current.pages.push(node)
    }
  }

  return (
    <div className="not-prose flex flex-col gap-10">
      {sections
        .filter((s) => s.pages.length > 0)
        .map((section) => {
          const headingId = `component-index-${String(section.key).replace(/\W+/g, '-')}`
          return (
            <section key={section.key} aria-labelledby={headingId}>
              <h2 id={headingId} className="mb-4 text-lg font-semibold tracking-tight">
                {section.name}
              </h2>
              <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
                {section.pages.map((page) => (
                  <li key={page.url}>
                    <Link
                      href={page.url}
                      className="text-fd-foreground hover:text-fd-primary font-medium underline-offset-4 hover:underline"
                    >
                      {page.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
    </div>
  )
}
