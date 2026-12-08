'use client'

import { CircleCheckIcon, CircleXIcon } from 'lucide-react'
import * as React from 'react'

import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import type { ColumnMapping, ParsedTable, TargetField, ValidationResult } from '@/lib/importer'

interface ValidationPreviewProps {
  table: ParsedTable
  fields: TargetField[]
  mapping: ColumnMapping
  result: ValidationResult<unknown>
  /** Table row indexes to leave out (soft-deleted rows). They are not drawn or counted. */
  removed?: ReadonlySet<number>
}

type Filter = 'all' | 'errors'

/**
 * Rows drawn at once. A large file has hundreds of thousands: drawing them all would freeze the
 * page for seconds. Every row is still validated and imported; this only limits the preview.
 */
const MAX_ROWS = 500

/** Every row as it will be imported; invalid cells are red, with the error in a tooltip. */
export function ValidationPreview({
  table,
  fields,
  mapping,
  result,
  removed,
}: ValidationPreviewProps) {
  const [filter, setFilter] = React.useState<Filter>('all')
  const cellErrors = React.useMemo(() => {
    const map = new Map<string, string>()
    for (const e of result.errors) map.set(`${e.row}:${e.field}`, e.message)
    return map
  }, [result])
  const invalidRows = React.useMemo(
    () => new Set(result.errors.map((e) => e.row).filter((row) => !removed?.has(row))),
    [result, removed],
  )
  const kept = React.useMemo(() => {
    const all = table.rows.map((_, row) => row)
    return removed && removed.size > 0 ? all.filter((row) => !removed.has(row)) : all
  }, [table, removed])
  const visible = React.useMemo(
    () => (filter === 'errors' ? kept.filter((row) => invalidRows.has(row)) : kept),
    [kept, filter, invalidRows],
  )

  return (
    <TooltipProvider delayDuration={150}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <TabsList>
            <TabsTrigger value="all">All rows ({kept.length})</TabsTrigger>
            <TabsTrigger value="errors" disabled={invalidRows.size === 0}>
              With errors ({invalidRows.size})
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <p className="text-muted-foreground text-xs">
          Hover or focus a red cell to read its error.
        </p>
      </div>

      {/* A plain <table> rather than <Table>, whose own overflow wrapper would stop the sticky
          header from sticking to the ScrollArea viewport. max-h goes on the viewport so short
          files don't leave empty space. */}
      <ScrollArea className="rounded-md border [&>[data-slot=scroll-area-viewport]]:max-h-96">
        <table className="w-full text-sm">
          <caption className="sr-only">
            Rows to import, with the line each one is on in your file. Invalid cells are marked;
            focus one to read its error.
          </caption>
          <TableHeader className="bg-muted sticky top-0 z-10">
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-16 border-r text-right">Line</TableHead>
              <TableHead className="w-10">
                <span className="sr-only">Status</span>
              </TableHead>
              {fields.map((f) => (
                <TableHead key={f.key}>
                  {f.label}
                  {f.required && (
                    <span className="text-destructive" aria-label="required">
                      *
                    </span>
                  )}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.slice(0, MAX_ROWS).map((row) => {
              const source = table.rows[row] ?? []
              const invalid = invalidRows.has(row)
              return (
                <TableRow key={row}>
                  <TableCell className="bg-muted/40 text-muted-foreground border-r text-right font-mono text-xs tabular-nums">
                    {table.rowNumbers[row]}
                  </TableCell>
                  <TableCell>
                    {invalid ? (
                      <CircleXIcon className="text-destructive size-4" aria-label="Has errors" />
                    ) : (
                      <CircleCheckIcon className="text-primary size-4" aria-label="Valid" />
                    )}
                  </TableCell>
                  {fields.map((f) => {
                    const column = mapping[f.key]
                    const value = column == null ? null : (source[column] ?? '')
                    const error = cellErrors.get(`${row}:${f.key}`)
                    const display =
                      value === null ? (
                        <span className="text-muted-foreground">Not imported</span>
                      ) : value.trim() === '' ? (
                        <span className="text-muted-foreground italic">empty</span>
                      ) : (
                        value
                      )

                    if (!error) {
                      return (
                        <TableCell key={f.key} className="max-w-56 truncate">
                          {display}
                        </TableCell>
                      )
                    }
                    return (
                      <TableCell key={f.key} className="bg-destructive/10 max-w-56 p-0">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span
                              tabIndex={0}
                              aria-invalid
                              aria-label={`${value?.trim() ? value : 'Empty'}: ${error}`}
                              className="text-destructive focus-visible:ring-destructive block cursor-help truncate p-2 underline decoration-dotted underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-inset"
                            >
                              {display}
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="top">{error}</TooltipContent>
                        </Tooltip>
                      </TableCell>
                    )
                  })}
                </TableRow>
              )
            })}
          </TableBody>
        </table>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
      {visible.length > MAX_ROWS && (
        <p className="text-muted-foreground text-xs">
          Showing the first {MAX_ROWS.toLocaleString()} of {visible.length.toLocaleString()} rows.
        </p>
      )}
    </TooltipProvider>
  )
}
