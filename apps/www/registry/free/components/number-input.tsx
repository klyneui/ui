'use client'

import * as React from 'react'
import { cn } from 'cn'
import { ChevronDownIcon, ChevronUpIcon, MinusIcon, PlusIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export interface NumberInputLabels {
  increment: string
  decrement: string
}

export const defaultNumberInputLabels: NumberInputLabels = {
  increment: 'Increase',
  decrement: 'Decrease',
}

export interface NumberInputProps extends Omit<
  React.ComponentProps<'input'>,
  'value' | 'defaultValue' | 'onChange' | 'size' | 'type' | 'min' | 'max' | 'step'
> {
  value?: number | null
  defaultValue?: number | null
  onValueChange?: (value: number | null) => void
  min?: number
  max?: number
  /** Arrow keys and the stepper buttons. Default 1. */
  step?: number
  /** Shift+arrows and PageUp/PageDown. Default 10 × step. */
  largeStep?: number
  /** How the value shows when the field isn't focused: currency, percent, unit, fraction digits. */
  format?: Intl.NumberFormatOptions
  locale?: string
  /** 'split': − field +. 'stacked': up and down on the right. 'none': no buttons. Default 'split'. */
  stepper?: 'split' | 'stacked' | 'none'
  size?: 'sm' | 'default' | 'lg'
  /** Pull typed values into min and max when the field loses focus. Default true. */
  clampOnBlur?: boolean
  /** Clearing the field sets the value to null. When false, it goes back to the last value. Default true. */
  allowEmpty?: boolean
  /** Shown inside the field, before and after the number. */
  start?: React.ReactNode
  end?: React.ReactNode
  labels?: Partial<NumberInputLabels>
  /** Classes for the input itself; `className` goes on the wrapper. */
  inputClassName?: string
}

const separatorCache = new Map<string, { group: string; decimal: string }>()
function separators(locale: string | undefined) {
  const key = locale ?? ''
  let found = separatorCache.get(key)
  if (!found) {
    const parts = new Intl.NumberFormat(locale).formatToParts(12345.6)
    found = {
      group: parts.find((p) => p.type === 'group')?.value ?? ',',
      decimal: parts.find((p) => p.type === 'decimal')?.value ?? '.',
    }
    separatorCache.set(key, found)
  }
  return found
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Reads a number typed in the locale: "1,234.5" (en), "1.234,5" (de), "$1,200", "15%".
 * Returns null for empty text and NaN for text that isn't a number. With `style: 'percent'`,
 * "15" and "15%" both mean 0.15.
 */
export function parseNumber(
  text: string,
  locale?: string,
  format?: Intl.NumberFormatOptions,
): number | null {
  const trimmed = text.trim()
  if (trimmed === '') return null
  const { group, decimal } = separators(locale)
  let s = trimmed.replace(/[−‒–]/g, '-')
  // Group separators, including the no-break spaces some locales use.
  s = s.replace(new RegExp(escape(group), 'g'), '').replace(/[\s\u00a0\u202f']/g, '')
  if (decimal !== '.') s = s.replace(new RegExp(escape(decimal), 'g'), '.')
  // Currency symbols, percent signs and unit text around the number.
  s = s.replace(/[^\d.\-eE+]/g, '')
  if (!/^-?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(s)) return Number.NaN
  const n = Number(s)
  return format?.style === 'percent' ? n / 100 : n
}

const formatCache = new Map<string, Intl.NumberFormat>()
/** Formats a number in the locale with `Intl.NumberFormat` options. */
export function formatNumber(
  value: number,
  locale?: string,
  format?: Intl.NumberFormatOptions,
): string {
  const key = `${locale ?? ''}|${JSON.stringify(format ?? {})}`
  let formatter = formatCache.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, format)
    formatCache.set(key, formatter)
  }
  return formatter.format(value)
}

const decimals = (n: number) => {
  if (!Number.isFinite(n)) return 0
  const [mantissa, exponent] = String(n).toLowerCase().split('e')
  const places = (mantissa.split('.')[1] ?? '').length
  return Math.max(0, places - Number(exponent ?? 0))
}

const roundTo = (n: number, places: number) => Number(n.toFixed(Math.min(places, 20)))

const clamp = (n: number, min?: number, max?: number) =>
  Math.min(max ?? Number.POSITIVE_INFINITY, Math.max(min ?? Number.NEGATIVE_INFINITY, n))

const sizes = {
  sm: { input: 'h-8', button: 'size-8' },
  default: { input: 'h-9', button: 'size-9' },
  lg: { input: 'h-10 text-base', button: 'size-10' },
}

/** A number field with locale formatting, steppers, keyboard stepping and limits. */
export function NumberInput({
  value: valueProp,
  defaultValue = null,
  onValueChange,
  min,
  max,
  step = 1,
  largeStep = step * 10,
  format,
  locale,
  stepper = 'split',
  size = 'default',
  clampOnBlur = true,
  allowEmpty = true,
  start,
  end,
  labels: labelsProp,
  className,
  inputClassName,
  disabled,
  readOnly,
  onFocus,
  onBlur,
  onKeyDown,
  ...props
}: NumberInputProps) {
  const labels = { ...defaultNumberInputLabels, ...labelsProp }
  const controlled = valueProp !== undefined
  const [uncontrolled, setUncontrolled] = React.useState<number | null>(defaultValue)
  const value = controlled ? valueProp : uncontrolled

  const [draft, setDraft] = React.useState<string | null>(null)
  const percent = format?.style === 'percent'

  // The value as the steppers see it during a held press, before React re-renders.
  const current = React.useRef(value)
  React.useEffect(() => {
    current.current = value
  })

  function commit(next: number | null) {
    current.current = next
    if (!controlled) setUncontrolled(next)
    onValueChange?.(next)
  }

  function stepBy(amount: number) {
    const base = current.current ?? (amount > 0 ? (min ?? 0) - amount : (max ?? 0) - amount)
    const places = Math.max(decimals(step), decimals(base), decimals(amount))
    const next = clamp(roundTo(base + amount, places), min, max)
    if (next !== current.current) commit(next)
  }

  function editableText(n: number | null) {
    if (n === null) return ''
    const shown = percent ? roundTo(n * 100, decimals(n) + 2) : n
    return formatNumber(shown, locale, { useGrouping: false, maximumFractionDigits: 20 })
  }

  function commitDraft() {
    if (draft === null) return
    const parsed = parseNumber(draft, locale, format)
    setDraft(null)
    if (parsed === null) {
      if (allowEmpty && value !== null) commit(null)
      return
    }
    if (Number.isNaN(parsed)) return
    const next = clampOnBlur ? clamp(parsed, min, max) : parsed
    if (next !== value) commit(next)
  }

  // Held stepper buttons: one step at once, then repeats after a pause.
  const repeat = React.useRef<{
    timeout?: ReturnType<typeof setTimeout>
    interval?: ReturnType<typeof setInterval>
  }>({})
  function stopRepeat() {
    clearTimeout(repeat.current.timeout)
    clearInterval(repeat.current.interval)
  }
  React.useEffect(() => stopRepeat, [])
  function startRepeat(amount: number) {
    stopRepeat()
    stepBy(amount)
    repeat.current.timeout = setTimeout(() => {
      repeat.current.interval = setInterval(() => stepBy(amount), 60)
    }, 400)
  }

  const text = draft ?? (value === null ? '' : formatNumber(value, locale, format))
  const outOfRange =
    value !== null && ((min !== undefined && value < min) || (max !== undefined && value > max))
  const canStep = !disabled && !readOnly

  function stepButton(direction: 1 | -1, className: string, icon: React.ReactNode) {
    const atLimit =
      value !== null &&
      (direction > 0 ? max !== undefined && value >= max : min !== undefined && value <= min)
    return (
      <Button
        type="button"
        variant="outline"
        tabIndex={-1}
        aria-label={direction > 0 ? labels.increment : labels.decrement}
        disabled={!canStep || atLimit}
        className={className}
        onPointerDown={(event) => {
          if (event.button !== 0) return
          event.preventDefault()
          startRepeat(direction * step)
        }}
        onPointerUp={stopRepeat}
        onPointerLeave={stopRepeat}
        onPointerCancel={stopRepeat}
        // Keyboard and assistive-technology clicks (no pointer press before them).
        onClick={(event) => {
          if (event.detail === 0) stepBy(direction * step)
        }}
      >
        {icon}
      </Button>
    )
  }

  const field = (
    <div className="relative min-w-0 flex-1">
      {start && (
        <span className="text-muted-foreground pointer-events-none absolute inset-y-0 start-3 flex items-center text-sm">
          {start}
        </span>
      )}
      <Input
        {...props}
        type="text"
        inputMode={(format?.maximumFractionDigits ?? 1) === 0 ? 'numeric' : 'decimal'}
        role="spinbutton"
        autoComplete="off"
        aria-valuenow={value ?? undefined}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuetext={value === null ? undefined : formatNumber(value, locale, format)}
        aria-invalid={props['aria-invalid'] ?? (outOfRange || undefined)}
        disabled={disabled}
        readOnly={readOnly}
        value={text}
        onFocus={(event) => {
          setDraft(editableText(value))
          onFocus?.(event)
        }}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={(event) => {
          commitDraft()
          onBlur?.(event)
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event)
          if (event.defaultPrevented || !canStep) return
          const big = event.shiftKey
          const moves: Record<string, () => void> = {
            ArrowUp: () => stepBy(big ? largeStep : step),
            ArrowDown: () => stepBy(-(big ? largeStep : step)),
            PageUp: () => stepBy(largeStep),
            PageDown: () => stepBy(-largeStep),
            Home: () => min !== undefined && commit(min),
            End: () => max !== undefined && commit(max),
          }
          if (event.key === 'Enter') {
            commitDraft()
            return
          }
          const move = moves[event.key]
          if (
            !move ||
            ((event.key === 'Home' || event.key === 'End') &&
              (event.key === 'Home' ? min : max) === undefined)
          )
            return
          event.preventDefault()
          if (draft !== null) {
            // Step from what's typed, and keep editing.
            const typed = parseNumber(draft, locale, format)
            if (typed !== null && !Number.isNaN(typed)) current.current = typed
          }
          move()
          if (draft !== null) setDraft(editableText(current.current))
        }}
        className={cn(
          sizes[size].input,
          'tabular-nums',
          stepper === 'split' && 'rounded-none text-center',
          stepper === 'stacked' && 'pe-9',
          start ? 'ps-9' : undefined,
          end ? (stepper === 'stacked' ? 'pe-16' : 'pe-9') : undefined,
          inputClassName,
        )}
      />
      {end && (
        <span
          className={cn(
            'text-muted-foreground pointer-events-none absolute inset-y-0 flex items-center text-sm',
            stepper === 'stacked' ? 'end-10' : 'end-3',
          )}
        >
          {end}
        </span>
      )}
      {stepper === 'stacked' && (
        <div className="absolute inset-y-px end-px flex w-7 flex-col overflow-hidden rounded-e-md border-s">
          {stepButton(
            1,
            'h-1/2 w-full rounded-none border-0 border-b p-0 shadow-none',
            <ChevronUpIcon className="size-3" />,
          )}
          {stepButton(
            -1,
            'h-1/2 w-full rounded-none border-0 p-0 shadow-none',
            <ChevronDownIcon className="size-3" />,
          )}
        </div>
      )}
    </div>
  )

  return (
    <div
      data-slot="number-input"
      data-stepper={stepper}
      data-size={size}
      className={cn('flex w-full items-stretch', className)}
    >
      {stepper === 'split' &&
        stepButton(-1, cn(sizes[size].button, 'shrink-0 rounded-e-none border-e-0'), <MinusIcon />)}
      {field}
      {stepper === 'split' &&
        stepButton(1, cn(sizes[size].button, 'shrink-0 rounded-s-none border-s-0'), <PlusIcon />)}
    </div>
  )
}
