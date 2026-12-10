import defaultMdxComponents from 'fumadocs-ui/mdx'
import type { MDXComponents } from 'mdx/types'

import { ComponentIndex } from '@/components/component-index'
import { ComponentPreview } from '@/components/component-preview'
import { ProEmbed } from '@/components/pro-embed'

export function getMDXComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    ComponentIndex,
    ComponentPreview,
    ProEmbed,
    ...components,
  } satisfies MDXComponents
}

export const useMDXComponents = getMDXComponents

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>
}
