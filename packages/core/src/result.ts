import type { RowResult } from './validate'
import type { ValidationResult } from './types'

/** Index of the first item whose `row` is >= `row` (items must be sorted by row). */
function lowerBound(items: readonly { row: number }[], row: number): number {
  let lo = 0
  let hi = items.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (items[mid]!.row < row) lo = mid + 1
    else hi = mid
  }
  return lo
}

/** Replace `items`' entries for `row` with `next`, keeping the array sorted by row. */
function splice<I extends { row: number }>(items: readonly I[], row: number, next: I[]): I[] {
  const start = lowerBound(items, row)
  let end = start
  while (end < items.length && items[end]!.row === row) end++
  return [...items.slice(0, start), ...next, ...items.slice(end)]
}

/**
 * New result with `row`'s entries replaced by `rowResult` (e.g. after the row was edited and
 * re-validated). Both arrays stay sorted by row; the input is not modified.
 */
export function replaceRowResult<T>(
  result: ValidationResult<T>,
  row: number,
  rowResult: RowResult<T>,
): ValidationResult<T> {
  return {
    valid: splice(result.valid, row, rowResult.valid ? [rowResult.valid] : []),
    errors: splice(result.errors, row, rowResult.errors),
  }
}

/** New result without the given rows' valid entries and errors. */
export function omitRows<T>(
  result: ValidationResult<T>,
  rows: ReadonlySet<number>,
): ValidationResult<T> {
  return {
    valid: result.valid.filter((v) => !rows.has(v.row)),
    errors: result.errors.filter((e) => !rows.has(e.row)),
  }
}
