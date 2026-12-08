import defaultMdxComponents from 'fumadocs-ui/mdx'
import type { MDXComponents } from 'mdx/types'

import { ProEmbed } from '@/components/pro-embed'

export function getMDXComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    ProEmbed,
    ...components,
  } satisfies MDXComponents
}

export const useMDXComponents = getMDXComponents

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>
}
