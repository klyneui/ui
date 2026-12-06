import { RootProvider } from 'fumadocs-ui/provider/next'
import './global.css'
import { GeistSans } from 'geist/font/sans'

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={GeistSans.className} suppressHydrationWarning>
      <body className="flex min-h-screen flex-col">
        <RootProvider>{children}</RootProvider>
      </body>
    </html>
  )
}
