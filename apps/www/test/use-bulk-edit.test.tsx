import { act, renderHook } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'

import {
  applyOperation,
  useBulkEdit,
  type BulkOperation,
  type UseBulkEditOptions,
} from '@/hooks/use-bulk-edit'

type Row = { id: string; name: string; price: number; status: string; tags?: string }

const start: Row[] = [
  { id: 'a', name: 'apple', price: 10, status: 'draft' },
  { id: 'b', name: 'Banana split', price: 20, status: 'live' },
  { id: 'c', name: 'cherry', price: 30, status: 'draft' },
]

function setup(extra: Partial<UseBulkEditOptions<Row>> = {}) {
  const onRowsChange = vi.fn()
  const hook = renderHook(() => {
    const [rows, setRows] = React.useState(start)
    const bulk = useBulkEdit<Row>({
      rows,
      getRowId: (r) => r.id,
      onRowsChange: (next, batch) => {
        setRows(next)
        onRowsChange(next, batch)
      },
      ...extra,
    })
    return { rows, setRows, bulk }
  })
  return { ...hook, onRowsChange }
}

describe('applyOperation', () => {
  const row = start[1]!
  it.each<[BulkOperation<Row>, unknown, unknown]>([
    [{ type: 'set', field: 'status', value: 'archived' }, 'live', 'archived'],
    [{ type: 'clear', field: 'status' }, 'live', null],
    [
      { type: 'replace', field: 'name', find: 'banana', replace: 'Mango' },
      'Banana split',
      'Mango split',
    ],
    [
      { type: 'replace', field: 'name', find: 'banana', replace: 'x', matchCase: true },
      'Banana split',
      'Banana split',
    ],
    [{ type: 'add', field: 'price', amount: 5 }, 20, 25],
    [{ type: 'multiply', field: 'price', factor: 1.1 }, 20, 22],
    [{ type: 'prefix', field: 'name', text: 'New ' }, 'Banana split', 'New Banana split'],
    [{ type: 'suffix', field: 'name', text: '!' }, 'Banana split', 'Banana split!'],
    [{ type: 'case', field: 'name', to: 'upper' }, 'Banana split', 'BANANA SPLIT'],
    [{ type: 'case', field: 'name', to: 'title' }, 'banana split', 'Banana Split'],
    [
      {
        type: 'custom',
        field: 'price',
        label: 'Round',
        apply: (v) => Math.round(Number(v) / 10) * 10,
      },
      24,
      20,
    ],
  ])('%o', (op, before, after) => {
    expect(applyOperation(before, op, row)).toEqual(after)
  })

  it('rounds money-like results to avoid 22.000000000000004', () => {
    expect(applyOperation(20, { type: 'multiply', field: 'price', factor: 1.1 }, row)).toBe(22)
    expect(applyOperation(0.1, { type: 'add', field: 'price', amount: 0.2 }, row)).toBe(0.3)
  })

  it('leaves non-numbers alone for number operations', () => {
    expect(applyOperation('n/a', { type: 'add', field: 'price', amount: 1 }, row)).toBe('n/a')
  })
})

describe('useBulkEdit selection', () => {
  it('toggles, selects all and clears', () => {
    const { result } = setup()
    act(() => result.current.bulk.toggle('a'))
    expect(result.current.bulk.selectedCount).toBe(1)
    expect(result.current.bulk.someSelected).toBe(true)
    act(() => result.current.bulk.selectAll())
    expect(result.current.bulk.allSelected).toBe(true)
    expect(result.current.bulk.selectedRows.map((r) => r.id)).toEqual(['a', 'b', 'c'])
    act(() => result.current.bulk.clear())
    expect(result.current.bulk.selectedCount).toBe(0)
  })

  it('forgets selected ids whose rows are gone', () => {
    const { result } = setup()
    act(() => result.current.bulk.select(['a', 'c']))
    act(() => result.current.setRows(start.slice(0, 2)))
    expect(result.current.bulk.selectedRows.map((r) => r.id)).toEqual(['a'])
    expect(result.current.bulk.selectedCount).toBe(1)
  })
})

describe('useBulkEdit preview, apply and undo', () => {
  it('previews only the cells that change, with validation errors', () => {
    const { result } = setup({
      validate: (row) => (row.price > 25 ? 'Price must be 25 or less' : undefined),
    })
    act(() => result.current.bulk.select(['a', 'b', 'c']))
    const preview = result.current.bulk.preview({ type: 'add', field: 'price', amount: 10 })
    expect(preview.changes.map((c) => [c.rowId, c.before, c.after])).toEqual([
      ['a', 10, 20],
      ['b', 20, 30],
      ['c', 30, 40],
    ])
    expect(preview.errors).toEqual([
      { rowId: 'b', message: 'Price must be 25 or less' },
      { rowId: 'c', message: 'Price must be 25 or less' },
    ])
    expect(preview.unchanged).toBe(0)

    const same = result.current.bulk.preview({ type: 'set', field: 'status', value: 'draft' })
    expect(same.changes.map((c) => c.rowId)).toEqual(['b'])
    expect(same.unchanged).toBe(2)
  })

  it('applies to the selected rows, records a batch and undoes it', async () => {
    const { result, onRowsChange } = setup()
    act(() => result.current.bulk.select(['a', 'c']))
    await act(async () => {
      await result.current.bulk.apply({ type: 'set', field: 'status', value: 'live' }, 'Publish')
    })
    expect(result.current.rows.map((r) => r.status)).toEqual(['live', 'live', 'live'])
    const batch = result.current.bulk.history[0]!
    expect(batch).toMatchObject({ label: 'Publish', field: 'status' })
    expect(batch.changes).toHaveLength(2)
    expect(onRowsChange).toHaveBeenCalledTimes(1)

    await act(async () => {
      await result.current.bulk.undo(batch.id)
    })
    expect(result.current.rows.map((r) => r.status)).toEqual(['draft', 'live', 'draft'])
    expect(result.current.bulk.history[0]!.undone).toBe(true)
  })

  it('skips rows with errors unless told to apply anyway', async () => {
    const { result } = setup({ validate: (row) => (row.price > 25 ? 'Too high' : undefined) })
    act(() => result.current.bulk.selectAll())
    await act(async () => {
      await result.current.bulk.apply({ type: 'add', field: 'price', amount: 10 })
    })
    expect(result.current.rows.map((r) => r.price)).toEqual([20, 20, 30])
    expect(result.current.bulk.history[0]!.skipped).toBe(2)
  })

  it('undo leaves cells that were changed again since', async () => {
    const { result } = setup()
    act(() => result.current.bulk.select(['a']))
    await act(async () => {
      await result.current.bulk.apply({ type: 'set', field: 'status', value: 'live' })
    })
    const first = result.current.bulk.history[0]!
    act(() =>
      result.current.setRows((rows) =>
        rows.map((r) => (r.id === 'a' ? { ...r, status: 'sold' } : r)),
      ),
    )
    let outcome: Awaited<ReturnType<typeof result.current.bulk.undo>>
    await act(async () => {
      outcome = await result.current.bulk.undo(first.id)
    })
    expect(outcome!).toEqual({ reverted: 0, conflicts: 1 })
    expect(result.current.rows[0]!.status).toBe('sold')
  })

  it('rolls back when persisting fails', async () => {
    const persist = vi.fn().mockRejectedValue(new Error('Database is offline'))
    const { result } = setup({ persist })
    act(() => result.current.bulk.select(['a']))
    await act(async () => {
      await result.current.bulk
        .apply({ type: 'set', field: 'status', value: 'live' })
        .catch(() => {})
    })
    expect(persist).toHaveBeenCalled()
    expect(result.current.rows[0]!.status).toBe('draft')
    expect(result.current.bulk.error?.message).toBe('Database is offline')
    expect(result.current.bulk.history).toHaveLength(0)
  })

  it('applies to given ids instead of the selection', async () => {
    const { result } = setup()
    await act(async () => {
      await result.current.bulk.apply({ type: 'clear', field: 'status' }, undefined, { ids: ['b'] })
    })
    expect(result.current.rows[1]!.status).toBeNull()
  })
})
