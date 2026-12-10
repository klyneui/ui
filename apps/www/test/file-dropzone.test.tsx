import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { FileDropzone } from '@/components/file-dropzone'

afterEach(cleanup)

function input(container: HTMLElement) {
  return container.querySelector('input[type="file"]') as HTMLInputElement
}

describe('FileDropzone', () => {
  it('single mode passes the first accepted file to onFile (default)', () => {
    const onFile = vi.fn()
    const { container } = render(<FileDropzone onFile={onFile} />)
    const a = new File(['x'], 'a.csv', { type: 'text/csv' })
    const b = new File(['x'], 'b.csv', { type: 'text/csv' })
    fireEvent.change(input(container), { target: { files: [a, b] } })
    expect(onFile).toHaveBeenCalledTimes(1)
    expect(onFile).toHaveBeenCalledWith(a)
    expect(input(container).multiple).toBe(false)
    expect(input(container).accept).toBe('.csv,.tsv,.txt')
    expect(screen.getByText('CSV, TSV or TXT')).toBeTruthy()
    expect(screen.getByText('Drop a file here, or click to choose one')).toBeTruthy()
  })

  it('single mode rejects with a message', () => {
    const onFile = vi.fn()
    const onReject = vi.fn()
    const { container } = render(<FileDropzone onFile={onFile} onReject={onReject} />)
    const pdf = new File(['x'], 'report.pdf', { type: 'application/pdf' })
    fireEvent.change(input(container), { target: { files: [pdf] } })
    expect(onFile).not.toHaveBeenCalled()
    expect(onReject).toHaveBeenCalledWith(
      "report.pdf isn't a supported file. Use .csv, .tsv or .txt.",
      pdf,
    )
  })

  it('multiple passes all accepted files to onFiles and rejects others one by one', () => {
    const onFiles = vi.fn()
    const onReject = vi.fn()
    const { container } = render(
      <FileDropzone multiple onFiles={onFiles} onReject={onReject} maxSize={5} />,
    )
    expect(input(container).multiple).toBe(true)
    const a = new File(['x'], 'a.csv', { type: 'text/csv' })
    const pdf = new File(['x'], 'b.pdf', { type: 'application/pdf' })
    const big = new File(['123456'], 'big.csv', { type: 'text/csv' })
    const c = new File(['x'], 'c.tsv', { type: 'text/tab-separated-values' })
    fireEvent.drop(input(container).closest('label')!, {
      dataTransfer: { files: [a, pdf, big, c] },
    })
    expect(onFiles).toHaveBeenCalledTimes(1)
    expect(onFiles).toHaveBeenCalledWith([a, c])
    expect(onReject).toHaveBeenCalledTimes(2)
    expect(onReject).toHaveBeenNthCalledWith(1, expect.stringContaining('b.pdf'), pdf)
    expect(onReject).toHaveBeenNthCalledWith(2, 'big.csv is 6 B. The limit is 5 B.', big)
  })

  it('multiple does not call onFiles when every file is rejected', () => {
    const onFiles = vi.fn()
    const onReject = vi.fn()
    const { container } = render(<FileDropzone multiple onFiles={onFiles} onReject={onReject} />)
    const pdf = new File(['x'], 'b.pdf', { type: 'application/pdf' })
    fireEvent.change(input(container), { target: { files: [pdf] } })
    expect(onFiles).not.toHaveBeenCalled()
    expect(onReject).toHaveBeenCalledTimes(1)
  })

  it('accept="*" accepts any type and shows generic hint', () => {
    const onFiles = vi.fn()
    const { container } = render(
      <FileDropzone multiple accept="*" onFiles={onFiles} maxSize={2 * 1024 * 1024} />,
    )
    expect(input(container).hasAttribute('accept')).toBe(false)
    expect(screen.getByText('Any file type, up to 2 MB')).toBeTruthy()
    expect(screen.getByText('Drop files here, or click to choose them')).toBeTruthy()
    const files = [
      new File(['x'], 'photo.png', { type: 'image/png' }),
      new File(['x'], 'README', { type: '' }),
    ]
    fireEvent.change(input(container), { target: { files } })
    expect(onFiles).toHaveBeenCalledWith(files)
  })

  it('disabled ignores files', () => {
    const onFile = vi.fn()
    const { container } = render(<FileDropzone onFile={onFile} disabled />)
    fireEvent.change(input(container), {
      target: { files: [new File(['x'], 'a.csv', { type: 'text/csv' })] },
    })
    expect(onFile).not.toHaveBeenCalled()
  })
})
