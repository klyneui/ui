import { RootProvider } from 'fumadocs-ui/provider/tanstack'
import type { ReactNode } from 'react'

import StaticSearchDialog from '@/components/search'

export function Provider({ children }: { children: ReactNode }) {
  return <RootProvider search={{ SearchDialog: StaticSearchDialog }}>{children}</RootProvider>
}
