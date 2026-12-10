import { DynamicCodeBlock } from 'fumadocs-ui/components/dynamic-codeblock'
import type { ComponentType } from 'react'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

// Eager, so the examples render in the prerendered HTML. The source only mounts once the Code tab opens.
const examples = import.meta.glob<{ default: ComponentType }>('/registry/free/examples/*.tsx', {
  eager: true,
})
const sources = import.meta.glob<string>('/registry/free/examples/*.tsx', {
  eager: true,
  query: '?raw',
  import: 'default',
})

/** Live example with a Preview tab and a Code tab. `name` is the file in registry/free/examples, without `.tsx`. */
export function ComponentPreview({ name, className }: { name: string; className?: string }) {
  const key = `/registry/free/examples/${name}.tsx`
  const Example = examples[key]?.default
  const source = sources[key]

  if (!Example || source === undefined) {
    return (
      <p className="not-prose border-destructive/40 text-destructive rounded-lg border p-4 text-sm">
        No example named "{name}" in registry/free/examples.
      </p>
    )
  }

  return (
    <Tabs defaultValue="preview" className={cn('not-prose my-6', className)}>
      <TabsList>
        <TabsTrigger value="preview">Preview</TabsTrigger>
        <TabsTrigger value="code">Code</TabsTrigger>
      </TabsList>
      <TabsContent value="preview">
        <div className="not-prose flex min-h-[250px] items-center justify-center rounded-lg border p-6">
          <Example />
        </div>
      </TabsContent>
      <TabsContent value="code">
        <DynamicCodeBlock lang="tsx" code={source} />
      </TabsContent>
    </Tabs>
  )
}
