'use client'

import { ExternalLinkIcon, SparklesIcon } from 'lucide-react'
import * as React from 'react'

import { proPreviewUrl } from '@/lib/shared'

/**
 * Embeds a live Pro block from the private preview site in an iframe.
 * Only the URL lives here: no Pro code is imported into the public site.
 * The preview reports its content height, so the frame fits each step;
 * `height` is only used until that first report arrives. The frame can load and report before
 * this page hydrates, so the page also asks for the height once it listens and when the frame loads.
 */
export function ProEmbed({
  path,
  title = 'Live Pro preview',
  height = 640,
}: {
  path: string
  title?: string
  height?: number
}) {
  const [isDark, setIsDark] = React.useState(false)
  const [loaded, setLoaded] = React.useState(false)
  const [contentHeight, setContentHeight] = React.useState<number | null>(null)
  const frameRef = React.useRef<HTMLIFrameElement>(null)

  const previewOrigin = React.useMemo(
    () =>
      typeof window === 'undefined' ? '' : new URL(proPreviewUrl, window.location.href).origin,
    [],
  )
  const requestHeight = React.useCallback(() => {
    frameRef.current?.contentWindow?.postMessage(
      { type: 'verdeui:preview-height-request' },
      previewOrigin,
    )
  }, [previewOrigin])

  React.useEffect(() => {
    const origin = previewOrigin
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== origin || event.source !== frameRef.current?.contentWindow) return
      const data = event.data as { type?: unknown; height?: unknown } | null
      if (data?.type !== 'verdeui:preview-height' || typeof data.height !== 'number') return
      if (Number.isFinite(data.height) && data.height > 0) setContentHeight(Math.ceil(data.height))
    }
    window.addEventListener('message', onMessage)
    requestHeight()
    return () => window.removeEventListener('message', onMessage)
  }, [previewOrigin, requestHeight])

  // Follow the docs site's light/dark mode (the html element's "dark" class).
  React.useEffect(() => {
    const html = document.documentElement
    const sync = () => setIsDark(html.classList.contains('dark'))
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(html, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])

  const src = `${proPreviewUrl}${path}?theme=${isDark ? 'dark' : 'light'}`

  return (
    <figure className="not-prose my-6 overflow-hidden rounded-xl border">
      <figcaption className="bg-muted/50 flex items-center justify-between gap-2 border-b px-3 py-2 text-sm">
        <span className="flex items-center gap-2 font-medium">
          <SparklesIcon className="text-primary size-4" /> {title}
        </span>
        <a
          href={src}
          target="_blank"
          rel="noreferrer"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
        >
          Open full screen <ExternalLinkIcon className="size-3.5" />
        </a>
      </figcaption>
      <div
        className="relative transition-[height] duration-200 ease-out motion-reduce:transition-none"
        style={{ height: contentHeight ?? height }}
      >
        {!loaded && (
          <div className="text-muted-foreground absolute inset-0 grid place-items-center text-sm">
            Loading preview…
          </div>
        )}
        <iframe
          key={src}
          ref={frameRef}
          src={src}
          title={title}
          loading="lazy"
          onLoad={() => {
            setLoaded(true)
            requestHeight()
          }}
          scrolling={contentHeight === null ? undefined : 'no'}
          className="absolute inset-0 size-full"
          sandbox="allow-scripts allow-same-origin allow-downloads allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
        />
      </div>
    </figure>
  )
}
