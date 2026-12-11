'use client'

import * as React from 'react'
import { cn } from 'cn'

import { findHighlights, HighlightText } from '@/components/highlight-text'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Kbd, KbdGroup } from '@/components/ui/kbd'

export type Platform = 'mac' | 'other'

/**
 * Keys: `+` joins a combination (`mod+k`), a space separates a sequence (`g i`), and an array
 * lists alternatives. `mod` is ⌘ on Mac and Ctrl elsewhere.
 */
export type ShortcutKeys = string | string[]

export interface ShortcutItem {
  keys: ShortcutKeys
  description: React.ReactNode
  group?: string
}

export interface ShortcutLabels {
  title: string
  search: string
  noResults: string
  /** Between the steps of a sequence. */
  then: string
  /** Between alternatives. */
  or: string
}

export const defaultShortcutLabels: ShortcutLabels = {
  title: 'Keyboard shortcuts',
  search: 'Search shortcuts',
  noResults: 'No shortcuts found.',
  then: 'then',
  or: 'or',
}

// [shown on Mac, shown elsewhere, spoken on Mac, spoken elsewhere]
const KEYS: Record<string, [string, string, string, string]> = {
  mod: ['⌘', 'Ctrl', 'Command', 'Control'],
  cmd: ['⌘', 'Win', 'Command', 'Windows'],
  meta: ['⌘', 'Win', 'Command', 'Windows'],
  ctrl: ['⌃', 'Ctrl', 'Control', 'Control'],
  alt: ['⌥', 'Alt', 'Option', 'Alt'],
  option: ['⌥', 'Alt', 'Option', 'Alt'],
  shift: ['⇧', 'Shift', 'Shift', 'Shift'],
  enter: ['↵', 'Enter', 'Enter', 'Enter'],
  escape: ['Esc', 'Esc', 'Escape', 'Escape'],
  esc: ['Esc', 'Esc', 'Escape', 'Escape'],
  backspace: ['⌫', 'Backspace', 'Backspace', 'Backspace'],
  delete: ['⌦', 'Del', 'Delete', 'Delete'],
  tab: ['⇥', 'Tab', 'Tab', 'Tab'],
  space: ['Space', 'Space', 'Space', 'Space'],
  arrowup: ['↑', '↑', 'Up', 'Up'],
  arrowdown: ['↓', '↓', 'Down', 'Down'],
  arrowleft: ['←', '←', 'Left', 'Left'],
  arrowright: ['→', '→', 'Right', 'Right'],
  pageup: ['PgUp', 'PgUp', 'Page Up', 'Page Up'],
  pagedown: ['PgDn', 'PgDn', 'Page Down', 'Page Down'],
  home: ['Home', 'Home', 'Home', 'Home'],
  end: ['End', 'End', 'End', 'End'],
}

const parseSteps = (keys: string) =>
  keys
    .trim()
    .split(/\s+/)
    .map((step) => step.split(/\+(?!$)/).map((key) => key.toLowerCase()))

function keyText(key: string, platform: Platform, spoken: boolean) {
  const known = KEYS[key]
  if (known) return known[(spoken ? 2 : 0) + (platform === 'mac' ? 0 : 1)]
  return key.length === 1 ? key.toUpperCase() : key[0].toUpperCase() + key.slice(1)
}

/** The keys to show for one shortcut, step by step: `formatShortcut('mod+k', 'mac')` → [['⌘', 'K']]. */
export function formatShortcut(keys: string, platform: Platform): string[][] {
  return parseSteps(keys).map((step) => step.map((key) => keyText(key, platform, false)))
}

function spokenShortcut(keys: ShortcutKeys, platform: Platform, labels: ShortcutLabels) {
  return (Array.isArray(keys) ? keys : [keys])
    .map((alt) =>
      parseSteps(alt)
        .map((step) => step.map((key) => keyText(key, platform, true)).join(' '))
        .join(` ${labels.then} `),
    )
    .join(`, ${labels.or} `)
}

const noSubscribe = () => () => {}
function usePlatform(platform?: Platform): Platform {
  const detected = React.useSyncExternalStore(
    noSubscribe,
    () =>
      /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent) ? 'mac' : 'other',
    () => 'other' as const,
  )
  return platform ?? detected
}

export interface ShortcutProps extends Omit<React.ComponentProps<'span'>, 'children'> {
  keys: ShortcutKeys
  /** Default: detected after hydration ("other" on the server). */
  platform?: Platform
  labels?: Partial<ShortcutLabels>
}

/** Shows a keyboard shortcut as keys, for menus, tooltips and help text. */
export function Shortcut({
  keys,
  platform: platformProp,
  labels: labelsProp,
  className,
  ...props
}: ShortcutProps) {
  const labels = { ...defaultShortcutLabels, ...labelsProp }
  const platform = usePlatform(platformProp)
  const alternatives = Array.isArray(keys) ? keys : [keys]
  return (
    <span
      data-slot="shortcut"
      className={cn(
        'text-muted-foreground inline-flex flex-wrap items-center gap-1 text-xs',
        className,
      )}
      {...props}
    >
      <span className="sr-only">{spokenShortcut(keys, platform, labels)}</span>
      <span aria-hidden className="contents">
        {alternatives.map((alt, a) => (
          <React.Fragment key={a}>
            {a > 0 && <span>{labels.or}</span>}
            {formatShortcut(alt, platform).map((step, s) => (
              <React.Fragment key={s}>
                {s > 0 && <span>{labels.then}</span>}
                <KbdGroup>
                  {step.map((key, k) => (
                    <Kbd key={k}>{key}</Kbd>
                  ))}
                </KbdGroup>
              </React.Fragment>
            ))}
          </React.Fragment>
        ))}
      </span>
    </span>
  )
}

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  )
}

function matchesHotkey(event: KeyboardEvent, hotkey: string, platform: Platform) {
  const [step] = parseSteps(hotkey)
  const key = step[step.length - 1]
  const mods = new Set(
    step
      .slice(0, -1)
      .map((m) =>
        m === 'mod'
          ? platform === 'mac'
            ? 'meta'
            : 'ctrl'
          : m === 'cmd'
            ? 'meta'
            : m === 'option'
              ? 'alt'
              : m,
      ),
  )
  if (event.key.toLowerCase() !== key) return false
  if (event.ctrlKey !== mods.has('ctrl')) return false
  if (event.metaKey !== mods.has('meta')) return false
  if (event.altKey !== mods.has('alt')) return false
  // Shift is part of keys like "?", so only check it when asked for.
  return !mods.has('shift') || event.shiftKey
}

export interface ShortcutDialogProps {
  shortcuts: ShortcutItem[]
  /** The key that opens the dialog anywhere on the page. Default "?"; `false` for none. */
  hotkey?: string | false
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** An element that opens the dialog, e.g. a "Keyboard shortcuts" menu item. */
  trigger?: React.ReactNode
  title?: React.ReactNode
  description?: React.ReactNode
  /** Show a search box. Default true. */
  search?: boolean
  /** Groups side by side on wider screens. Default 2. */
  columns?: 1 | 2
  platform?: Platform
  labels?: Partial<ShortcutLabels>
  className?: string
}

/** Lists keyboard shortcuts in a dialog, opened with "?". */
export function ShortcutDialog({
  shortcuts,
  hotkey = '?',
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  trigger,
  title,
  description,
  search = true,
  columns = 2,
  platform: platformProp,
  labels: labelsProp,
  className,
}: ShortcutDialogProps) {
  const labels = { ...defaultShortcutLabels, ...labelsProp }
  const platform = usePlatform(platformProp)
  const [openState, setOpenState] = React.useState(defaultOpen)
  const open = openProp ?? openState
  const [query, setQuery] = React.useState('')
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setOpenState(next)
    if (!next) setQuery('')
    onOpenChange?.(next)
  }

  const onKey = React.useEffectEvent((event: KeyboardEvent) => {
    if (!hotkey || open || event.defaultPrevented || isTyping(event.target)) return
    if (!matchesHotkey(event, hotkey, platform)) return
    event.preventDefault()
    setOpen(true)
  })
  React.useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  const q = query.trim()
  const groups: { name: string; items: ShortcutItem[] }[] = []
  for (const item of shortcuts) {
    const name = item.group ?? ''
    const keysText = (Array.isArray(item.keys) ? item.keys : [item.keys])
      .map(
        (k) =>
          `${k} ${formatShortcut(k, platform).flat().join(' ')} ${spokenShortcut(k, platform, labels)}`,
      )
      .join(' ')
    const text = typeof item.description === 'string' ? item.description : ''
    const matches =
      !q ||
      [text, name, keysText].some(
        (field) => findHighlights(field, q, { splitWords: true }).length > 0,
      )
    if (!matches) continue
    let group = groups.find((g) => g.name === name)
    if (!group) {
      group = { name, items: [] }
      groups.push(group)
    }
    group.items.push(item)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        // Without a description, tell Radix there is none on purpose.
        {...(description ? {} : { 'aria-describedby': undefined })}
        className={cn(columns === 2 ? 'sm:max-w-2xl' : 'sm:max-w-md', className)}
      >
        <DialogHeader>
          <DialogTitle>{title ?? labels.title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {search && (
          <Input
            type="search"
            aria-label={labels.search}
            placeholder={labels.search}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        )}
        <div
          className={cn(
            'grid max-h-[60vh] gap-x-8 gap-y-5 overflow-y-auto',
            columns === 2 && groups.length > 1 && 'sm:grid-cols-2',
          )}
        >
          {groups.length === 0 && (
            <p className="text-muted-foreground py-6 text-center text-sm sm:col-span-2">
              {labels.noResults}
            </p>
          )}
          {groups.map((group) => (
            <section key={group.name} className="grid content-start gap-2">
              {group.name && (
                <h3 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                  {group.name}
                </h3>
              )}
              <ul className="grid gap-1.5">
                {group.items.map((item, i) => (
                  <li key={i} className="flex items-center justify-between gap-4 text-sm">
                    <span>
                      {typeof item.description === 'string' ? (
                        <HighlightText text={item.description} query={q} />
                      ) : (
                        item.description
                      )}
                    </span>
                    <Shortcut
                      keys={item.keys}
                      platform={platform}
                      labels={labels}
                      className="shrink-0"
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
