'use client'

import * as React from 'react'

export type UploadStatus = 'queued' | 'uploading' | 'done' | 'failed' | 'cancelled'

export interface UploadItem {
  id: string
  file: File
  status: UploadStatus
  /** 0 to 1. */
  progress: number
  /** Set when `status` is `failed`. */
  error?: string
}

export interface UploadContext {
  /** Aborted when the item is cancelled or removed. Pass it to `fetch` or your SDK. */
  signal: AbortSignal
  /** Report progress as a fraction from 0 to 1. */
  onProgress: (fraction: number) => void
}

export interface UseUploadQueueOptions {
  /** Uploads one file. Resolve when it's stored, reject (or throw) when it fails. */
  upload: (file: File, ctx: UploadContext) => Promise<void>
  /** How many files upload at the same time. Default: 3. */
  concurrency?: number
  /** Start files as soon as they're added. When false, they wait for `start()`. Default: true. */
  autoStart?: boolean
}

export interface UploadQueue {
  items: UploadItem[]
  add: (files: File[]) => void
  start: () => void
  retry: (id: string) => void
  cancel: (id: string) => void
  remove: (id: string) => void
  clear: () => void
}

interface State {
  items: UploadItem[]
  /** Queued ids waiting for `start()` (only used with `autoStart: false`). */
  held: ReadonlySet<string>
}

type Action =
  | { type: 'add'; items: UploadItem[]; hold: boolean }
  | { type: 'start' }
  | { type: 'begin'; id: string }
  | { type: 'progress'; id: string; progress: number }
  | { type: 'done'; id: string }
  | { type: 'failed'; id: string; error: string }
  | { type: 'retry'; id: string }
  | { type: 'requeue'; ids: string[] }
  | { type: 'cancel'; id: string }
  | { type: 'remove'; id: string }
  | { type: 'clear' }

const FINISHED: ReadonlySet<UploadStatus> = new Set(['done', 'failed', 'cancelled'])

function update(state: State, id: string, fn: (item: UploadItem) => UploadItem | null): State {
  let changed = false
  const items = state.items.map((item) => {
    if (item.id !== id) return item
    const next = fn(item)
    if (!next || next === item) return item
    changed = true
    return next
  })
  return changed ? { ...state, items } : state
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'add': {
      const held = action.hold
        ? new Set([...state.held, ...action.items.map((item) => item.id)])
        : state.held
      return { items: [...state.items, ...action.items], held }
    }
    case 'start':
      return state.held.size === 0 ? state : { ...state, held: new Set() }
    case 'begin':
      return update(state, action.id, (item) =>
        item.status === 'queued'
          ? { ...item, status: 'uploading', progress: 0, error: undefined }
          : null,
      )
    case 'progress':
      return update(state, action.id, (item) =>
        item.status === 'uploading' && item.progress !== action.progress
          ? { ...item, progress: action.progress }
          : null,
      )
    case 'done':
      return update(state, action.id, (item) =>
        item.status === 'uploading' ? { ...item, status: 'done', progress: 1 } : null,
      )
    case 'failed':
      return update(state, action.id, (item) =>
        item.status === 'uploading' ? { ...item, status: 'failed', error: action.error } : null,
      )
    case 'retry': {
      const next = update(state, action.id, (item) =>
        item.status === 'failed' || item.status === 'cancelled'
          ? { ...item, status: 'queued', progress: 0, error: undefined }
          : null,
      )
      if (next === state || !state.held.has(action.id)) return next
      const held = new Set(state.held)
      held.delete(action.id)
      return { ...next, held }
    }
    case 'requeue': {
      const ids = new Set(action.ids)
      let changed = false
      const items = state.items.map((item) => {
        if (!ids.has(item.id) || item.status !== 'uploading') return item
        changed = true
        return { ...item, status: 'queued' as const, progress: 0 }
      })
      return changed ? { ...state, items } : state
    }
    case 'cancel':
      return update(state, action.id, (item) =>
        item.status === 'queued' || item.status === 'uploading'
          ? { ...item, status: 'cancelled' }
          : null,
      )
    case 'remove': {
      if (!state.items.some((item) => item.id === action.id)) return state
      const held = new Set(state.held)
      held.delete(action.id)
      return { items: state.items.filter((item) => item.id !== action.id), held }
    }
    case 'clear': {
      const items = state.items.filter((item) => !FINISHED.has(item.status))
      return items.length === state.items.length ? state : { ...state, items }
    }
  }
}

function clamp(fraction: number) {
  if (!Number.isFinite(fraction)) return 0
  return Math.min(1, Math.max(0, fraction))
}

function errorMessage(error: unknown) {
  return error instanceof Error && error.message ? error.message : 'Upload failed'
}

const INITIAL: State = { items: [], held: new Set() }

/**
 * Headless upload queue: runs `upload` for each file with limited concurrency, tracks progress,
 * and lets users retry, cancel and remove files. Bring your own `upload` (fetch, S3 presigned
 * URLs, Supabase Storage…).
 */
export function useUploadQueue({
  upload,
  concurrency = 3,
  autoStart = true,
}: UseUploadQueueOptions): UploadQueue {
  const [state, dispatch] = React.useReducer(reducer, INITIAL)
  const prefix = React.useId()
  const nextId = React.useRef(0)
  const nextAttempt = React.useRef(0)
  // One entry per running upload. An entry is replaced on retry and deleted on cancel/remove, so
  // late events from an old attempt find a different (or no) entry and are dropped.
  const active = React.useRef(new Map<string, { attempt: number; controller: AbortController }>())

  const options = React.useRef({ upload, autoStart })
  React.useLayoutEffect(() => {
    options.current = { upload, autoStart }
  })

  const stop = React.useCallback((id: string) => {
    const entry = active.current.get(id)
    if (!entry) return
    active.current.delete(id)
    entry.controller.abort()
  }, [])

  // Start queued items whenever there is room. Idempotent: `active` is updated synchronously, so a
  // second run (StrictMode, or a re-render before `begin` lands) doesn't start anything twice.
  React.useEffect(() => {
    const limit = Number.isFinite(concurrency) ? Math.max(1, Math.floor(concurrency)) : 3
    for (const item of state.items) {
      if (active.current.size >= limit) break
      if (item.status !== 'queued' || state.held.has(item.id) || active.current.has(item.id)) {
        continue
      }

      const id = item.id
      const attempt = ++nextAttempt.current
      const controller = new AbortController()
      active.current.set(id, { attempt, controller })
      const live = () => active.current.get(id)?.attempt === attempt
      dispatch({ type: 'begin', id })

      let promise: Promise<void>
      try {
        promise = Promise.resolve(
          options.current.upload(item.file, {
            signal: controller.signal,
            onProgress: (fraction) => {
              if (live()) dispatch({ type: 'progress', id, progress: clamp(fraction) })
            },
          }),
        )
      } catch (error) {
        promise = Promise.reject(error)
      }
      promise.then(
        () => {
          if (!live()) return
          active.current.delete(id)
          dispatch({ type: 'done', id })
        },
        (error: unknown) => {
          if (!live()) return
          active.current.delete(id)
          dispatch({ type: 'failed', id, error: errorMessage(error) })
        },
      )
    }
  }, [state, concurrency])

  // Abort everything on unmount. Cleanup can also run without an unmount (Fast Refresh,
  // <Activity>), so put running items back in the queue: the next pump restarts them.
  React.useEffect(() => {
    const running = active.current
    return () => {
      const ids = [...running.keys()]
      for (const { controller } of running.values()) controller.abort()
      running.clear()
      if (ids.length > 0) dispatch({ type: 'requeue', ids })
    }
  }, [])

  const add = React.useCallback(
    (files: File[]) => {
      if (files.length === 0) return
      const items = files.map<UploadItem>((file) => ({
        id: `${prefix}${nextId.current++}`,
        file,
        status: 'queued',
        progress: 0,
      }))
      dispatch({ type: 'add', items, hold: !options.current.autoStart })
    },
    [prefix],
  )
  const start = React.useCallback(() => dispatch({ type: 'start' }), [])
  const retry = React.useCallback((id: string) => dispatch({ type: 'retry', id }), [])
  const cancel = React.useCallback(
    (id: string) => {
      stop(id)
      dispatch({ type: 'cancel', id })
    },
    [stop],
  )
  const remove = React.useCallback(
    (id: string) => {
      stop(id)
      dispatch({ type: 'remove', id })
    },
    [stop],
  )
  const clear = React.useCallback(() => dispatch({ type: 'clear' }), [])

  return React.useMemo(
    () => ({ items: state.items, add, start, retry, cancel, remove, clear }),
    [state.items, add, start, retry, cancel, remove, clear],
  )
}
