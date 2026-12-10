import * as React from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  ColumnPicker,
  ColumnPickerPopover,
  moveColumn,
  normalizeColumns,
  type ColumnOption,
  type ColumnPickerProps,
  type ColumnState,
} from '@/components/column-picker'

afterEach(cleanup)

const cols: ColumnOption[] = [
  { id: 'name', label: 'Name', required: true },
  { id: 'email', label: 'Email', description: 'Work address' },
  { id: 'phone', label: 'Phone' },
  { id: 'city', label: 'City' },
]
const free = cols.map((c) => ({ ...c, required: false }))

const all = (columns = cols): ColumnState[] => columns.map((c) => ({ id: c.id, visible: true }))

function Harness({
  initial,
  onChangeSpy,
  ...props
}: Partial<ColumnPickerProps> & {
  initial: ColumnState[]
  onChangeSpy?: (next: ColumnState[]) => void
}) {
  const [value, setValue] = React.useState(initial)
  return (
    <ColumnPicker
      columns={cols}
      {...props}
      value={value}
      onChange={(next) => {
        onChangeSpy?.(next)
        setValue(next)
      }}
    />
  )
}

const box = (name: string) => screen.getByRole('checkbox', { name: new RegExp(`^${name}`) })
const checked = (name: string) => box(name).getAttribute('aria-checked') === 'true'
const rowOrder = () =>
  screen.getAllByRole('checkbox').map((el) => el.getAttribute('data-column-id'))

describe('normalizeColumns', () => {
  it('fills an empty value with every column visible in column order', () => {
    expect(normalizeColumns(cols, [])).toEqual(all())
  })

  it('keeps the first of duplicate ids, drops unknown ids, appends missing ones', () => {
    expect(
      normalizeColumns(cols, [
        { id: 'city', visible: false },
        { id: 'city', visible: true },
        { id: 'ghost', visible: true },
      ]),
    ).toEqual([
      { id: 'city', visible: false },
      { id: 'name', visible: true },
      { id: 'email', visible: true },
      { id: 'phone', visible: true },
    ])
  })

  it('forces required columns visible', () => {
    expect(normalizeColumns(cols, [{ id: 'name', visible: false }])[0]).toEqual({
      id: 'name',
      visible: true,
    })
  })
})

describe('moveColumn', () => {
  const state = all()
  it('moves an item', () => {
    expect(moveColumn(state, 0, 2).map((c) => c.id)).toEqual(['email', 'phone', 'name', 'city'])
  })
  it('returns the same array when the target is out of range', () => {
    expect(moveColumn(state, 0, -1)).toBe(state)
    expect(moveColumn(state, 3, 4)).toBe(state)
    expect(moveColumn(state, 1, 1)).toBe(state)
  })
})

describe('ColumnPicker', () => {
  it('renders a checkbox per column in value order, with a count', () => {
    render(
      <Harness
        initial={[
          { id: 'city', visible: false },
          { id: 'name', visible: true },
          { id: 'email', visible: true },
          { id: 'phone', visible: true },
        ]}
      />,
    )
    expect(rowOrder()).toEqual(['city', 'name', 'email', 'phone'])
    expect(screen.getByText('3 of 4')).toBeTruthy()
    expect(screen.getByText('Work address')).toBeTruthy()
    expect(screen.getByRole('list', { name: 'Columns' })).toBeTruthy()
  })

  it('toggles a column; required columns are checked and disabled', () => {
    const spy = vi.fn()
    render(<Harness initial={all()} onChangeSpy={spy} />)
    fireEvent.click(box('Email'))
    expect(spy).toHaveBeenLastCalledWith([
      { id: 'name', visible: true },
      { id: 'email', visible: false },
      { id: 'phone', visible: true },
      { id: 'city', visible: true },
    ])
    expect(checked('Name')).toBe(true)
    expect((box('Name') as HTMLButtonElement).disabled).toBe(true)
  })

  it('blocks hiding below minVisible with a message', () => {
    const spy = vi.fn()
    render(
      <Harness
        columns={free}
        initial={free.map((c) => ({ id: c.id, visible: c.id === 'email' }))}
        onChangeSpy={spy}
      />,
    )
    fireEvent.click(box('Email'))
    expect(spy).not.toHaveBeenCalled()
    expect(checked('Email')).toBe(true)
    expect(screen.getAllByText('Keep at least 1 column')).toHaveLength(2) // visible line + live region
  })

  it('Select all and Clear', () => {
    render(<Harness initial={all().map((c) => ({ ...c, visible: false }))} />)
    fireEvent.click(screen.getByRole('button', { name: 'Select all' }))
    expect(screen.getByText('4 of 4')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(screen.getByText('1 of 4')).toBeTruthy()
    expect(checked('Name')).toBe(true)
  })

  it('Clear keeps the first minVisible columns when none are required', () => {
    render(<Harness columns={free} initial={all(free)} minVisible={2} />)
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect([checked('Name'), checked('Email'), checked('Phone'), checked('City')]).toEqual([
      true,
      true,
      false,
      false,
    ])
  })

  it('clamps minVisible to the number of columns', () => {
    render(<Harness columns={free} initial={all(free)} minVisible={10} />)
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(screen.getByText('4 of 4')).toBeTruthy()
  })

  it('Reset appears only with defaultValue', () => {
    const spy = vi.fn()
    const { unmount } = render(<Harness initial={all()} />)
    expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull()
    unmount()
    const defaults = [{ id: 'phone', visible: false }]
    render(<Harness initial={all()} defaultValue={defaults} onChangeSpy={spy} />)
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(spy).toHaveBeenLastCalledWith(normalizeColumns(cols, defaults))
  })

  it('search filters rows; bulk actions act on matches only', () => {
    const { unmount } = render(<Harness initial={all()} />)
    expect(screen.queryByRole('searchbox')).toBeNull()
    unmount()
    render(<Harness initial={all()} searchable />)
    const search = screen.getByRole('searchbox', { name: 'Search columns' })
    fireEvent.change(search, { target: { value: 'ph' } })
    expect(rowOrder()).toEqual(['phone'])
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    fireEvent.change(search, { target: { value: '' } })
    expect([checked('Email'), checked('Phone'), checked('City')]).toEqual([true, false, true])
    fireEvent.change(search, { target: { value: 'zzz' } })
    expect(screen.getByText('No columns match')).toBeTruthy()
  })

  it('shows search automatically for more than 8 columns', () => {
    const many = Array.from({ length: 9 }, (_, i) => ({ id: `c${i}`, label: `Col ${i}` }))
    render(<ColumnPicker columns={many} value={[]} onChange={() => {}} />)
    expect(screen.getByRole('searchbox')).toBeTruthy()
  })
})

describe('ColumnPicker reordering', () => {
  const handle = (id: string) =>
    document.querySelector(`li[data-column-id="${id}"] [data-drag-handle]`) as HTMLElement
  const row = (id: string) => document.querySelector(`li[data-column-id="${id}"]`) as HTMLElement
  const dataTransfer = () => {
    const store: Record<string, string> = {}
    return {
      setData: (k: string, v: string) => (store[k] = v),
      getData: (k: string) => store[k] ?? '',
      effectAllowed: 'all',
      dropEffect: 'none',
    }
  }

  it('moves with the up and down buttons and announces it', () => {
    render(<Harness initial={all()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Move Email up' }))
    expect(rowOrder()).toEqual(['email', 'name', 'phone', 'city'])
    expect(screen.getByText('Email moved to position 1 of 4')).toBeTruthy()
    expect(
      (screen.getByRole('button', { name: 'Move Email up' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    expect(
      (screen.getByRole('button', { name: 'Move City down' }) as HTMLButtonElement).disabled,
    ).toBe(true)
  })

  it('moves with Alt+ArrowUp and keeps focus', () => {
    render(<Harness initial={all()} />)
    const phone = box('Phone')
    phone.focus()
    fireEvent.keyDown(phone, { key: 'ArrowUp', altKey: true })
    expect(rowOrder()).toEqual(['name', 'phone', 'email', 'city'])
    expect(document.activeElement).toBe(box('Phone'))
  })

  it('does nothing past the ends', () => {
    const spy = vi.fn()
    render(<Harness initial={all()} onChangeSpy={spy} />)
    fireEvent.keyDown(box('Name'), { key: 'ArrowUp', altKey: true })
    fireEvent.keyDown(box('City'), { key: 'ArrowDown', altKey: true })
    expect(spy).not.toHaveBeenCalled()
  })

  it('moves by dragging the handle', () => {
    render(<Harness initial={all()} />)
    const dt = dataTransfer()
    fireEvent.dragStart(handle('city'), { dataTransfer: dt })
    fireEvent.dragOver(row('name'), { dataTransfer: dt })
    fireEvent.drop(row('name'), { dataTransfer: dt })
    expect(rowOrder()).toEqual(['city', 'name', 'email', 'phone'])
  })

  it('turns reordering off while searching', () => {
    const spy = vi.fn()
    render(<Harness initial={all()} searchable onChangeSpy={spy} />)
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'e' } })
    expect(screen.queryByRole('button', { name: /^Move/ })).toBeNull()
    expect(document.querySelector('[data-drag-handle]')).toBeNull()
    fireEvent.keyDown(box('Phone'), { key: 'ArrowUp', altKey: true })
    expect(spy).not.toHaveBeenCalled()
  })

  it('has no reorder controls when reorderable is false', () => {
    render(<Harness initial={all()} reorderable={false} />)
    expect(screen.queryByRole('button', { name: /^Move/ })).toBeNull()
    expect(document.querySelector('[data-drag-handle]')).toBeNull()
  })
})

describe('ColumnPickerPopover', () => {
  function PopoverHarness({ onChangeSpy }: { onChangeSpy?: (next: ColumnState[]) => void }) {
    const [value, setValue] = React.useState<ColumnState[]>(
      all().map((c) => ({ ...c, visible: c.id !== 'city' })),
    )
    return (
      <ColumnPickerPopover
        columns={cols}
        value={value}
        onChange={(next) => {
          onChangeSpy?.(next)
          setValue(next)
        }}
      />
    )
  }

  it('opens from a trigger showing the count and edits columns', () => {
    const spy = vi.fn()
    render(<PopoverHarness onChangeSpy={spy} />)
    const trigger = screen.getByRole('button', { name: /Columns.*3\/4/ })
    expect(screen.queryByRole('list')).toBeNull()
    fireEvent.click(trigger)
    fireEvent.click(box('Email'))
    expect(spy).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /Columns.*2\/4/ })).toBeTruthy()
  })

  it('closes on Escape and returns focus to the trigger', async () => {
    render(<PopoverHarness />)
    const trigger = screen.getByRole('button', { name: /Columns/ })
    fireEvent.click(trigger)
    expect(screen.getByRole('list', { name: 'Columns' })).toBeTruthy()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('list')).toBeNull())
    expect(document.activeElement).toBe(trigger)
  })
})

describe('ColumnPicker review fixes', () => {
  it('keeps keyboard focus when the move button becomes disabled', () => {
    render(<Harness initial={all()} />)
    const up = screen.getByRole('button', { name: 'Move Email up' })
    up.focus()
    fireEvent.click(up)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Move Email down' }))
  })

  it('refocuses the moved row after a down move', () => {
    render(<Harness initial={all()} />)
    const down = screen.getByRole('button', { name: 'Move Email down' })
    down.focus()
    fireEvent.click(down)
    expect(rowOrder()).toEqual(['name', 'phone', 'email', 'city'])
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Move Email down' }))
  })

  it('Clear under a search never shows a column outside the search', () => {
    render(
      <Harness
        columns={free}
        initial={free.map((c) => ({ id: c.id, visible: c.id === 'phone' }))}
        searchable
      />,
    )
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ph' } })
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } })
    expect([checked('Name'), checked('Email'), checked('Phone'), checked('City')]).toEqual([
      false,
      false,
      true,
      false,
    ])
  })

  it('announces the minimum message through one always-present live region', () => {
    render(
      <Harness
        columns={free}
        initial={free.map((c) => ({ id: c.id, visible: c.id === 'email' }))}
      />,
    )
    const regions = screen.getAllByRole('status')
    expect(regions).toHaveLength(1)
    fireEvent.click(box('Email'))
    expect(regions[0]!.textContent).toBe('Keep at least 1 column')
  })
})

describe('ColumnPicker minor fixes', () => {
  it('renders a repeated column id once', () => {
    render(<Harness columns={[...cols, { id: 'email', label: 'Email again' }]} initial={[]} />)
    expect(rowOrder()).toEqual(['name', 'email', 'phone', 'city'])
    expect(screen.getByText('4 of 4')).toBeTruthy()
  })

  it('names the checkbox by its label only and describes it with the description', () => {
    render(<Harness initial={all()} />)
    const email = screen.getByRole('checkbox', { name: 'Email' })
    const describedBy = email.getAttribute('aria-describedby')!
    expect(document.getElementById(describedBy)!.textContent).toBe('Work address')
  })

  it('Select all and Clear do nothing when nothing would change', () => {
    const spy = vi.fn()
    render(<Harness initial={all()} searchable onChangeSpy={spy} />)
    fireEvent.click(screen.getByRole('button', { name: 'Select all' }))
    expect(spy).not.toHaveBeenCalled()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz' } })
    const clear = screen.getByRole('button', { name: 'Clear' }) as HTMLButtonElement
    expect(clear.disabled).toBe(true)
    fireEvent.click(clear)
    expect(spy).not.toHaveBeenCalled()
  })

  it('treats a NaN or fractional minVisible as a whole number', () => {
    const spy = vi.fn()
    const one = free.map((c) => ({ id: c.id, visible: c.id === 'email' }))
    const { unmount } = render(
      <Harness columns={free} initial={one} minVisible={Number.NaN} onChangeSpy={spy} />,
    )
    fireEvent.click(box('Email'))
    expect(spy).not.toHaveBeenCalled()
    unmount()
    render(<Harness columns={free} initial={all(free)} minVisible={1.5} />)
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(screen.getByText('1 of 4')).toBeTruthy()
  })

  it('drops the dragged column even if the order changed mid-drag', () => {
    const dt = { setData: () => {}, getData: () => '', effectAllowed: 'all', dropEffect: 'none' }
    const spy = vi.fn()
    const { rerender } = render(<ColumnPicker columns={cols} value={all()} onChange={spy} />)
    fireEvent.dragStart(document.querySelector('li[data-column-id="city"] [data-drag-handle]')!, {
      dataTransfer: dt,
    })
    const reordered = moveColumn(all(), 3, 0) // city, name, email, phone
    rerender(<ColumnPicker columns={cols} value={reordered} onChange={spy} />)
    const target = document.querySelector('li[data-column-id="phone"]')!
    fireEvent.dragOver(target, { dataTransfer: dt })
    fireEvent.drop(target, { dataTransfer: dt })
    expect(spy.mock.calls[0]![0].map((c: ColumnState) => c.id)).toEqual([
      'name',
      'email',
      'phone',
      'city',
    ])
  })

  it('clears the drop indicator when the pointer leaves the list', () => {
    const dt = { setData: () => {}, getData: () => '', effectAllowed: 'all', dropEffect: 'none' }
    render(<Harness initial={all()} />)
    fireEvent.dragStart(document.querySelector('li[data-column-id="city"] [data-drag-handle]')!, {
      dataTransfer: dt,
    })
    fireEvent.dragOver(document.querySelector('li[data-column-id="name"]')!, { dataTransfer: dt })
    expect(document.querySelector('.border-t-primary')).not.toBeNull()
    fireEvent.dragLeave(screen.getByRole('list'), { relatedTarget: document.body })
    expect(document.querySelector('.border-t-primary')).toBeNull()
  })
})
