import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { FrameworkProvider } from 'fumadocs-core/framework'
import { afterEach, describe, expect, it } from 'vitest'

import { products } from '@/components/home/products'
import { ProductsDropdown, ProductsList, siteLinks } from '@/components/home/site-chrome'

afterEach(cleanup)

describe('siteLinks', () => {
  it('opens with Products: a dropdown in the header, a list in the mobile menu', () => {
    expect(siteLinks[0]).toMatchObject({ type: 'custom', on: 'nav' })
    expect(siteLinks[1]).toMatchObject({ type: 'menu', on: 'menu', text: 'Products' })
  })

  it('links components, docs and pricing', () => {
    const urls = siteLinks.flatMap((item) => ('url' in item && item.url ? [item.url] : []))
    expect(urls).toEqual(['/docs/components', '/docs', '/pricing'])
  })
})

describe('ProductsList', () => {
  it('lists every product, linking only the live ones', () => {
    render(
      <FrameworkProvider
        usePathname={() => '/'}
        useParams={() => ({})}
        useRouter={() => ({ push: () => {}, refresh: () => {} })}
      >
        <ProductsList />
      </FrameworkProvider>,
    )
    expect(screen.getAllByRole('listitem')).toHaveLength(products.length)
    const links = screen.getAllByRole('link')
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/csv-importer'])
    expect(screen.getAllByText('Coming soon')).toHaveLength(products.length - 1)
  })
})

describe('ProductsDropdown', () => {
  it('opens from the keyboard and offers only live products as links', () => {
    render(
      <FrameworkProvider
        usePathname={() => '/'}
        useParams={() => ({})}
        useRouter={() => ({ push: () => {}, refresh: () => {} })}
      >
        <ul>
          <ProductsDropdown />
        </ul>
      </FrameworkProvider>,
    )
    fireEvent.keyDown(screen.getByRole('button', { name: 'Products' }), { key: 'Enter' })
    const items = screen.getAllByRole('menuitem')
    expect(items).toHaveLength(products.length)
    expect(items[0].getAttribute('href')).toBe('/csv-importer')
    expect(items.filter((item) => item.getAttribute('aria-disabled') === 'true')).toHaveLength(
      products.length - 1,
    )
  })
})
