// Copies the free engines into the registry so `shadcn build` can ship them in users' projects:
// packages/core/src → lib/importer/*, packages/export/src → lib/export/*,
// packages/cleanup/src → lib/cleanup/*, packages/scheduler/src → lib/scheduler/*. The packages stay the
// single source of truth (and are where the tests live); these copies are generated and git-ignored.
import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const engines = [
  ['core', 'importer'],
  ['export', 'export'],
  ['cleanup', 'cleanup'],
  ['scheduler', 'scheduler'],
]

for (const [pkg, lib] of engines) {
  const src = join(here, `../../../packages/${pkg}/src`)
  const dest = join(here, `../registry/free/lib/${lib}`)
  // On Windows the folder can be briefly locked (EBUSY/EPERM) by a dev server, file watcher or
  // the TS server; rmSync retries those errors itself when maxRetries is set.
  rmSync(dest, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
  mkdirSync(dest, { recursive: true })
  for (const file of readdirSync(src)) cpSync(join(src, file), join(dest, file))
  writeFileSync(
    join(dest, '.generated'),
    `Generated from packages/${pkg}/src by scripts/sync-core.mjs. Do not edit.\n`,
  )
  console.log(`synced ${pkg} → ${dest}`)
}
