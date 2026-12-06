'use client'

import * as React from 'react'

import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { ColumnMapping, ParsedTable, TargetField } from '@/lib/importer'
import { cn } from 'cn'

export interface ColumnMapperProps {
  table: ParsedTable
  fields: TargetField[]
  mapping: ColumnMapping
  confidence?: Record<string, number>
  onChange: (fieldKey: string, column: number | null) => void
  className?: string
}

/** Lets the user confirm or fix which file column feeds each field. */
export function ColumnMapper({
  table,
  fields,
  mapping,
  confidence = {},
  onChange,
  className,
}: ColumnMapperProps) {
  const used = new Set(Object.values(mapping).filter((v): v is number => v !== null))

  return (
    <Table className={cn('rounded-md border', className)}>
      <TableHeader>
        <TableRow>
          <TableHead>Field</TableHead>
          <TableHead>Column in your file</TableHead>
          <TableHead>Sample</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {fields.map((field) => {
          const column = mapping[field.key] ?? null
          const sample = column === null ? '' : (table.rows[0]?.[column] ?? '')
          const score = confidence[field.key]
          const selectId = `column-mapper-${field.key}`
          return (
            <TableRow key={field.key}>
              <TableCell className="font-medium">
                <label htmlFor={selectId}>
                  {field.label}
                  {field.required && <span className="text-destructive ml-0.5">*</span>}
                </label>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <select
                    id={selectId}
                    className="border-input bg-background focus-visible:ring-ring h-9 w-56 rounded-md border px-2 text-sm outline-none focus-visible:ring-2"
                    value={column ?? ''}
                    onChange={(e) =>
                      onChange(field.key, e.target.value === '' ? null : Number(e.target.value))
                    }
                  >
                    <option value="">— Don&apos;t import —</option>
                    {table.headers.map((header, i) => (
                      <option key={i} value={i} disabled={used.has(i) && i !== column}>
                        {header}
                      </option>
                    ))}
                  </select>
                  {score !== undefined && score < 1 && <Badge variant="secondary">Suggested</Badge>}
                  {field.required && column === null && (
                    <Badge variant="destructive">Required</Badge>
                  )}
                </div>
              </TableCell>
              <TableCell className="text-muted-foreground max-w-48 truncate">{sample}</TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
