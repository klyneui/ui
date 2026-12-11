import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = join(__dirname, '..')
const theme = readFileSync(join(root, 'src/styles/theme.css'), 'utf8')

/** Custom properties declared inside the first block that starts with `selector {`. */
function declared(selector: string) {
  const start = theme.indexOf(`${selector} {`)
  const block = theme.slice(start, theme.indexOf('}', start))
  return new Set([...block.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]))
}

/** Theme variables used as `var(--name)` in demos and docs (component-local ones excluded). */
function used() {
  const files = [
    ...readdirSync(join(root, 'registry/free/examples')).map((f) =>
      join(root, 'registry/free/examples', f),
    ),
    ...readdirSync(join(root, 'content/docs/components')).map((f) =>
      join(root, 'content/docs/components', f),
    ),
  ]
  const names = new Set<string>()
  for (const file of files) {
    for (const m of readFileSync(file, 'utf8').matchAll(/var\((--[\w-]+)\)/g)) names.add(m[1])
  }
  return names
}

describe('theme tokens', () => {
  it('every var(--name) in demos and docs is defined in light and dark mode', () => {
    const light = declared(':root')
    const dark = declared('.dark')
    const missing = [...used()].filter((name) => !light.has(name) || !dark.has(name))
    expect(missing).toEqual([])
  })
})
