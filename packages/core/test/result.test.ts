import { describe, expect, it } from 'vitest'

import { omitRows, replaceRowResult, type ValidationResult } from '../src'

const ok = (row: number) => ({ row, line: row + 2, data: { n: row } })
const err = (row: number, field = 'n') => ({ row, line: row + 2, field, message: 'bad' })

describe('replaceRowResult', () => {
  it('swaps an invalid row for a valid one, keeping valid sorted by row', () => {
    const result: ValidationResult = { valid: [ok(0), ok(2)], errors: [err(1)] }
    const next = replaceRowResult(result, 1, { valid: ok(1), errors: [] })
    expect(next.valid.map((v) => v.row)).toEqual([0, 1, 2])
    expect(next.errors).toEqual([])
  })

  it('swaps a valid row for errors, keeping errors sorted by row', () => {
    const result: ValidationResult = { valid: [ok(1)], errors: [err(0), err(2)] }
    const next = replaceRowResult(result, 1, { errors: [err(1, 'a'), err(1, 'b')] })
    expect(next.valid).toEqual([])
    expect(next.errors.map((e) => `${e.row}${e.field}`)).toEqual(['0n', '1a', '1b', '2n'])
  })

  it('replaces multiple old errors of the same row', () => {
    const result: ValidationResult = { valid: [], errors: [err(0), err(1, 'a'), err(1, 'b')] }
    const next = replaceRowResult(result, 1, { errors: [err(1, 'c')] })
    expect(next.errors.map((e) => `${e.row}${e.field}`)).toEqual(['0n', '1c'])
  })

  it('does not mutate its input', () => {
    const result: ValidationResult = { valid: [ok(0), ok(2)], errors: [err(1)] }
    const snapshot = structuredClone(result)
    replaceRowResult(result, 1, { valid: ok(1), errors: [] })
    expect(result).toEqual(snapshot)
  })
})

describe('omitRows', () => {
  it('drops valid entries and errors of the given rows', () => {
    const result: ValidationResult = { valid: [ok(0), ok(2)], errors: [err(1), err(3)] }
    const next = omitRows(result, new Set([2, 3]))
    expect(next.valid.map((v) => v.row)).toEqual([0])
    expect(next.errors.map((e) => e.row)).toEqual([1])
  })
})
