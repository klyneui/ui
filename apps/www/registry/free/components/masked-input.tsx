'use client'

import * as React from 'react'
import { cn } from 'cn'

import { Input } from '@/components/ui/input'

/**
 * A mask pattern: `9` a digit, `a` a letter, `*` a letter or digit, `\` makes the next character
 * literal, anything else is literal. A function picks the pattern from the characters typed so far.
 */
export type MaskPattern = string | ((raw: string) => string)

export type MaskTransform = 'upper' | 'lower' | ((char: string) => string)

export interface MaskPreset {
  mask: MaskPattern
  transform?: MaskTransform
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode']
  autoComplete?: string
}

export type Mask = MaskPattern | MaskPreset

type Slot = { literal: string } | { test: RegExp }

const TOKENS: Record<string, RegExp> = {
  '9': /\d/,
  a: /\p{L}/u,
  '*': /[\p{L}\d]/u,
}

const slotCache = new Map<string, Slot[]>()
function parse(pattern: string): Slot[] {
  let slots = slotCache.get(pattern)
  if (slots) return slots
  slots = []
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i]
    if (char === '\\' && i + 1 < pattern.length) slots.push({ literal: pattern[++i] })
    else if (TOKENS[char]) slots.push({ test: TOKENS[char] })
    else slots.push({ literal: char })
  }
  slotCache.set(pattern, slots)
  return slots
}

function transformChar(char: string, transform: MaskTransform | undefined) {
  if (transform === 'upper') return char.toUpperCase()
  if (transform === 'lower') return char.toLowerCase()
  return transform ? transform(char) : char
}

const toPreset = (mask: Mask): MaskPreset => (typeof mask === 'object' ? mask : { mask })

/** The pattern for this input: function masks see the letters and digits typed so far. */
function resolvePattern(mask: Mask, input: string, transform?: MaskTransform) {
  const { mask: pattern } = toPreset(mask)
  if (typeof pattern === 'string') return pattern
  const candidate = Array.from(input.replace(/[^\p{L}\d]/gu, ''), (c) =>
    transformChar(c, transform),
  ).join('')
  return pattern(candidate)
}

export interface MaskResult {
  /** The characters that fill the mask's slots, without literals. */
  raw: string
  /** The text as shown, up to the last filled slot. */
  formatted: string
  /** Whether every slot is filled. */
  complete: boolean
}

/**
 * Fits any text into a mask: characters that don't fit are skipped, literals are added, and typed
 * literals are accepted. Works on raw values, formatted values and pasted text alike.
 */
export function applyMask(
  input: string,
  mask: Mask,
  options: { transform?: MaskTransform } = {},
): MaskResult {
  const transform = options.transform ?? toPreset(mask).transform
  const slots = parse(resolvePattern(mask, input, transform))
  let raw = ''
  let formatted = ''
  let filledUpTo = 0
  let slot = 0
  for (const char of input) {
    while (slot < slots.length) {
      const current = slots[slot]
      if ('literal' in current) {
        formatted += current.literal
        slot++
        if (char === current.literal) break
        continue
      }
      if (current.test.test(char)) {
        const out = transformChar(char, transform)
        raw += out
        formatted += out
        slot++
        filledUpTo = formatted.length
      }
      break
    }
    if (slot >= slots.length) break
  }
  const tokens = slots.filter((s) => !('literal' in s)).length
  return {
    raw,
    formatted: formatted.slice(0, filledUpTo),
    complete: tokens > 0 && raw.length === tokens,
  }
}

/** The whole pattern as text, with `placeholderChar` for each slot. */
export function maskPlaceholder(mask: Mask, raw = '', placeholderChar = '_') {
  return parse(resolvePattern(mask, raw))
    .map((s) => ('literal' in s ? s.literal : placeholderChar))
    .join('')
}

/** Index in `formatted` just after the `count`-th slot character. */
function caretAfter(formatted: string, mask: Mask, raw: string, count: number) {
  if (count <= 0) return 0
  const slots = parse(resolvePattern(mask, raw))
  let seen = 0
  for (let i = 0; i < formatted.length && i < slots.length; i++) {
    if (!('literal' in slots[i])) seen++
    if (seen === count) return i + 1
  }
  return formatted.length
}

const IBAN_LENGTHS: Record<string, number> = {
  AT: 20,
  BE: 16,
  CH: 21,
  CZ: 24,
  DE: 22,
  DK: 18,
  ES: 24,
  FI: 18,
  FR: 27,
  GB: 22,
  GR: 27,
  HU: 28,
  IE: 22,
  IT: 27,
  LU: 20,
  NL: 18,
  NO: 15,
  PL: 28,
  PT: 25,
  RO: 24,
  SE: 24,
  SK: 24,
  TR: 26,
}

/** Common masks, with the input hints browsers and password managers use. */
export const masks = {
  phoneUS: { mask: '(999) 999-9999', inputMode: 'tel', autoComplete: 'tel-national' },
  card: {
    // American Express is 4-6-5; other cards are 4-4-4-4.
    mask: (raw: string) => (/^3[47]/.test(raw) ? '9999 999999 99999' : '9999 9999 9999 9999'),
    inputMode: 'numeric',
    autoComplete: 'cc-number',
  },
  expiry: { mask: '99/99', inputMode: 'numeric', autoComplete: 'cc-exp' },
  cvc: { mask: '999', inputMode: 'numeric', autoComplete: 'cc-csc' },
  iban: {
    mask: (raw: string) => {
      const length = IBAN_LENGTHS[raw.slice(0, 2)] ?? 34
      const tokens = 'aa99' + '*'.repeat(length - 4)
      return tokens.replace(/(.{4})(?=.)/g, '$1 ')
    },
    transform: 'upper',
    inputMode: 'text',
  },
  date: { mask: '99/99/9999', inputMode: 'numeric' },
  time: { mask: '99:99', inputMode: 'numeric' },
  postcodeUK: {
    // The outward code is 2–4 characters, the inward code always 3.
    mask: (raw: string) =>
      raw.length < 5 ? '****' : `${'*'.repeat(Math.min(raw.length, 7) - 3)} ***`,
    transform: 'upper',
    inputMode: 'text',
    autoComplete: 'postal-code',
  },
  zipUS: {
    mask: (raw: string) => (raw.length > 5 ? '99999-9999' : '99999'),
    inputMode: 'numeric',
    autoComplete: 'postal-code',
  },
} satisfies Record<string, MaskPreset>

export interface MaskedInputProps extends Omit<
  React.ComponentProps<'input'>,
  'value' | 'defaultValue' | 'onChange'
> {
  mask: Mask
  /** Raw characters (default) or formatted text, as set by `valueMode`. */
  value?: string
  defaultValue?: string
  onValueChange?: (value: string, details: MaskResult) => void
  /** What `value` and `onValueChange` use. Default 'raw'. */
  valueMode?: 'raw' | 'formatted'
  /** Overrides the preset's transform, e.g. 'upper' for codes. */
  transform?: MaskTransform
  /** The character for empty slots in the placeholder and the ghost pattern. Default '_'. */
  placeholderChar?: string
  /** Show the rest of the pattern behind the text: while focused, always, or never (default). */
  showMask?: 'focus' | 'always' | false
  /** When to set `aria-invalid`. Default: when left incomplete. */
  invalidWhen?: 'incomplete-on-blur' | 'never'
  /** Classes for the wrapper; `className` goes on the input. */
  wrapperClassName?: string
}

/** A text field that formats as you type: phone numbers, cards, IBANs, dates, codes. */
export function MaskedInput(props: MaskedInputProps) {
  const {
    mask,
    value: valueProp,
    defaultValue,
    onValueChange,
    valueMode = 'raw',
    transform: transformProp,
    placeholderChar = '_',
    showMask = false,
    invalidWhen = 'incomplete-on-blur',
    wrapperClassName,
    className,
    placeholder,
    inputMode,
    autoComplete,
    onKeyDown,
    onFocus,
    onBlur,
    ...rest
  } = props
  const preset = toPreset(mask)
  const transform = transformProp ?? preset.transform
  const controlled = 'value' in props
  const [inner, setInner] = React.useState(defaultValue ?? '')
  const [focused, setFocused] = React.useState(false)
  const [touched, setTouched] = React.useState(false)
  const lastKey = React.useRef<string | null>(null)

  const state = applyMask(controlled ? (valueProp ?? '') : inner, mask, { transform })
  const invalid =
    invalidWhen === 'incomplete-on-blur' &&
    touched &&
    !focused &&
    state.raw !== '' &&
    !state.complete

  function update(input: HTMLInputElement) {
    const typed = input.value
    const caret = input.selectionStart ?? typed.length
    let next = applyMask(typed, mask, { transform })
    let count = applyMask(typed.slice(0, caret), mask, { transform }).raw.length
    // Deleting only a literal (")" or "-") would change nothing: delete the character beside it.
    const key = lastKey.current
    lastKey.current = null
    if (
      next.raw === state.raw &&
      typed.length < state.formatted.length &&
      (key === 'Backspace' || key === 'Delete')
    ) {
      const index = key === 'Backspace' ? count - 1 : count
      if (index >= 0 && index < next.raw.length) {
        next = applyMask(next.raw.slice(0, index) + next.raw.slice(index + 1), mask, { transform })
        count = index
      }
    }
    const position = caretAfter(next.formatted, mask, next.raw, count)
    input.value = next.formatted
    input.setSelectionRange(position, position)
    const value = valueMode === 'raw' ? next.raw : next.formatted
    if (!controlled) setInner(value)
    onValueChange?.(value, next)
  }

  const pattern = maskPlaceholder(mask, state.raw, placeholderChar)
  const ghost = showMask === 'always' || (showMask === 'focus' && focused)

  return (
    <div data-slot="masked-input" className={cn('relative', wrapperClassName)}>
      <Input
        {...rest}
        type="text"
        value={state.formatted}
        placeholder={
          placeholder ?? (ghost ? undefined : maskPlaceholder(mask, '', placeholderChar))
        }
        inputMode={inputMode ?? preset.inputMode}
        autoComplete={autoComplete ?? preset.autoComplete ?? 'off'}
        aria-invalid={rest['aria-invalid'] ?? (invalid || undefined)}
        className={className}
        onChange={(event) => update(event.currentTarget)}
        onKeyDown={(event) => {
          lastKey.current = event.key
          onKeyDown?.(event)
        }}
        onFocus={(event) => {
          setFocused(true)
          onFocus?.(event)
        }}
        onBlur={(event) => {
          setFocused(false)
          setTouched(true)
          onBlur?.(event)
        }}
      />
      {ghost && (
        <span
          aria-hidden
          data-slot="masked-input-ghost"
          className="text-muted-foreground pointer-events-none absolute inset-0 flex items-center overflow-hidden border border-transparent px-3 py-1 text-base whitespace-pre md:text-sm"
        >
          <span className="invisible">{state.formatted}</span>
          {pattern.slice(state.formatted.length)}
        </span>
      )}
    </div>
  )
}
