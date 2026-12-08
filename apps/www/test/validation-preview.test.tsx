import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { ValidationPreview } from '@/components/validation-preview'
import type { ParsedTable, TargetField } from '@/lib/importer'

const fields: TargetField[] = [{ key: 'name', label: 'Name' }]

function tableOf(count: number): ParsedTable {
  return {
    headers: ['Name'],
    rows: Array.from({ length: count }, (_, i) => [`Person ${i}`]),
    rowNumbers: Array.from({ length: count }, (_, i) => i + 2),
    delimiter: ',',
  }
}

/** Rows drawn in the table body. */
const bodyRows = (container: HTMLElement) => container.querySelectorAll('tbody tr').length

afterEach(cleanup)

describe('ValidationPreview', () => {
  it('draws at most 500 rows of a large file, and says so', () => {
    const table = tableOf(1200)
    const { container } = render(
      <ValidationPreview
        table={table}
        fields={fields}
        mapping={{ name: 0 }}
        result={{ valid: [], errors: [] }}
      />,
    )

    expect(bodyRows(container)).toBe(500)
    expect(screen.getByText('Showing the first 500 of 1,200 rows.')).toBeTruthy()
  })

  it('draws every row of a small file, without a note', () => {
    const { container } = render(
      <ValidationPreview
        table={tableOf(3)}
        fields={fields}
        mapping={{ name: 0 }}
        result={{ valid: [], errors: [] }}
      />,
    )

    expect(bodyRows(container)).toBe(3)
    expect(screen.queryByText(/Showing the first/)).toBeNull()
  })

  it('hides removed rows and leaves them out of the counts', () => {
    const { container } = render(
      <ValidationPreview
        table={tableOf(3)}
        fields={fields}
        mapping={{ name: 0 }}
        result={{ valid: [], errors: [] }}
        removed={new Set([1])}
      />,
    )

    expect(bodyRows(container)).toBe(2)
    expect(screen.getByRole('tab', { name: 'All rows (2)' })).toBeTruthy()
    expect(screen.queryByText('Person 1')).toBeNull()
  })
})
