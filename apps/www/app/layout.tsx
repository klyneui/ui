import type { Metadata } from 'next'

import { Provider } from '@/components/provider'
import { appName, siteUrl } from '@/lib/shared'
import './global.css'
import { GeistMono } from 'geist/font/mono'
// Instrument Sans, self-hosted: a crisp grotesk whose width axis lets the headline run condensed.
// standard.css carries both the wght and wdth axes (latin + latin-ext); --font-instrument-sans is set in global.css.
import '@fontsource-variable/instrument-sans/standard.css'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: appName, template: `%s | ${appName}` },
  description: 'Production-ready shadcn components for data-heavy apps.',
}

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={GeistMono.variable} suppressHydrationWarning>
      <body className="flex min-h-screen flex-col font-sans antialiased">
        <Provider>{children}</Provider>
      </body>
    </html>
  )
}
