import { cleanup, render, screen, within } from '@testing-library/react'
import { FrameworkProvider } from 'fumadocs-core/framework'
import type * as PageTree from 'fumadocs-core/page-tree'
import { TreeContextProvider } from 'fumadocs-ui/contexts/tree'
import { afterEach, describe, expect, it } from 'vitest'

import { ComponentIndex } from '@/components/component-index'

afterEach(cleanup)

const page = (name: string, url: string): PageTree.Item => ({ type: 'page', name, url })

const tree: PageTree.Root = {
  name: 'Docs',
  children: [
    page('Introduction', '/docs'),
    page('Components', '/docs/components'),
    { type: 'separator', name: 'Importer components' },
    page('Column mapper', '/docs/components/column-mapper'),
    page('Fix-errors grid (Pro)', '/docs/components/fix-errors-grid'),
    { type: 'separator', name: 'General components' },
    page('Copy button', '/docs/components/copy-button'),
    page('JSON viewer', '/docs/components/json-viewer'),
    { type: 'separator', name: 'Blocks (Pro)' },
    page('Import wizard', '/docs/blocks/import-wizard'),
  ],
}

function renderIndex() {
  return render(
    <FrameworkProvider
      usePathname={() => '/docs/components'}
      useParams={() => ({})}
      useRouter={() => ({ push: () => {}, refresh: () => {} })}
    >
      <TreeContextProvider tree={tree}>
        <ComponentIndex />
      </TreeContextProvider>
    </FrameworkProvider>,
  )
}

describe('ComponentIndex', () => {
  it('groups component pages under their sidebar sections', () => {
    renderIndex()
    const general = screen.getByRole('region', { name: 'General components' })
    expect(
      within(general)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['Copy button', 'JSON viewer'])
    expect(within(general).getByRole('link', { name: 'JSON viewer' }).getAttribute('href')).toBe(
      '/docs/components/json-viewer',
    )
    expect(screen.getByRole('region', { name: 'Importer components' })).toBeTruthy()
  })

  it('leaves out the overview page itself and sections without components', () => {
    renderIndex()
    expect(screen.queryByRole('region', { name: 'Blocks (Pro)' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Components' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Import wizard' })).toBeNull()
  })
})
