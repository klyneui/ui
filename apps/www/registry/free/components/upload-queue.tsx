'use client'

import { RotateCcwIcon, Trash2Icon, XIcon } from 'lucide-react'
import * as React from 'react'

import { cn } from 'cn'
import { FileDropzone } from '@/components/file-dropzone'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import type { UploadItem, UploadQueue as Queue } from '@/hooks/use-upload-queue'

export interface UploadQueueProps {
  /** The value returned by `useUploadQueue`. */
  queue: Queue
  /** Allowed extensions, lower case with the dot, or `'*'` for any file. Default: `'*'` */
  accept?: string[] | '*'
  /** Largest accepted file in bytes. Default: no limit. */
  maxSize?: number
  className?: string
}

/**
 * A multi-file dropzone with the queue below it: each file shows its size, status, progress and
 * the actions that make sense for it (cancel while active, retry when failed, remove when finished).
 * Refused files are listed above the queue and never enter it.
 */
export function UploadQueue({ queue, accept = '*', maxSize, className }: UploadQueueProps) {
  const [rejected, setRejected] = React.useState<string[]>([])
  // A pick or drop calls onReject/onFiles synchronously; group them so each new batch replaces
  // the previous messages.
  const inBatch = React.useRef(false)
  const beginBatch = () => {
    if (inBatch.current) return
    inBatch.current = true
    setRejected([])
    queueMicrotask(() => {
      inBatch.current = false
    })
  }

  const hasFinished = queue.items.some(
    (item) => item.status === 'done' || item.status === 'failed' || item.status === 'cancelled',
  )

  return (
    <div className={cn('space-y-4', className)}>
      <FileDropzone
        multiple
        accept={accept}
        maxSize={maxSize}
        className="min-h-36 py-8"
        onFiles={(files) => {
          beginBatch()
          queue.add(files)
        }}
        onReject={(message) => {
          beginBatch()
          setRejected((messages) => [...messages, message])
        }}
      />

      {rejected.length > 0 && (
        <div
          role="alert"
          className="border-destructive/40 bg-destructive/5 text-destructive rounded-md border px-3 py-2 text-sm"
        >
          <ul className="space-y-0.5">
            {rejected.map((message, index) => (
              <li key={index}>{message}</li>
            ))}
          </ul>
        </div>
      )}

      {queue.items.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium">
              {queue.items.length === 1 ? '1 file' : `${queue.items.length} files`}
            </p>
            {hasFinished && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs"
                onClick={queue.clear}
              >
                Clear finished
              </Button>
            )}
          </div>
          <ul aria-label="Uploads" className="divide-y rounded-md border">
            {queue.items.map((item) => (
              <UploadRow key={item.id} item={item} queue={queue} />
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function UploadRow({ item, queue }: { item: UploadItem; queue: Queue }) {
  const name = item.file.name
  const percent = Math.round(item.progress * 100)
  const active = item.status === 'queued' || item.status === 'uploading'

  return (
    <li className="flex items-center gap-3 px-3 py-2.5">
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="truncate font-medium" title={name}>
            {name}
          </span>
          <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
            {formatBytes(item.file.size)}
          </span>
        </div>
        <Progress
          value={percent}
          // shadcn's Progress keeps `value` for the indicator only; give the bar its value here.
          aria-valuenow={percent}
          aria-valuetext={`${percent}%`}
          aria-label={name}
          className={cn(
            'h-1.5',
            item.status === 'failed' && '[&>[data-slot=progress-indicator]]:bg-destructive',
          )}
        />
        <p
          className={cn(
            'text-xs',
            item.status === 'failed' ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          {statusText(item, percent)}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {item.status === 'failed' && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Retry ${name}`}
            onClick={() => queue.retry(item.id)}
          >
            <RotateCcwIcon aria-hidden />
          </Button>
        )}
        {active ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Cancel ${name}`}
            onClick={() => queue.cancel(item.id)}
          >
            <XIcon aria-hidden />
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Remove ${name}`}
            onClick={() => queue.remove(item.id)}
          >
            <Trash2Icon aria-hidden />
          </Button>
        )}
      </div>
    </li>
  )
}

function statusText(item: UploadItem, percent: number) {
  switch (item.status) {
    case 'queued':
      return 'Queued'
    case 'uploading':
      return `Uploading ${percent}%`
    case 'done':
      return 'Done'
    case 'failed':
      return `Failed: ${item.error ?? 'Upload failed'}`
    case 'cancelled':
      return 'Cancelled'
  }
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${Math.round((bytes / (1024 * 1024)) * 10) / 10} MB`
}
