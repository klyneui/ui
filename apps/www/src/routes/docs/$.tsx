import { createFileRoute, notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { staticFunctionMiddleware } from '@tanstack/start-static-server-functions'
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
  MarkdownCopyButton,
  ViewOptionsPopover,
} from 'fumadocs-ui/layouts/docs/page'
import { getMDXComponents } from '@/components/mdx'
import { appName, getPageImageUrl, gitConfig, siteUrl } from '@/lib/shared'
import { docs, source } from '@/lib/source'

export const Route = createFileRoute('/docs/$')({
  component: Page,
  loader: async ({ params }) => {
    const slugs = (params._splat ?? '').split('/').filter(Boolean)
    const data = await getPageInfo({ data: slugs })
    await docs.getPage(data.path)?.preload()
    return data
  },
  head: ({ loaderData }) =>
    loaderData
      ? {
          meta: [
            { title: `${loaderData.title} | ${appName}` },
            { name: 'description', content: loaderData.description },
            { property: 'og:title', content: loaderData.title },
            { property: 'og:description', content: loaderData.description },
            { property: 'og:image', content: `${siteUrl}${loaderData.imageUrl}` },
            { name: 'twitter:card', content: 'summary_large_image' },
          ],
        }
      : {},
})

// Static: each page's result is saved as a JSON file at build time (no server needed).
const getPageInfo = createServerFn({ method: 'GET' })
  .middleware([staticFunctionMiddleware])
  .validator((slugs: string[]) => slugs)
  .handler(async ({ data: slugs }) => {
    const page = source.getPage(slugs)
    if (!page) throw notFound()

    return {
      path: page.path,
      title: page.data.title,
      description: page.data.description ?? '',
      markdownUrl: `${page.url}.md`,
      imageUrl: getPageImageUrl(page).url,
    }
  })

function Content({ path, markdownUrl }: { path: string; markdownUrl: string }) {
  const page = docs.getPage(path)
  if (!page) throw new Error(`unknown page: ${path}`)

  const MDX = page.body

  return (
    <DocsPage toc={page.toc} full={page.full}>
      <DocsTitle>{page.title}</DocsTitle>
      <DocsDescription className="mb-0">{page.description}</DocsDescription>
      <div className="flex flex-row items-center gap-2 border-b pb-6">
        <MarkdownCopyButton markdownUrl={markdownUrl} />
        <ViewOptionsPopover
          markdownUrl={markdownUrl}
          githubUrl={`https://github.com/${gitConfig.user}/${gitConfig.repo}/blob/${gitConfig.branch}/apps/www/content/docs/${encodeURI(path)}`}
        />
      </div>
      <DocsBody>
        <MDX components={getMDXComponents()} />
      </DocsBody>
    </DocsPage>
  )
}

function Page() {
  const { path, markdownUrl } = Route.useLoaderData()

  return <Content path={path} markdownUrl={markdownUrl} />
}
