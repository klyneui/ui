import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ProEmbed } from '@/components/pro-embed'
import { proPreviewUrl } from '@/lib/shared'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const previewOrigin = new URL(proPreviewUrl, window.location.href).origin

function frame(container: HTMLElement) {
  const el = container.querySelector('iframe')
  if (!el?.contentWindow) throw new Error('no iframe')
  return el as HTMLIFrameElement & { contentWindow: Window }
}

describe('ProEmbed', () => {
  it('asks the frame for its height once loaded, in case it reported before the page listened', () => {
    const { container } = render(<ProEmbed path="/importer-dialog" />)
    const iframe = frame(container)
    const post = vi.spyOn(iframe.contentWindow, 'postMessage')

    fireEvent.load(iframe)

    expect(post).toHaveBeenCalledWith({ type: 'verdeui:preview-height-request' }, previewOrigin)
  })

  it('grows to the height the frame reports', () => {
    const { container } = render(<ProEmbed path="/importer-dialog" height={640} />)
    const iframe = frame(container)
    expect(iframe.parentElement?.style.height).toBe('640px')

    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: previewOrigin,
          source: iframe.contentWindow,
          data: { type: 'verdeui:preview-height', height: 816 },
        }),
      )
    })

    expect(iframe.parentElement?.style.height).toBe('816px')
  })
})
