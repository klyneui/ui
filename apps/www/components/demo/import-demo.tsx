'use client'

import * as React from 'react'
import { z } from 'zod'

import type { TargetField } from '@/lib/importer'
import { ColumnMapper } from '@/registry/free/components/column-mapper'
import { useCsvImport } from '@/registry/free/hooks/use-csv-import'

const fields: TargetField[] = [
  { key: 'name', label: 'Full name', required: true, aliases: ['name', 'customer'] },
  { key: 'email', label: 'Email', required: true, schema: z.email('Not a valid email') },
  { key: 'phone', label: 'Phone', aliases: ['mobile', 'tel'] },
  { key: 'signup', label: 'Signup date', schema: z.iso.date('Use YYYY-MM-DD') },
]

/** Live demo on the home page — uses only FREE registry items. */
export function ImportDemo() {
  const importer = useCsvImport(fields)
  const { status, table, mapping, confidence, result, error } = importer

  return (
    <div className="bg-card text-card-foreground w-full max-w-3xl space-y-4 rounded-xl border p-6 text-left">
      <label className="block">
        <span className="mb-2 block text-sm font-medium">Drop in a messy CSV</span>
        <input
          type="file"
          accept=".csv,text/csv"
          className="text-sm"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void importer.loadFile(file)
          }}
        />
      </label>

      {error && <p className="text-destructive text-sm">{error}</p>}

      {table && (
        <>
          <p className="text-muted-foreground text-sm">
            {table.rows.length} rows · {table.headers.length} columns · delimiter “{table.delimiter}
            ”
          </p>
          <ColumnMapper
            table={table}
            fields={fields}
            mapping={mapping}
            confidence={confidence}
            onChange={importer.setColumn}
          />
          <button
            type="button"
            onClick={() => void importer.validate()}
            className="bg-primary text-primary-foreground h-9 rounded-md px-4 text-sm font-medium"
          >
            {status === 'validating' ? 'Validating…' : 'Validate'}
          </button>
        </>
      )}

      {result && (
        <div className="text-sm">
          <p>
            ✅ {result.valid.length} valid · ❌ {result.errors.length} errors
          </p>
          <ul className="text-muted-foreground mt-2 list-disc pl-5">
            {result.errors.slice(0, 10).map((e, i) => (
              <li key={i}>
                Row {e.row + 2}, {e.field}: {e.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
