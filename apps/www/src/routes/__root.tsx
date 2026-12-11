import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'

import { Provider } from '@/components/provider'
import { Toaster } from '@/components/ui/sonner'
import { appName } from '@/lib/shared'
// Self-hosted fonts. standard.css carries the wght and wdth axes (latin + latin-ext); the
// --font-* variables are set in global.css.
import '@fontsource-variable/instrument-sans/standard.css'
import '@fontsource-variable/geist-mono'
import '../styles/global.css'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: appName },
      { name: 'description', content: 'Production-ready shadcn components for data-heavy apps.' },
    ],
  }),
  component: RootComponent,
})

function RootComponent() {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      {/* suppressHydrationWarning: browser extensions (e.g. ColorZilla) add attributes to <body>. */}
      <body className="flex min-h-screen flex-col font-sans antialiased" suppressHydrationWarning>
        <Provider>
          <Outlet />
          {/* For toast demos (undo toast). */}
          <Toaster />
        </Provider>
        <Scripts />
      </body>
    </html>
  )
}
