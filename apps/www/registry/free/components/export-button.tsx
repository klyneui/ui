'use client'

import * as React from 'react'
import { cn } from 'cn'
import { CheckIcon, ChevronDownIcon, DownloadIcon, Loader2Icon, XIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  useExport,
  type ExportColumnDef,
  type ExportResult,
  type ExportSource,
} from '@/hooks/use-export'
import type { CsvOptions } from '@/lib/export'

export type ExportFormat = 'csv' | 'excel' | 'tsv'

const formatOptions: Record<ExportFormat, CsvOptions> = {
  csv: { delimiter: ',', bom: false },
  excel: { delimiter: ';', bom: true },
  tsv: { delimiter: '\t', bom: false },
}

export interface ExportScope<T> {
  id: string
  label: string
  /** The rows for this choice, or an async `source`. */
  rows?: readonly T[]
  source?: ExportSource<T>
  /** Shown next to the label when the rows come from a source. */
  count?: number
}

export interface ExportButtonLabels {
  export: string
  exporting: (percent: number | undefined) => string
  cancel: string
  exportRows: (count: number) => string
  done: (count: number) => string
  cancelled: string
  failed: (message: string) => string
  rows: string
  format: string
  formats: Record<ExportFormat, string>
}

export const defaultExportButtonLabels: ExportButtonLabels = {
  export: 'Export',
  exporting: (p) => (p === undefined ? 'Exporting…' : `Exporting… ${p}%`),
  cancel: 'Cancel export',
  exportRows: (n) => `Export ${n.toLocaleString()} ${n === 1 ? 'row' : 'rows'}`,
  done: (n) => `Exported ${n.toLocaleString()} ${n === 1 ? 'row' : 'rows'}`,
  cancelled: 'Export cancelled',
  failed: (m) => `Export failed: ${m}`,
  rows: 'Rows',
  format: 'Format',
  formats: { csv: 'CSV', excel: 'Excel (semicolons)', tsv: 'Tab-separated' },
}

export interface ExportButtonProps<T> {
  /** The rows to export. */
  rows?: readonly T[]
  /** Or load them a page at a time: `({ page, signal }) => Promise<{ rows, done, total }>`. */
  source?: ExportSource<T>
  /** Choices such as all, selected and current view, shown in a menu with their counts. */
  scopes?: ExportScope<T>[]
  /** Leave out to export every field. */
  columns?: ExportColumnDef<T>[]
  /** Before the date: `contacts` → `contacts-2026-12-12.csv`. */
  fileName?: string
  /** CSV options; a picked format's separator and BOM win. */
  options?: CsvOptions
  /** Formats to choose from in the menu. One or none: no choice is shown. */
  formats?: ExportFormat[]
  defaultFormat?: ExportFormat
  variant?: React.ComponentProps<typeof Button>['variant']
  size?: 'sm' | 'default' | 'lg'
  /** Just the icon; the label becomes its accessible name. */
  iconOnly?: boolean
  disabled?: boolean
  onExported?: (result: ExportResult) => void
  onError?: (error: Error) => void
  labels?: Partial<ExportButtonLabels>
  className?: string
}

/** Exports rows to CSV in one click, or from a menu of row choices and formats. */
export function ExportButton<T>({
  rows,
  source,
  scopes,
  columns,
  fileName,
  options,
  formats,
  defaultFormat,
  variant = 'outline',
  size = 'sm',
  iconOnly = false,
  disabled = false,
  onExported,
  onError,
  labels: labelsProp,
  className,
}: ExportButtonProps<T>) {
  const labels = { ...defaultExportButtonLabels, ...labelsProp }
  const [format, setFormat] = React.useState<ExportFormat>(defaultFormat ?? formats?.[0] ?? 'csv')
  const [announce, setAnnounce] = React.useState('')
  const [flash, setFlash] = React.useState(false)
  const exporter = useExport<T>({ columns, fileName, options, onExported, onError })
  const { status, progress } = exporter
  const running = status === 'running'
  const percent =
    progress.total !== undefined && progress.total > 0
      ? Math.round((progress.rows / progress.total) * 100)
      : undefined

  const start = async (src: ExportSource<T>) => {
    setAnnounce('')
    const result = await exporter.run(src, {
      options: formats?.length ? formatOptions[format] : undefined,
    })
    if (result) {
      setAnnounce(labels.done(result.rowCount))
      setFlash(true)
      setTimeout(() => setFlash(false), 1500)
    }
  }

  const cancel = () => {
    exporter.cancel()
    setAnnounce(labels.cancelled)
  }

  // Errors are announced from the hook's state.
  const message =
    status === 'error' && exporter.error ? labels.failed(exporter.error.message) : announce

  const mainSource = source ?? rows
  const mainCount = rows?.length
  const nothing = !source && !scopes?.length && (rows?.length ?? 0) === 0
  const hasMenu = !!scopes?.length || (formats?.length ?? 0) > 1

  const icon = running ? (
    <Loader2Icon className="animate-spin" />
  ) : flash ? (
    <CheckIcon />
  ) : (
    <DownloadIcon />
  )
  const text = running ? labels.exporting(percent) : labels.export
  const buttonSize = iconOnly ? (size === 'default' ? 'icon' : `icon-${size}`) : size

  const trigger = (
    <Button
      type="button"
      variant={variant}
      size={buttonSize as React.ComponentProps<typeof Button>['size']}
      disabled={disabled || nothing || (running && !hasMenu)}
      aria-label={iconOnly ? text : undefined}
      title={iconOnly ? text : undefined}
      onClick={hasMenu || !mainSource ? undefined : () => void start(mainSource)}
      className={cn(!iconOnly && 'tabular-nums', className)}
    >
      {icon}
      {!iconOnly && text}
      {hasMenu && !iconOnly && <ChevronDownIcon className="text-muted-foreground" />}
    </Button>
  )

  return (
    <span data-slot="export-button" className="inline-flex items-center gap-1">
      {hasMenu ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild disabled={disabled || running}>
            {trigger}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-52">
            {scopes?.length ? (
              <>
                <DropdownMenuLabel>{labels.rows}</DropdownMenuLabel>
                {scopes.map((scope) => {
                  const count = scope.rows?.length ?? scope.count
                  const src = scope.source ?? scope.rows
                  return (
                    <DropdownMenuItem
                      key={scope.id}
                      disabled={!src || count === 0}
                      onSelect={() => src && void start(src)}
                    >
                      <span className="flex-1">{scope.label}</span>
                      {count !== undefined && (
                        <span className="text-muted-foreground text-xs tabular-nums">
                          {count.toLocaleString()}
                        </span>
                      )}
                    </DropdownMenuItem>
                  )
                })}
              </>
            ) : (
              <DropdownMenuItem
                disabled={!mainSource}
                onSelect={() => mainSource && void start(mainSource)}
              >
                <DownloadIcon />
                {mainCount !== undefined ? labels.exportRows(mainCount) : labels.export}
              </DropdownMenuItem>
            )}
            {formats && formats.length > 1 && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>{labels.format}</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={format}
                  onValueChange={(v) => setFormat(v as ExportFormat)}
                >
                  {formats.map((f) => (
                    <DropdownMenuRadioItem
                      key={f}
                      value={f}
                      // Keep the menu open so the export can follow.
                      onSelect={(e) => e.preventDefault()}
                    >
                      {labels.formats[f]}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        trigger
      )}
      {running && (
        <Button
          type="button"
          variant="ghost"
          size={size === 'default' ? 'icon' : `icon-${size}`}
          aria-label={labels.cancel}
          title={labels.cancel}
          onClick={cancel}
        >
          <XIcon />
        </Button>
      )}
      <span role="status" className="sr-only">
        {message}
      </span>
    </span>
  )
}
