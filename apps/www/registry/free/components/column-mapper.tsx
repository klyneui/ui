'use client'

import * as React from 'react'

import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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

/** Radix Select can't use "" as an item value, so "Don't import" gets its own token. */
const UNMAPPED = '__unmapped__'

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
                  <Select
                    value={column === null ? UNMAPPED : String(column)}
                    onValueChange={(value) =>
                      onChange(field.key, value === UNMAPPED ? null : Number(value))
                    }
                  >
                    <SelectTrigger
                      id={selectId}
                      className="w-56"
                      aria-invalid={(field.required && column === null) || undefined}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={UNMAPPED}>
                        <span className="text-muted-foreground">Don&apos;t import</span>
                      </SelectItem>
                      {table.headers.map((header, i) => (
                        <SelectItem
                          key={i}
                          value={String(i)}
                          disabled={used.has(i) && i !== column}
                        >
                          {header}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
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
