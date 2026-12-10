import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { ComponentPreview } from '@/components/component-preview'

afterEach(cleanup)

describe('ComponentPreview', () => {
  it('renders the example and its source', async () => {
    render(<ComponentPreview name="copy-button-demo" />)
    expect(screen.getByLabelText('API key')).toBeTruthy()
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Code' }), { button: 0 })
    expect((await screen.findAllByText(/export default/)).length).toBeGreaterThan(0)
  })

  it('unknown name shows an error', () => {
    render(<ComponentPreview name="nope" />)
    expect(screen.getByText(/No example named "nope"/)).toBeTruthy()
  })

  it('every ComponentPreview name in the docs has an example file', () => {
    const docs = join(process.cwd(), 'content/docs')
    const files = readdirSync(docs, { recursive: true, encoding: 'utf8' }).filter((f) =>
      f.endsWith('.mdx'),
    )
    for (const file of files) {
      const text = readFileSync(join(docs, file), 'utf8')
      for (const match of text.matchAll(/<ComponentPreview[^>]*?name="([^"]+)"/g)) {
        const path = join(process.cwd(), 'registry/free/examples', `${match[1]}.tsx`)
        expect(existsSync(path), `${file}: ${match[1]}`).toBe(true)
      }
    }
  })
})
