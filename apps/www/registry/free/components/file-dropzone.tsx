'use client'

import { FileSpreadsheetIcon, UploadIcon } from 'lucide-react'
import * as React from 'react'

import { cn } from 'cn'

export interface FileDropzoneProps {
  /** Called with each file that passes the `accept` and `maxSize` checks. */
  onFile?: (file: File) => void
  /** Called once per pick or drop with every accepted file (only when at least one passed). */
  onFiles?: (files: File[]) => void
  /** Called instead of `onFile` when a file is refused, once per file; the message is ready to show users. */
  onReject?: (message: string, file: File) => void
  /** Allowed extensions, lower case with the dot, or `'*'` for any file. Default: .csv, .tsv, .txt */
  accept?: string[] | '*'
  /** Take several files at once. Default: false (only the first file is used). */
  multiple?: boolean
  /** Largest accepted file in bytes. Default: no limit. */
  maxSize?: number
  disabled?: boolean
  /** Short line under the main text, e.g. "CSV or TSV, up to 20 MB". Built from the props by default. */
  hint?: React.ReactNode
  className?: string
}

const DEFAULT_ACCEPT = ['.csv', '.tsv', '.txt']

/**
 * Drag-and-drop target that is also a file picker. The real <input type="file"> stays in the
 * tab order (visually hidden), so keyboard and screen-reader users get the native picker.
 * While a file is dragged over it, the border turns into a moving "copy" marquee.
 */
export function FileDropzone({
  onFile,
  onFiles,
  onReject,
  accept = DEFAULT_ACCEPT,
  maxSize,
  multiple = false,
  disabled = false,
  hint,
  className,
}: FileDropzoneProps) {
  const inputId = React.useId()
  const hintId = React.useId()
  // dragenter/dragleave fire for every child element; count them so the state doesn't flicker.
  const depth = React.useRef(0)
  const [dragging, setDragging] = React.useState(false)

  const anyType = accept === '*'

  const check = (file: File) => {
    const ext = file.name.includes('.')
      ? file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
      : ''
    if (accept !== '*' && accept.length > 0 && !accept.includes(ext)) {
      onReject?.(`${file.name} isn't a supported file. Use ${formatList(accept)}.`, file)
      return false
    }
    if (maxSize !== undefined && file.size > maxSize) {
      onReject?.(
        `${file.name} is ${formatBytes(file.size)}. The limit is ${formatBytes(maxSize)}.`,
        file,
      )
      return false
    }
    return true
  }

  const handle = (list: FileList | File[] | null | undefined) => {
    if (!list || disabled) return
    const picked = multiple ? Array.from(list) : Array.from(list).slice(0, 1)
    const accepted = picked.filter(check)
    for (const file of accepted) onFile?.(file)
    if (accepted.length > 0) onFiles?.(accepted)
  }

  return (
    <label
      htmlFor={inputId}
      data-dragging={dragging || undefined}
      data-disabled={disabled || undefined}
      onDragEnter={(e) => {
        e.preventDefault()
        if (disabled) return
        depth.current += 1
        setDragging(true)
      }}
      onDragOver={(e) => {
        e.preventDefault()
        e.dataTransfer.dropEffect = disabled ? 'none' : 'copy'
      }}
      onDragLeave={() => {
        depth.current = Math.max(0, depth.current - 1)
        if (depth.current === 0) setDragging(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        depth.current = 0
        setDragging(false)
        handle(e.dataTransfer.files)
      }}
      className={cn(
        'group/dropzone text-muted-foreground relative flex min-h-48 cursor-pointer flex-col items-center justify-center gap-3 rounded-lg px-6 py-10 text-center transition-colors',
        'hover:bg-muted/50 data-dragging:bg-primary/5 data-dragging:text-foreground',
        'has-[input:focus-visible]:ring-ring/50 has-[input:focus-visible]:ring-[3px]',
        'data-disabled:pointer-events-none data-disabled:opacity-50',
        className,
      )}
    >
      <Marquee active={dragging} />

      <span className="bg-muted text-foreground group-data-dragging/dropzone:bg-primary group-data-dragging/dropzone:text-primary-foreground flex size-11 items-center justify-center rounded-md transition-colors">
        {anyType ? (
          <UploadIcon className="size-5" aria-hidden />
        ) : (
          <FileSpreadsheetIcon className="size-5" aria-hidden />
        )}
      </span>
      <span className="space-y-1">
        <span className="text-foreground block text-sm font-medium">
          {dragging
            ? 'Release to upload'
            : multiple
              ? 'Drop files here, or click to choose them'
              : 'Drop a file here, or click to choose one'}
        </span>
        <span id={hintId} className="block text-xs">
          {hint ?? defaultHint(accept, maxSize)}
        </span>
      </span>

      <input
        id={inputId}
        type="file"
        className="sr-only"
        accept={anyType ? undefined : accept.join(',')}
        multiple={multiple}
        disabled={disabled}
        aria-describedby={hintId}
        onChange={(e) => {
          handle(e.target.files)
          // Allow picking the same file again after a reset.
          e.target.value = ''
        }}
      />
    </label>
  )
}

/** Dashed border drawn in SVG so it can animate like a spreadsheet copy marquee. */
function Marquee({ active }: { active: boolean }) {
  const reducedMotion = usePrefersReducedMotion()
  return (
    <svg
      aria-hidden
      className={cn(
        'pointer-events-none absolute inset-0 size-full overflow-visible transition-colors',
        active ? 'text-primary' : 'text-border group-hover/dropzone:text-muted-foreground/60',
      )}
    >
      <rect
        x="1"
        y="1"
        rx="8"
        style={{ width: 'calc(100% - 2px)', height: 'calc(100% - 2px)' }}
        fill="none"
        stroke="currentColor"
        strokeWidth={active ? 2 : 1.5}
        strokeDasharray="8 6"
      >
        {/* SMIL ignores CSS media queries, so the animation is simply not rendered when the
            user asked for reduced motion; the border still turns solid-coloured. */}
        {active && !reducedMotion && (
          <animate
            attributeName="stroke-dashoffset"
            from="0"
            to="-28"
            dur="0.8s"
            repeatCount="indefinite"
          />
        )}
      </rect>
    </svg>
  )
}

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

function usePrefersReducedMotion() {
  return React.useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia(REDUCED_MOTION)
      query.addEventListener('change', notify)
      return () => query.removeEventListener('change', notify)
    },
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => true, // server: assume reduced motion; nothing animates before hydration anyway
  )
}

function defaultHint(accept: string[] | '*', maxSize?: number) {
  const types =
    accept === '*' ? 'Any file type' : formatList(accept.map((ext) => ext.slice(1).toUpperCase()))
  return maxSize === undefined ? types : `${types}, up to ${formatBytes(maxSize)}`
}

function formatList(items: string[]) {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} or ${items.at(-1)}`
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${Math.round((bytes / (1024 * 1024)) * 10) / 10} MB`
}
