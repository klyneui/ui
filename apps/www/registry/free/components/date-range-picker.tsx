'use client'

import * as React from 'react'
import { cn } from 'cn'
import { CalendarIcon } from 'lucide-react'
import type { DateRange, Matcher } from 'react-day-picker'

import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

/** `from` and `to` are local dates at midnight; `to` is inclusive. */
export type { DateRange }

export type WeekStart = 0 | 1 | 2 | 3 | 4 | 5 | 6

export interface DatePreset {
  label: string
  /**
   * Called with today's date (local midnight) when the panel opens or a preset is clicked.
   * `weekStartsOn` is the picker's, so week-based presets agree with the calendar.
   */
  range: (today: Date, options: { weekStartsOn: WeekStart }) => DateRange
}

// Day maths goes through the Date constructor so daylight-saving changes never shift a day.

/** Local midnight on the same day. */
export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

/** `n` calendar days later (earlier when negative), at local midnight. */
export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
}

/** Days from `from` to `to`, counting both, so the same day is 1. */
export function dayCount(from: Date, to: Date): number {
  // UTC dates have no daylight saving, so the difference is whole days.
  const utc = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
  return Math.round((utc(to) - utc(from)) / 86_400_000) + 1
}

function preset(label: string, range: DatePreset['range']): DatePreset {
  return {
    label,
    range: (now, options) => {
      const r = range(startOfDay(now), options)
      return { from: r.from && startOfDay(r.from), to: r.to && startOfDay(r.to) }
    },
  }
}

const monthStart = (y: number, m: number) => new Date(y, m, 1)
const monthEnd = (y: number, m: number) => new Date(y, m + 1, 0)

export const today = (label = 'Today') => preset(label, (t) => ({ from: t, to: t }))

export const yesterday = (label = 'Yesterday') =>
  preset(label, (t) => {
    const y = addDays(t, -1)
    return { from: y, to: y }
  })

/** `n` days ending today, today included. */
export const lastDays = (n: number, label = `Last ${n} days`) =>
  preset(label, (t) => ({ from: addDays(t, -(n - 1)), to: t }))

export const thisWeek = (label = 'This week') =>
  preset(label, (t, { weekStartsOn }) => ({
    from: addDays(t, -((t.getDay() - weekStartsOn + 7) % 7)),
    to: t,
  }))

export const thisMonth = (label = 'This month') =>
  preset(label, (t) => ({ from: monthStart(t.getFullYear(), t.getMonth()), to: t }))

export const lastMonth = (label = 'Last month') =>
  preset(label, (t) => ({
    from: monthStart(t.getFullYear(), t.getMonth() - 1),
    to: monthEnd(t.getFullYear(), t.getMonth() - 1),
  }))

const quarterStartMonth = (d: Date) => d.getMonth() - (d.getMonth() % 3)

export const thisQuarter = (label = 'This quarter') =>
  preset(label, (t) => ({ from: monthStart(t.getFullYear(), quarterStartMonth(t)), to: t }))

export const lastQuarter = (label = 'Last quarter') =>
  preset(label, (t) => {
    const start = quarterStartMonth(t) - 3
    return { from: monthStart(t.getFullYear(), start), to: monthEnd(t.getFullYear(), start + 2) }
  })

export const yearToDate = (label = 'Year to date') =>
  preset(label, (t) => ({ from: new Date(t.getFullYear(), 0, 1), to: t }))

export const lastYear = (label = 'Last year') =>
  preset(label, (t) => ({
    from: new Date(t.getFullYear() - 1, 0, 1),
    to: new Date(t.getFullYear() - 1, 11, 31),
  }))

export const defaultPresets: DatePreset[] = [
  today(),
  yesterday(),
  lastDays(7),
  lastDays(30),
  thisMonth(),
  lastMonth(),
  thisQuarter(),
  yearToDate(),
]

/**
 * The range after clicking `clicked`: the first click starts a range, the second ends it (in
 * order, so an earlier day becomes the start), and a click on a finished range starts again.
 */
export function nextSelection(draft: DateRange | undefined, clicked: Date): DateRange {
  const day = startOfDay(clicked)
  if (!draft?.from || draft.to) return { from: day, to: undefined }
  return day < draft.from ? { from: day, to: draft.from } : { from: draft.from, to: day }
}

const sameDay = (a: Date | undefined, b: Date | undefined) =>
  a === b || (!!a && !!b && a.toDateString() === b.toDateString())

/** Whether two ranges cover the same days, ignoring times. */
export function sameRange(a: DateRange | undefined, b: DateRange | undefined): boolean {
  if (!a?.from || !b?.from) return !a?.from && !b?.from
  return sameDay(a.from, b.from) && sameDay(a.to, b.to)
}

/** Whether a range fits within `min`, `max` and `maxDays`. */
export function presetAllowed(
  range: DateRange,
  limits: { min?: Date; max?: Date; maxDays?: number },
): boolean {
  const { from, to = range.from } = range
  if (!from || !to) return false
  if (limits.min && from < startOfDay(limits.min)) return false
  if (limits.max && to > startOfDay(limits.max)) return false
  if (limits.maxDays !== undefined && dayCount(from, to) > limits.maxDays) return false
  return true
}

// Intl constructors are slow next to formatting, so formatters are cached by locale and options.
const dateFormats = new Map<string, Intl.DateTimeFormat>()

function dateFormat(locale: string | undefined, options: Intl.DateTimeFormatOptions) {
  const key = `${locale ?? ''}|${JSON.stringify(options)}`
  let format = dateFormats.get(key)
  if (!format) {
    format = new Intl.DateTimeFormat(locale, options)
    dateFormats.set(key, format)
  }
  return format
}

const RANGE_FORMAT: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
}

/** "Dec 1 – 31, 2026", or one date when only the start is set. */
function formatRangeText(range: DateRange, locale: string | undefined, timeZone?: string) {
  const format = dateFormat(locale, { ...RANGE_FORMAT, timeZone })
  const { from, to } = range
  if (!from) return ''
  return to ? format.formatRange(from, to) : format.format(from)
}

const noSubscribe = () => () => {}

const WIDE = '(min-width: 640px)'

function subscribeWide(onChange: () => void) {
  const query = window.matchMedia(WIDE)
  query.addEventListener?.('change', onChange)
  return () => query.removeEventListener?.('change', onChange)
}

export interface DateRangePickerProps {
  /** The selected range (controlled). Always a full range or `undefined`. */
  value?: DateRange
  /** The initial range when uncontrolled. */
  defaultValue?: DateRange
  /** Called with a full range, or `undefined` when cleared; never with half a range. */
  onValueChange?: (range: DateRange | undefined) => void

  /** Ready-made ranges. Default: `defaultPresets`; `false` hides them. */
  presets?: DatePreset[] | false
  /** Presets as a list beside the calendar, or a dropdown above it. Default `'sidebar'`. */
  presetsLayout?: 'sidebar' | 'select'
  /** Months shown side by side. Default 2 (1 on screens narrower than 640px). */
  months?: 1 | 2
  /** Pick into a draft and commit with Apply / Cancel, instead of closing on pick. */
  confirm?: boolean
  /** Show a Clear button in the panel. */
  clearable?: boolean

  /** Earliest pickable day. */
  min?: Date
  /** Latest pickable day. */
  max?: Date
  /** Days that can't be a start or an end (a range may span them), e.g. `{ dayOfWeek: [0, 6] }`. */
  disabledDays?: Matcher | Matcher[]
  /** Longest range in days, counting both ends. */
  maxDays?: number

  /** Locale for the button text and the calendar. Default: the browser's. */
  locale?: string
  /** First day of the week, 0 = Sunday. Default 0. */
  weekStartsOn?: WeekStart
  /** Button text when empty. Default `'Pick a date range'`. */
  placeholder?: string
  /** Custom button text for a selected range. */
  formatValue?: (range: DateRange, locale: string | undefined) => React.ReactNode

  /** Popover alignment against the button. Default `'start'`. */
  align?: 'start' | 'center' | 'end'
  disabled?: boolean
  id?: string
  'aria-label'?: string
  /** Classes for the button. */
  className?: string
  /** Classes for the popover panel. */
  contentClassName?: string
}

export function DateRangePicker(props: DateRangePickerProps) {
  const {
    defaultValue,
    onValueChange,
    presets = defaultPresets,
    presetsLayout = 'sidebar',
    months = 2,
    confirm = false,
    clearable = false,
    min,
    max,
    disabledDays,
    maxDays,
    locale,
    weekStartsOn = 0,
    placeholder = 'Pick a date range',
    formatValue,
    align = 'start',
    disabled = false,
    id,
    'aria-label': ariaLabel,
    className,
    contentClassName,
  } = props

  const controlled = 'value' in props
  const [uncontrolled, setUncontrolled] = React.useState(defaultValue)
  const value = controlled ? props.value : uncontrolled

  const [open, setOpen] = React.useState(false)
  // The panel's working range; it only becomes the value when complete (or on Apply).
  const [draft, setDraft] = React.useState<DateRange | undefined>(value)
  // "Today" is read when the panel opens, so presets never use the server's date.
  const [today, setToday] = React.useState<Date>()
  // The first month shown; it follows a picked preset so its range is visible.
  const [month, setMonth] = React.useState<Date>()

  const hydrated = React.useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  )
  const wide = React.useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE).matches,
    () => true,
  )

  function commit(range: DateRange | undefined) {
    if (!controlled) setUncontrolled(range)
    onValueChange?.(range)
  }

  function onOpenChange(next: boolean) {
    if (next) {
      const now = startOfDay(new Date())
      setDraft(value)
      setToday(now)
      setMonth(value?.from ?? now)
    }
    // Closing drops the draft: half a range, or an un-applied one, is never kept.
    setOpen(next)
  }

  function choosePreset(range: DateRange) {
    if (range.from) setMonth(range.from)
    choose(range)
  }

  function choose(range: DateRange) {
    setDraft(range)
    if (!confirm && range.from && range.to) {
      commit(range)
      setOpen(false)
    }
  }

  function clear() {
    setDraft(undefined)
    if (!confirm) {
      commit(undefined)
      setOpen(false)
    }
  }

  const presetOptions = { weekStartsOn }
  const limits = { min, max, maxDays }
  const presetRanges =
    presets && today ? presets.map((preset) => preset.range(today, presetOptions)) : []
  const activePreset = presetRanges.findIndex((range) => sameRange(range, draft))

  const matchers: Matcher[] = []
  if (min) matchers.push({ before: startOfDay(min) })
  if (max) matchers.push({ after: startOfDay(max) })
  if (disabledDays) matchers.push(...(Array.isArray(disabledDays) ? disabledDays : [disabledDays]))
  if (maxDays !== undefined && draft?.from && !draft.to) {
    matchers.push({ before: addDays(draft.from, -(maxDays - 1)) })
    matchers.push({ after: addDays(draft.from, maxDays - 1) })
  }

  // Before hydration the visitor's locale and time zone are unknown, so the server text (UTC,
  // en-US unless a locale is given) is replaced, not patched, once the page is live.
  const rangeText = !value?.from
    ? undefined
    : hydrated
      ? formatRangeText(value, locale)
      : formatRangeText(value, locale ?? 'en-US', 'UTC')
  const text = value?.from && hydrated && formatValue ? formatValue(value, locale) : rangeText
  // The accessible name needs plain text, even when formatValue returns elements.
  const plainText = typeof text === 'string' ? text : rangeText

  const presetList =
    presets && presets.length > 0 && today ? (
      presetsLayout === 'select' ? (
        <div className="border-b p-3">
          <Select
            value={activePreset >= 0 ? String(activePreset) : ''}
            onValueChange={(index) => choosePreset(presetRanges[Number(index)])}
          >
            <SelectTrigger className="w-full" aria-label="Presets">
              <SelectValue placeholder="Presets" />
            </SelectTrigger>
            <SelectContent>
              {presets.map((preset, index) => (
                <SelectItem
                  key={preset.label}
                  value={String(index)}
                  disabled={!presetAllowed(presetRanges[index], limits)}
                >
                  {preset.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : (
        <div
          role="group"
          aria-label="Presets"
          className="flex flex-wrap gap-1 border-b p-2 sm:w-40 sm:flex-col sm:flex-nowrap sm:border-e sm:border-b-0"
        >
          {presets.map((preset, index) => (
            <Button
              key={preset.label}
              type="button"
              variant="ghost"
              size="sm"
              aria-pressed={index === activePreset}
              disabled={!presetAllowed(presetRanges[index], limits)}
              onClick={() => choosePreset(presetRanges[index])}
              className="aria-pressed:bg-accent aria-pressed:text-accent-foreground justify-start font-normal"
            >
              {preset.label}
            </Button>
          ))}
        </div>
      )
    ) : null

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          id={id}
          disabled={disabled}
          aria-label={ariaLabel ? `${ariaLabel}: ${plainText ?? placeholder}` : undefined}
          className={cn('justify-start text-left font-normal', className)}
        >
          <CalendarIcon aria-hidden="true" className="text-muted-foreground" />
          {text === undefined ? (
            <span className="text-muted-foreground truncate">{placeholder}</span>
          ) : (
            <span key={hydrated ? 'live' : 'server'} className="truncate" suppressHydrationWarning>
              {text}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align={align} className={cn('w-auto p-0', contentClassName)}>
        <div
          className={cn(
            'flex flex-col',
            presetsLayout === 'sidebar' && presetList && 'sm:flex-row',
          )}
        >
          {presetList}
          <Calendar
            mode="range"
            selected={draft}
            onSelect={(_, day) => choose(nextSelection(draft, day))}
            numberOfMonths={months === 1 || !wide ? 1 : 2}
            month={month}
            onMonthChange={setMonth}
            weekStartsOn={weekStartsOn}
            disabled={matchers}
            formatters={{
              formatCaption: (month) =>
                dateFormat(locale, { month: 'long', year: 'numeric' }).format(month),
              formatWeekdayName: (weekday) =>
                dateFormat(locale, { weekday: 'short' }).format(weekday),
            }}
            labels={{
              labelDayButton: (date) => dateFormat(locale, { dateStyle: 'full' }).format(date),
              labelWeekday: (weekday) => dateFormat(locale, { weekday: 'long' }).format(weekday),
              labelGrid: (month) =>
                dateFormat(locale, { month: 'long', year: 'numeric' }).format(month),
            }}
          />
        </div>
        {(confirm || clearable) && (
          <div className="flex items-center gap-2 border-t p-3">
            {clearable && (
              <Button type="button" variant="ghost" size="sm" onClick={clear}>
                Clear
              </Button>
            )}
            {confirm && (
              <div className="ms-auto flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  // Disabled only for half a range; an empty draft clears the value.
                  disabled={!!draft?.from && !draft.to}
                  onClick={() => {
                    commit(draft?.from ? draft : undefined)
                    setOpen(false)
                  }}
                >
                  Apply
                </Button>
              </div>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
