'use client'

import {
  ArrowLeftIcon,
  CheckIcon,
  CircleAlertIcon,
  CircleCheckBigIcon,
  ClipboardPasteIcon,
  DownloadIcon,
  FileTextIcon,
  LoaderCircleIcon,
  LockIcon,
  RotateCcwIcon,
  UploadIcon,
} from 'lucide-react'
import Link from 'fumadocs-core/link'
import * as React from 'react'
import { z } from 'zod'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { toCleanCsv, toRejectedCsv, type TargetField, type ValidationResult } from '@/lib/importer'
import { cn } from '@/lib/utils'
import { ColumnMapper } from '@/registry/free/components/column-mapper'
import { FileDropzone } from '@/registry/free/components/file-dropzone'
import { useCsvImport } from '@/registry/free/hooks/use-csv-import'
import { ValidationPreview } from '@/registry/free/components/validation-preview'

const fields: TargetField[] = [
  { key: 'name', label: 'Full name', required: true, aliases: ['name', 'customer'] },
  { key: 'email', label: 'Email', required: true, schema: z.email('Not a valid email') },
  { key: 'phone', label: 'Phone', aliases: ['mobile', 'tel'] },
  { key: 'signup', label: 'Signup date', schema: z.iso.date('Use YYYY-MM-DD') },
]

const samples = [
  { file: 'messy-crm-export.csv', about: 'Typos, a missing name, a blank line, bad dates' },
  { file: 'european-contacts.csv', about: 'Semicolons, accents, a column to match by hand' },
  { file: 'clean-contacts.tsv', about: 'Tab-separated and fully valid' },
]

const MAX_SIZE = 20 * 1024 * 1024

const steps = [
  { id: 'upload', label: 'Upload' },
  { id: 'map', label: 'Match columns' },
  { id: 'review', label: 'Review' },
  { id: 'done', label: 'Import' },
] as const
type Step = (typeof steps)[number]['id']

/** Save text as a file. The BOM makes Excel open UTF-8 (José, Zoë…) correctly. */
function download(filename: string, csv: string) {
  const url = URL.createObjectURL(new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

/** Live demo on the home page — uses only FREE registry items. */
export function ImportDemo() {
  const importer = useCsvImport(fields)
  const { status, table, mapping, confidence, result } = importer
  const [fileName, setFileName] = React.useState<string | null>(null)
  const [notice, setNotice] = React.useState<string | null>(null)
  const [pasted, setPasted] = React.useState('')
  // Which validation result was "imported"; validating again starts a fresh review.
  const [imported, setImported] = React.useState<ValidationResult | null>(null)

  const step: Step = result ? (imported === result ? 'done' : 'review') : table ? 'map' : 'upload'
  const error = notice ?? importer.error
  const busy = status === 'parsing'

  const load = (file: File) => {
    setNotice(null)
    setFileName(file.name)
    void importer.loadFile(file)
  }

  const loadSample = async (name: string) => {
    setNotice(null)
    try {
      const response = await fetch(`/samples/${name}`)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      load(new File([await response.blob()], name, { type: 'text/csv' }))
    } catch {
      setNotice(`Couldn't download ${name}. Check your connection and try again.`)
    }
  }

  const startOver = () => {
    importer.reset()
    setImported(null)
    setFileName(null)
    setNotice(null)
  }

  const invalidRows = table && result ? table.rows.length - result.valid.length : 0
  const validCount = result?.valid.length ?? 0

  return (
    <Card className="w-full gap-0 overflow-hidden py-0 text-left shadow-lg shadow-black/5">
      <CardHeader className="bg-muted/40 border-b px-4 py-3 sm:px-6 [.border-b]:pb-3">
        <Stepper current={step} />
      </CardHeader>

      <CardContent className="space-y-5 px-4 py-6 sm:px-6">
        {error && (
          <Alert variant="destructive">
            <CircleAlertIcon />
            <AlertTitle>That file didn&apos;t load</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {step === 'upload' && (
          <>
            <div className="space-y-1">
              <h3 className="text-lg font-semibold tracking-tight">Import contacts</h3>
              <p className="text-muted-foreground text-sm">
                We&apos;ll look for these columns:{' '}
                {fields.map((f, i) => (
                  <React.Fragment key={f.key}>
                    {i > 0 && ', '}
                    <span className="text-foreground font-medium">{f.label}</span>
                    {f.required && <span className="text-destructive">*</span>}
                  </React.Fragment>
                ))}
                . Names don&apos;t need to match exactly.
              </p>
            </div>

            <Tabs defaultValue="file">
              <TabsList>
                <TabsTrigger value="file">
                  <UploadIcon /> Upload a file
                </TabsTrigger>
                <TabsTrigger value="paste">
                  <ClipboardPasteIcon /> Paste cells
                </TabsTrigger>
              </TabsList>
              <TabsContent value="file" className="pt-2">
                {busy ? (
                  <div className="text-muted-foreground flex min-h-48 items-center justify-center gap-2 rounded-lg border text-sm">
                    <LoaderCircleIcon className="size-4 animate-spin" /> Reading {fileName}…
                  </div>
                ) : (
                  <FileDropzone
                    onFile={load}
                    onReject={(message) => setNotice(message)}
                    maxSize={MAX_SIZE}
                  />
                )}
              </TabsContent>
              <TabsContent value="paste" className="space-y-3 pt-2">
                <Textarea
                  aria-label="Pasted cells"
                  value={pasted}
                  onChange={(e) => setPasted(e.target.value)}
                  placeholder={
                    'Copy a range from Excel or Google Sheets and paste it here, headers included.\n\nFull name\tEmail\nAda Lovelace\tada@example.com'
                  }
                  className="min-h-48 font-mono text-xs"
                />
                <Button
                  disabled={pasted.trim() === '' || busy}
                  onClick={() =>
                    load(new File([pasted], 'pasted-cells.tsv', { type: 'text/plain' }))
                  }
                >
                  Use these cells
                </Button>
              </TabsContent>
            </Tabs>

            <div className="space-y-2">
              <p className="text-sm font-medium">No file handy? Try a sample</p>
              <ul className="grid gap-2 sm:grid-cols-3">
                {samples.map((s) => (
                  <li key={s.file}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void loadSample(s.file)}
                      className="hover:bg-muted/60 focus-visible:ring-ring/50 flex h-full w-full items-start gap-2.5 rounded-md border p-3 text-left text-sm transition-colors outline-none focus-visible:ring-[3px] disabled:opacity-50"
                    >
                      <FileTextIcon className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{s.file}</span>
                        <span className="text-muted-foreground block text-xs">{s.about}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}

        {step === 'map' && table && (
          <>
            <FileSummary
              name={fileName}
              details={[
                `${table.rows.length} ${table.rows.length === 1 ? 'row' : 'rows'}`,
                `${table.headers.length} columns`,
                table.delimiter === '\t' ? 'tab-separated' : `"${table.delimiter}" separated`,
              ]}
              onChange={startOver}
            />
            <div className="space-y-1">
              <h3 className="text-lg font-semibold tracking-tight">Match your columns</h3>
              <p className="text-muted-foreground text-sm">
                We matched what we could. Check the suggestions and pick a column for anything left
                empty.
              </p>
            </div>
            <ColumnMapper
              table={table}
              fields={fields}
              mapping={mapping}
              confidence={confidence}
              onChange={importer.setColumn}
            />
          </>
        )}

        {step === 'review' && table && result && (
          <>
            <div className="space-y-1">
              <h3 className="text-lg font-semibold tracking-tight">
                {invalidRows === 0
                  ? `All ${validCount} rows are ready`
                  : `${validCount} of ${table.rows.length} rows are ready`}
              </h3>
              <p className="text-muted-foreground text-sm">
                {invalidRows === 0
                  ? 'Every cell passed validation.'
                  : `${invalidRows} ${invalidRows === 1 ? 'row has' : 'rows have'} errors. Import the valid rows now, and download the rest as rejected.csv to fix and upload again.`}
              </p>
              {invalidRows > 0 && (
                <p className="text-sm">
                  Need Excel files or the whole flow in one component?{' '}
                  <Link
                    href="/docs/blocks/import-wizard"
                    className="text-primary font-medium underline-offset-4 hover:underline"
                  >
                    Try the Pro import wizard →
                  </Link>
                </p>
              )}
            </div>
            <ValidationPreview table={table} fields={fields} mapping={mapping} result={result} />
          </>
        )}

        {step === 'done' && result && (
          <>
            <div className="flex items-start gap-3">
              <CircleCheckBigIcon className="text-primary mt-0.5 size-6 shrink-0" />
              <div className="space-y-1">
                <h3 className="text-lg font-semibold tracking-tight">
                  Imported {validCount} {validCount === 1 ? 'contact' : 'contacts'}
                </h3>
                <p className="text-muted-foreground text-sm">
                  This is what your <code className="font-mono text-xs">onImport</code> handler
                  would receive: typed objects, already validated.
                </p>
              </div>
            </div>
            <ScrollArea className="bg-muted/50 rounded-md border [&>[data-slot=scroll-area-viewport]]:max-h-80">
              <pre className="p-4 font-mono text-xs leading-relaxed">
                {JSON.stringify(
                  result.valid.map((v) => v.data),
                  null,
                  2,
                )}
              </pre>
              <ScrollBar orientation="horizontal" />
            </ScrollArea>
          </>
        )}
      </CardContent>

      <CardFooter className="bg-muted/40 flex flex-wrap items-center gap-2 border-t px-4 py-3 sm:px-6 [.border-t]:pt-3">
        {step === 'upload' && (
          <p className="text-muted-foreground flex items-center gap-2 text-xs">
            <LockIcon className="size-3.5" /> Runs in your browser. Your file never leaves this
            page.
          </p>
        )}

        {step === 'map' && (
          <>
            <Button variant="ghost" onClick={startOver}>
              <ArrowLeftIcon /> Back
            </Button>
            <Button
              className="ml-auto"
              onClick={() => void importer.validate()}
              disabled={status === 'validating'}
            >
              {status === 'validating' ? (
                <LoaderCircleIcon className="animate-spin" />
              ) : (
                <CheckIcon />
              )}
              Check {table?.rows.length} {table?.rows.length === 1 ? 'row' : 'rows'}
            </Button>
          </>
        )}

        {step === 'review' && table && result && (
          <>
            <Button variant="ghost" onClick={importer.clearResult}>
              <ArrowLeftIcon /> Back
            </Button>
            <div className="ml-auto flex flex-wrap gap-2">
              {invalidRows > 0 && (
                <Button
                  variant="outline"
                  onClick={() => download('rejected.csv', toRejectedCsv(table, result, fields))}
                >
                  <DownloadIcon /> rejected.csv
                </Button>
              )}
              <Button
                variant="outline"
                disabled={validCount === 0}
                onClick={() => download('clean.csv', toCleanCsv(result, fields))}
              >
                <DownloadIcon /> clean.csv
              </Button>
              <Button disabled={validCount === 0} onClick={() => setImported(result)}>
                Import {validCount} {validCount === 1 ? 'row' : 'rows'}
              </Button>
            </div>
          </>
        )}

        {step === 'done' && table && result && (
          <>
            <Button variant="outline" onClick={startOver}>
              <RotateCcwIcon /> Import another file
            </Button>
            {invalidRows > 0 && (
              <Button
                variant="ghost"
                className="ml-auto"
                onClick={() => download('rejected.csv', toRejectedCsv(table, result, fields))}
              >
                <DownloadIcon /> {invalidRows} rejected {invalidRows === 1 ? 'row' : 'rows'}
              </Button>
            )}
          </>
        )}
      </CardFooter>
    </Card>
  )
}

function Stepper({ current }: { current: Step }) {
  const currentIndex = steps.findIndex((s) => s.id === current)
  return (
    <ol className="flex items-center gap-2 text-sm" aria-label="Import progress">
      {steps.map((s, i) => {
        const done = i < currentIndex || current === 'done'
        const active = i === currentIndex && current !== 'done'
        return (
          <li
            key={s.id}
            aria-current={active ? 'step' : undefined}
            className="flex items-center gap-2"
          >
            {i > 0 && (
              <span
                aria-hidden
                className={cn('h-px w-4 sm:w-8', i <= currentIndex ? 'bg-primary' : 'bg-border')}
              />
            )}
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium tabular-nums transition-colors',
                done && 'border-primary bg-primary text-primary-foreground',
                active && 'border-primary text-primary',
                !done && !active && 'text-muted-foreground',
              )}
            >
              {done ? <CheckIcon className="size-3.5" /> : i + 1}
            </span>
            <span
              className={cn(
                'hidden sm:inline',
                active ? 'text-foreground font-medium' : 'text-muted-foreground',
              )}
            >
              {s.label}
            </span>
            {active && <span className="sr-only sm:hidden">{s.label}</span>}
          </li>
        )
      })}
    </ol>
  )
}

function FileSummary({
  name,
  details,
  onChange,
}: {
  name: string | null
  details: string[]
  onChange: () => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md border px-3 py-2">
      <FileTextIcon className="text-muted-foreground size-4 shrink-0" />
      <span className="min-w-0 truncate text-sm font-medium">{name ?? 'Your file'}</span>
      <span className="flex flex-wrap gap-1.5">
        {details.map((d) => (
          <Badge key={d} variant="secondary" className="font-normal">
            {d}
          </Badge>
        ))}
      </span>
      <Button variant="link" size="sm" className="ml-auto h-auto px-0" onClick={onChange}>
        Choose another file
      </Button>
    </div>
  )
}
