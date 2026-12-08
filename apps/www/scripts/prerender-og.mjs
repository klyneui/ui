// Writes the social preview image of every docs page (/og/docs/…/image.png) into dist/client.
// Runs after `vite build`: TanStack Start's prerenderer reads responses as text, which would
// corrupt binary files, so the images are requested from the built server entry here instead.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const client = join(root, 'dist/client')
const { default: server } = await import(pathToFileURL(join(root, 'dist/server/server.js')).href)

// Every docs page is listed in llms.txt as "(/docs/….md)"; its image lives at /og/docs/…/image.png.
const llms = readFileSync(join(client, 'llms.txt'), 'utf8')
const pages = [...llms.matchAll(/\]\((\/docs[^)]*)\.md\)/g)].map((m) => m[1])
if (pages.length === 0) throw new Error('No docs pages found in dist/client/llms.txt')

for (const url of pages) {
  const path = `${url.replace(/^\/docs/, '/og/docs')}/image.png`
  const res = await server.fetch(new Request(`http://localhost${path}`))
  if (!res.ok) throw new Error(`${path}: ${res.status} ${res.statusText}`)
  const file = join(client, path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, Buffer.from(await res.arrayBuffer()))
}
console.log(`OG images: ${pages.length} written to dist/client/og/docs`)
