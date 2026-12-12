import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { ExportButton } from '@/components/export-button'

const downloadFile = vi.fn()
vi.mock('@/lib/export', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  downloadFile: (...args: unknown[]) => downloadFile(...args),
}))

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never
  Element.prototype.scrollIntoView ??= () => {}
  Element.prototype.hasPointerCapture ??= () => false
})
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 12, 10))
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  downloadFile.mockReset()
})

const rows = [
  { id: 1, name: 'Ada' },
  { id: 2, name: 'Grace' },
]

const openMenu = async (name: RegExp | string) => {
  await act(async () => {
    fireEvent.keyDown(screen.getByRole('button', { name }), { key: 'ArrowDown' })
  })
  return screen.getByRole('menu')
}

describe('ExportButton', () => {
  it('exports the rows in one click and announces it', async () => {
    const onExported = vi.fn()
    render(<ExportButton rows={rows} fileName="people" onExported={onExported} />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Export' }))
    })
    expect(downloadFile).toHaveBeenCalledWith(
      'id,name\r\n1,Ada\r\n2,Grace',
      'people-2026-12-12.csv',
      'text/csv;charset=utf-8',
    )
    expect(onExported).toHaveBeenCalledWith(expect.objectContaining({ rowCount: 2 }))
    expect(screen.getByRole('status').textContent).toBe('Exported 2 rows')
  })

  it('uses the given columns and can be icon-only', async () => {
    render(
      <ExportButton rows={rows} iconOnly columns={[{ id: 'name', key: 'name', header: 'Name' }]} />,
    )
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Export' }))
    })
    expect(downloadFile.mock.calls[0][0]).toBe('Name\r\nAda\r\nGrace')
  })

  it('is disabled with nothing to export', () => {
    render(<ExportButton rows={[]} />)
    expect((screen.getByRole('button', { name: 'Export' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
  })

  it('offers scopes with counts in a menu', async () => {
    render(
      <ExportButton
        scopes={[
          { id: 'all', label: 'All rows', rows },
          { id: 'selected', label: 'Selected rows', rows: rows.slice(1) },
          { id: 'none', label: 'Current view', rows: [] },
        ]}
      />,
    )
    const menu = await openMenu(/Export/)
    expect(within(menu).getByRole('menuitem', { name: /Selected rows\s*1/ })).toBeTruthy()
    expect(
      within(menu)
        .getByRole('menuitem', { name: /Current view/ })
        .getAttribute('aria-disabled'),
    ).toBe('true')
    await act(async () => {
      fireEvent.click(within(menu).getByRole('menuitem', { name: /Selected rows/ }))
    })
    expect(downloadFile.mock.calls[0][0]).toBe('id,name\r\n2,Grace')
  })

  it('lets people pick a format in the menu', async () => {
    render(<ExportButton rows={rows} formats={['csv', 'excel', 'tsv']} />)
    let menu = await openMenu(/Export/)
    await act(async () => {
      fireEvent.click(within(menu).getByRole('menuitemradio', { name: /Excel/ }))
    })
    menu = screen.queryByRole('menu') ?? (await openMenu(/Export/))
    await act(async () => {
      fireEvent.click(within(menu).getByRole('menuitem', { name: /Export 2 rows/ }))
    })
    expect(downloadFile.mock.calls[0][0]).toBe('﻿id;name\r\n1;Ada\r\n2;Grace')
    expect(downloadFile.mock.calls[0][1]).toBe('export-2026-12-12.csv')
  })

  it('shows progress and can be cancelled for async sources', async () => {
    let release: () => void = () => {}
    const source = () =>
      new Promise<{ rows: typeof rows; done: boolean; total: number }>((resolve) => {
        release = () => resolve({ rows, done: true, total: 2 })
      })
    render(<ExportButton source={source} />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Export' }))
    })
    expect(screen.getByRole('button', { name: /Exporting/ })).toBeTruthy()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Cancel export' }))
    })
    await act(async () => release())
    expect(downloadFile).not.toHaveBeenCalled()
    expect(screen.getByRole('status').textContent).toBe('Export cancelled')
    expect(screen.getByRole('button', { name: 'Export' })).toBeTruthy()
  })

  it('announces errors', async () => {
    render(<ExportButton source={() => Promise.reject(new Error('Server said no'))} />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Export' }))
    })
    expect(screen.getByRole('status').textContent).toBe('Export failed: Server said no')
  })
})
