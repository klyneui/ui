'use client'

import * as React from 'react'

type Key<T> = keyof T & string

/** One change to make to a field of every chosen row. */
export type BulkOperation<T> =
  | { type: 'set'; field: Key<T>; value: unknown }
  | { type: 'clear'; field: Key<T> }
  | { type: 'replace'; field: Key<T>; find: string; replace: string; matchCase?: boolean }
  | { type: 'add'; field: Key<T>; amount: number }
  | { type: 'multiply'; field: Key<T>; factor: number }
  | { type: 'prefix'; field: Key<T>; text: string }
  | { type: 'suffix'; field: Key<T>; text: string }
  | { type: 'case'; field: Key<T>; to: 'upper' | 'lower' | 'title' }
  | { type: 'custom'; field: Key<T>; label: string; apply: (value: unknown, row: T) => unknown }

export interface BulkChange {
  rowId: string
  field: string
  before: unknown
  after: unknown
}

export interface BulkPreview {
  /** Cells that would change. */
  changes: BulkChange[]
  /** Rows whose new values fail `validate`; they're skipped when applying. */
  errors: { rowId: string; message: string }[]
  /** Chosen rows the operation leaves as they are. */
  unchanged: number
}

export interface BulkEditBatch {
  id: string
  label: string
  field: string
  at: Date
  changes: BulkChange[]
  /** Rows left out because their new values failed `validate`. */
  skipped: number
  undone?: boolean
}

export interface UseBulkEditOptions<T> {
  rows: readonly T[]
  getRowId: (row: T) => string
  /** Called with the new rows after an apply or undo. Store them. */
  onRowsChange: (rows: T[], batch: BulkEditBatch) => void
  /** Check a row after the change. Return a message to skip it. */
  validate?: (row: T) => string | undefined
  /**
   * Save a batch on your server. The rows change straight away; if this rejects they change back
   * and `error` is set. Called with `undo: true` when a batch is undone.
   */
  persist?: (batch: BulkEditBatch, options: { undo: boolean }) => Promise<void>
  /** Batches to show in the history, e.g. loaded from your audit log. */
  initialHistory?: BulkEditBatch[]
  /** Most batches kept. Default 50. */
  historyLimit?: number
}

const round = (n: number) => Math.round(n * 1e9) / 1e9
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The new value of one cell. Number operations leave values that aren't numbers alone. */
export function applyOperation<T>(value: unknown, op: BulkOperation<T>, row: T): unknown {
  const text = value === null || value === undefined ? '' : String(value)
  switch (op.type) {
    case 'set':
      return op.value
    case 'clear':
      return null
    case 'replace':
      if (!op.find) return value
      return text.replace(new RegExp(escapeRegExp(op.find), op.matchCase ? 'g' : 'gi'), op.replace)
    case 'add':
    case 'multiply': {
      const n =
        typeof value === 'number'
          ? value
          : typeof value === 'string' && value.trim() !== ''
            ? Number(value)
            : NaN
      if (!Number.isFinite(n)) return value
      return round(op.type === 'add' ? n + op.amount : n * op.factor)
    }
    case 'prefix':
      return op.text + text
    case 'suffix':
      return text + op.text
    case 'case':
      if (op.to === 'upper') return text.toUpperCase()
      if (op.to === 'lower') return text.toLowerCase()
      return text
        .toLowerCase()
        .replace(/(^|[\s-])(\p{L})/gu, (_, sep: string, c: string) => sep + c.toUpperCase())
    case 'custom':
      return op.apply(value, row)
  }
}

const same = (a: unknown, b: unknown) =>
  a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : Object.is(a, b)

/** Describes an operation in a few words, for history labels. */
export function describeOperation<T>(op: BulkOperation<T>, fieldLabel: string = op.field): string {
  switch (op.type) {
    case 'set':
      return `Set ${fieldLabel} to ${String(op.value)}`
    case 'clear':
      return `Clear ${fieldLabel}`
    case 'replace':
      return `Replace “${op.find}” with “${op.replace}” in ${fieldLabel}`
    case 'add':
      return `${op.amount < 0 ? 'Subtract' : 'Add'} ${Math.abs(op.amount)} ${op.amount < 0 ? 'from' : 'to'} ${fieldLabel}`
    case 'multiply':
      return `Multiply ${fieldLabel} by ${op.factor}`
    case 'prefix':
      return `Add “${op.text}” before ${fieldLabel}`
    case 'suffix':
      return `Add “${op.text}” after ${fieldLabel}`
    case 'case':
      return `Change ${fieldLabel} to ${op.to === 'title' ? 'Title Case' : `${op.to}case`}`
    case 'custom':
      return `${op.label} (${fieldLabel})`
  }
}

let batchCount = 0

/**
 * Headless bulk editing: selection, preview of a change, apply with optional saving, and a
 * history with undo. Rows stay yours: changes arrive through `onRowsChange`.
 */
export function useBulkEdit<T>({
  rows,
  getRowId,
  onRowsChange,
  validate,
  persist,
  initialHistory = [],
  historyLimit = 50,
}: UseBulkEditOptions<T>) {
  const [selectedIds, setSelectedIds] = React.useState<ReadonlySet<string>>(() => new Set())
  const [history, setHistory] = React.useState<BulkEditBatch[]>(initialHistory)
  const [error, setError] = React.useState<Error | null>(null)
  const [busy, setBusy] = React.useState(false)
  // The latest rows, so an async persist that fails rolls back from what's current.
  const rowsRef = React.useRef(rows)
  React.useEffect(() => {
    rowsRef.current = rows
  })

  const ids = rows.map(getRowId)
  const present = new Set(ids)
  const selected = new Set([...selectedIds].filter((id) => present.has(id)))
  const selectedRows = rows.filter((r) => selected.has(getRowId(r)))

  const read = (row: T, field: string) => (row as Record<string, unknown>)[field]
  const write = (row: T, field: string, value: unknown) => ({ ...row, [field]: value }) as T

  const plan = (op: BulkOperation<T>, targetIds?: readonly string[]) => {
    const target = targetIds ? new Set(targetIds) : selected
    const changes: BulkChange[] = []
    const errors: BulkPreview['errors'] = []
    let unchanged = 0
    for (const row of rows) {
      const rowId = getRowId(row)
      if (!target.has(rowId)) continue
      const before = read(row, op.field)
      const after = applyOperation(before, op, row)
      if (same(before, after)) {
        unchanged++
        continue
      }
      const message = validate?.(write(row, op.field, after))
      if (message) errors.push({ rowId, message })
      changes.push({ rowId, field: op.field, before, after })
    }
    return { changes, errors, unchanged }
  }

  const patch = (source: readonly T[], changes: BulkChange[], dir: 'after' | 'before') => {
    const byRow = new Map<string, BulkChange[]>()
    for (const c of changes) byRow.set(c.rowId, [...(byRow.get(c.rowId) ?? []), c])
    return source.map((row) => {
      const list = byRow.get(getRowId(row))
      if (!list) return row
      return list.reduce((r, c) => write(r, c.field, c[dir]), row)
    })
  }

  const commit = async (next: T[], batch: BulkEditBatch, undo: boolean, rollback: () => T[]) => {
    setError(null)
    onRowsChange(next, batch)
    if (!persist) return true
    setBusy(true)
    try {
      await persist(batch, { undo })
      return true
    } catch (err) {
      onRowsChange(rollback(), batch)
      setError(err instanceof Error ? err : new Error(String(err)))
      return false
    } finally {
      setBusy(false)
    }
  }

  const apply = async (
    op: BulkOperation<T>,
    label?: string,
    options: { ids?: readonly string[]; includeInvalid?: boolean } = {},
  ): Promise<BulkEditBatch | undefined> => {
    const { changes, errors } = plan(op, options.ids)
    const bad = new Set(errors.map((e) => e.rowId))
    const kept = options.includeInvalid ? changes : changes.filter((c) => !bad.has(c.rowId))
    const batch: BulkEditBatch = {
      id: `batch-${Date.now().toString(36)}-${++batchCount}`,
      label: label ?? describeOperation(op),
      field: op.field,
      at: new Date(),
      changes: kept,
      skipped: options.includeInvalid ? 0 : bad.size,
    }
    if (kept.length === 0) return batch
    const ok = await commit(patch(rows, kept, 'after'), batch, false, () =>
      patch(rowsRef.current, kept, 'before'),
    )
    if (!ok) return undefined
    setHistory((h) => [batch, ...h].slice(0, historyLimit))
    return batch
  }

  /**
   * Puts a batch's cells back. A cell changed again since is left as it is and counted as a
   * conflict.
   */
  const undo = async (batchId?: string): Promise<{ reverted: number; conflicts: number }> => {
    const batch = batchId ? history.find((b) => b.id === batchId) : history.find((b) => !b.undone)
    if (!batch || batch.undone) return { reverted: 0, conflicts: 0 }
    const current = new Map(rows.map((r) => [getRowId(r), r]))
    const revertable = batch.changes.filter((c) => {
      const row = current.get(c.rowId)
      return row !== undefined && same(read(row, c.field), c.after)
    })
    const conflicts = batch.changes.length - revertable.length
    if (revertable.length > 0) {
      const undoBatch = { ...batch, changes: revertable }
      const ok = await commit(patch(rows, revertable, 'before'), undoBatch, true, () =>
        patch(rowsRef.current, revertable, 'after'),
      )
      if (!ok) return { reverted: 0, conflicts }
    }
    setHistory((h) => h.map((b) => (b.id === batch.id ? { ...b, undone: true } : b)))
    return { reverted: revertable.length, conflicts }
  }

  return {
    /** The `getRowId` you passed, for components built on the hook. */
    getRowId,
    // selection
    selectedIds: selected as ReadonlySet<string>,
    selectedRows,
    selectedCount: selected.size,
    allSelected: rows.length > 0 && selected.size === rows.length,
    someSelected: selected.size > 0 && selected.size < rows.length,
    isSelected: (id: string) => selected.has(id),
    toggle: (id: string) =>
      setSelectedIds((s) => {
        const next = new Set(s)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        return next
      }),
    select: (next: Iterable<string>) => setSelectedIds(new Set(next)),
    selectAll: () => setSelectedIds(new Set(ids)),
    clear: () => setSelectedIds(new Set()),
    // editing
    preview: (op: BulkOperation<T>, targetIds?: readonly string[]): BulkPreview =>
      plan(op, targetIds),
    apply,
    undo,
    history,
    canUndo: history.some((b) => !b.undone),
    busy,
    error,
    clearError: () => setError(null),
  }
}

export type BulkEdit<T> = ReturnType<typeof useBulkEdit<T>>
