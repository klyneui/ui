import type { LinkItemType } from 'fumadocs-ui/layouts/shared'
import Link from 'fumadocs-core/link'
import { ChevronDownIcon } from 'lucide-react'

import { products } from '@/components/home/products'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { gitConfig } from '@/lib/shared'

/**
 * Same width as the Fumadocs nav (--fd-layout-width: 1400px), so the page and the header share
 * one centred frame. Content starts where the hero sheet's column B starts (gutter 3rem + one
 * 8rem cell).
 */
export const frame = 'mx-auto w-full max-w-[1400px] px-4 sm:pr-8 sm:pl-[11rem]'

/** Header links for the marketing pages (home, product pages, pricing). */
export const siteLinks: LinkItemType[] = [
  // Desktop: a compact dropdown. Fumadocs' own menu opens a panel the full width of the header.
  { type: 'custom', on: 'nav', children: <ProductsDropdown /> },
  // Mobile menu: the same products as a list under a "Products" heading.
  {
    type: 'menu',
    on: 'menu',
    text: 'Products',
    items: [{ type: 'custom', children: <ProductsList /> }],
  },
  { text: 'Components', url: '/docs/components' },
  { text: 'Docs', url: '/docs' },
  { text: 'Pricing', url: '/pricing' },
]

export function ProductsDropdown() {
  return (
    <li className="list-none text-sm">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger className="text-muted-foreground hover:text-accent-foreground data-[state=open]:text-accent-foreground focus-visible:ring-ring inline-flex items-center gap-1 rounded-md p-2 transition-colors outline-none focus-visible:ring-2">
          Products
          <ChevronDownIcon
            aria-hidden
            className="size-3.5 transition-transform in-data-[state=open]:rotate-180"
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-72">
          {products.map((product) =>
            product.url ? (
              <DropdownMenuItem key={product.name} asChild>
                <Link href={product.url} className="flex flex-col items-start gap-0.5">
                  <span className="font-medium">{product.name}</span>
                  <span className="text-muted-foreground text-xs">{product.description}</span>
                </Link>
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem key={product.name} disabled className="justify-between">
                {product.name}
                <span className="text-xs">Coming soon</span>
              </DropdownMenuItem>
            ),
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  )
}

/**
 * The products as a plain list for the mobile menu: live products link to their page, the
 * rest are named with "Coming soon".
 */
export function ProductsList() {
  return (
    <ul className="flex w-full flex-col gap-0.5">
      {products.map((product) => (
        <li key={product.name}>
          {product.url ? (
            <Link
              href={product.url}
              className="hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring flex flex-col rounded-md px-3 py-2 outline-none focus-visible:ring-2"
            >
              <span className="text-sm font-medium">{product.name}</span>
              <span className="text-muted-foreground text-sm">{product.description}</span>
            </Link>
          ) : (
            <div className="flex items-baseline justify-between gap-4 px-3 py-2">
              <span className="text-muted-foreground text-sm font-medium">{product.name}</span>
              <span className="text-muted-foreground shrink-0 text-xs">Coming soon</span>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

export function SiteFooter() {
  return (
    <footer className="text-muted-foreground border-t">
      <div className={`${frame} py-8`}>
        <div className="flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <span className="text-foreground font-medium">Verde UI</span>
          <span>The core is MIT-licensed.</span>
          <nav aria-label="Footer" className="ml-auto flex flex-wrap gap-5">
            <Link href="/docs" className="hover:text-foreground">
              Docs
            </Link>
            <Link href="/pricing" className="hover:text-foreground">
              Pricing
            </Link>
            <a
              href={`https://github.com/${gitConfig.user}/${gitConfig.repo}`}
              className="hover:text-foreground"
            >
              GitHub
            </a>
          </nav>
        </div>
      </div>
    </footer>
  )
}
