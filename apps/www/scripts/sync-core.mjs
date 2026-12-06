// Copies packages/core/src into the registry so `shadcn build` can ship it as
// `lib/importer/*` in users' projects. packages/core stays the single source of
// truth (and is where the tests live); this copy is generated and git-ignored.
import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const src = join(here, '../../../packages/core/src')
const dest = join(here, '../registry/free/lib/importer')

// On Windows the folder can be briefly locked (EBUSY/EPERM) by a dev server, file watcher or
// the TS server; rmSync retries those errors itself when maxRetries is set.
rmSync(dest, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
mkdirSync(dest, { recursive: true })
for (const file of readdirSync(src)) cpSync(join(src, file), join(dest, file))
writeFileSync(
  join(dest, '.generated'),
  'Generated from packages/core/src by scripts/sync-core.mjs. Do not edit.\n',
)
console.log(`synced core → ${dest}`)
