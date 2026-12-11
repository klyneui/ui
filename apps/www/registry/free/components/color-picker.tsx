'use client'

import * as React from 'react'
import { cn } from 'cn'
import { CheckIcon, CopyIcon, PipetteIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

// ---------------------------------------------------------------------------
// Colour maths (pure, exported)

export interface Rgb {
  r: number
  g: number
  b: number
}
export interface Rgba extends Rgb {
  a: number
}
export interface Hsv {
  h: number
  s: number
  v: number
}
export interface Hsl {
  h: number
  s: number
  l: number
}
export type ColorFormat = 'hex' | 'rgb' | 'hsl'

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const round = (n: number, digits = 0) => {
  const f = 10 ** digits
  return Math.round(n * f) / f
}

export function rgbToHsv({ r, g, b }: Rgb): Hsv {
  const [rr, gg, bb] = [r / 255, g / 255, b / 255]
  const max = Math.max(rr, gg, bb)
  const d = max - Math.min(rr, gg, bb)
  let h = 0
  if (d) {
    if (max === rr) h = ((gg - bb) / d) % 6
    else if (max === gg) h = (bb - rr) / d + 2
    else h = (rr - gg) / d + 4
    h = (h * 60 + 360) % 360
  }
  return { h, s: max ? d / max : 0, v: max }
}

export function hsvToRgb({ h, s, v }: Hsv): Rgb {
  const f = (n: number) => {
    const k = (n + h / 60) % 6
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255)
  }
  return { r: f(5), g: f(3), b: f(1) }
}

export function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const { h, s: sv, v } = rgbToHsv({ r, g, b })
  const l = v * (1 - sv / 2)
  const s = l === 0 || l === 1 ? 0 : (v - l) / Math.min(l, 1 - l)
  return { h, s, l }
}

export function hslToRgb({ h, s, l }: Hsl): Rgb {
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => {
    const k = (n + h / 30) % 12
    return Math.round((l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255)
  }
  return { r: f(0), g: f(8), b: f(4) }
}

const num = (s: string, scale = 1) =>
  s.endsWith('%') ? (parseFloat(s) / 100) * scale : parseFloat(s)

/** Parses `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb()`/`rgba()` and `hsl()`/`hsla()`. */
export function parseColor(input: string): Rgba | null {
  const s = input.trim().toLowerCase()
  const hex = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(s)
  if (hex) {
    let h = hex[1]
    if (h.length <= 4) h = [...h].map((c) => c + c).join('')
    const n = (i: number) => parseInt(h.slice(i, i + 2), 16)
    return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? round(n(6) / 255, 3) : 1 }
  }
  const fn = /^(rgba?|hsla?)\(([^)]+)\)$/.exec(s)
  if (!fn) return null
  const parts = fn[2].split(/[\s,/]+/).filter(Boolean)
  if (parts.length < 3 || parts.length > 4) return null
  const a = parts[3] === undefined ? 1 : clamp(num(parts[3], 1), 0, 1)
  if (parts.slice(0, 3).some((p) => Number.isNaN(parseFloat(p))) || Number.isNaN(a)) return null
  if (fn[1].startsWith('rgb')) {
    const [r, g, b] = parts.slice(0, 3).map((p) => clamp(Math.round(num(p, 255)), 0, 255))
    return { r, g, b, a }
  }
  const h = ((parseFloat(parts[0]) % 360) + 360) % 360
  const sat = clamp(parseFloat(parts[1]) / 100, 0, 1)
  const l = clamp(parseFloat(parts[2]) / 100, 0, 1)
  return { ...hslToRgb({ h, s: sat, l }), a }
}

const hex2 = (n: number) => Math.round(n).toString(16).padStart(2, '0')

/** Formats a colour; alpha is written only when it is below 1. */
export function formatColor({ r, g, b, a }: Rgba, format: ColorFormat): string {
  const alpha = round(a, 2)
  if (format === 'hex') return `#${hex2(r)}${hex2(g)}${hex2(b)}${a < 1 ? hex2(a * 255) : ''}`
  if (format === 'rgb') return a < 1 ? `rgba(${r}, ${g}, ${b}, ${alpha})` : `rgb(${r}, ${g}, ${b})`
  const { h, s, l } = rgbToHsl({ r, g, b })
  const body = `${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%`
  return a < 1 ? `hsla(${body}, ${alpha})` : `hsl(${body})`
}

// ---------------------------------------------------------------------------
// Component

interface Hsva extends Hsv {
  a: number
}

const toRgba = (c: Hsva): Rgba => ({ ...hsvToRgb(c), a: c.a })
const fromString = (value: string | undefined, keepHue = 0): Hsva => {
  const rgba = value ? parseColor(value) : null
  if (!rgba) return { h: keepHue, s: 0, v: 0, a: 1 }
  const hsv = rgbToHsv(rgba)
  return { ...hsv, h: hsv.s === 0 || hsv.v === 0 ? keepHue : hsv.h, a: rgba.a }
}

export interface ColorPickerLabels {
  trigger: string
  area: string
  areaValue: (saturation: number, brightness: number) => string
  hue: string
  alpha: string
  format: string
  hex: string
  red: string
  green: string
  blue: string
  saturation: string
  lightness: string
  eyeDropper: string
  swatches: string
  revert: (color: string) => string
  copy: string
  copied: string
}

export const defaultColorPickerLabels: ColorPickerLabels = {
  trigger: 'Pick a colour',
  area: 'Saturation and brightness',
  areaValue: (s, b) => `Saturation ${s}%, brightness ${b}%`,
  hue: 'Hue',
  alpha: 'Alpha',
  format: 'Format',
  hex: 'Hex',
  red: 'Red',
  green: 'Green',
  blue: 'Blue',
  saturation: 'Saturation',
  lightness: 'Lightness',
  eyeDropper: 'Pick a colour from the screen',
  swatches: 'Swatches',
  revert: (c) => `Revert to ${c}`,
  copy: 'Copy colour',
  copied: 'Copied',
}

export interface ColorPickerProps {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** The format values are written in, and the fields first shown. */
  format?: ColorFormat
  /** Formats people can switch between. One format hides the switch. */
  formats?: ColorFormat[]
  onFormatChange?: (format: ColorFormat) => void
  /** Adds an alpha slider and field. */
  alpha?: boolean
  /** Preset colours shown under the picker. */
  swatches?: string[]
  /** Show the picker itself, without a popover. */
  inline?: boolean
  /** `default`: swatch and value. `swatch`: a square swatch button only. */
  variant?: 'default' | 'swatch'
  size?: 'sm' | 'default' | 'lg'
  /** Show the saturation area and sliders (off: swatches and fields only). */
  showPicker?: boolean
  /** Show the hex/RGB/HSL fields. */
  showInputs?: boolean
  /** Show the eyedropper where the browser supports it. */
  eyeDropper?: boolean
  disabled?: boolean
  placeholder?: string
  labels?: Partial<ColorPickerLabels>
  className?: string
}

const subscribeNoop = () => () => {}
const useHasEyeDropper = () =>
  React.useSyncExternalStore(
    subscribeNoop,
    () => 'EyeDropper' in window,
    () => false,
  )

/** A colour picker with a saturation area, hue and alpha sliders, fields, swatches and an eyedropper. */
export function ColorPicker(props: ColorPickerProps) {
  const {
    defaultValue,
    onValueChange,
    format: initialFormat = 'hex',
    formats = ['hex', 'rgb', 'hsl'],
    onFormatChange,
    alpha = false,
    swatches,
    inline = false,
    variant = 'default',
    size = 'default',
    showPicker = true,
    showInputs = true,
    eyeDropper = true,
    disabled = false,
    placeholder,
    labels: labelsProp,
    className,
  } = props
  const labels = { ...defaultColorPickerLabels, ...labelsProp }
  const controlled = 'value' in props
  const [format, setFormat] = React.useState<ColorFormat>(initialFormat)
  // Keep HSV as the source of truth so the hue survives greys; `from` is the string it was made from.
  const [state, setState] = React.useState(() => {
    const from = (controlled ? props.value : defaultValue) ?? ''
    return { hsva: fromString(from), from }
  })
  const current =
    controlled && (props.value ?? '') !== state.from
      ? { hsva: fromString(props.value, state.hsva.h), from: props.value ?? '' }
      : state
  const hsva = alpha ? current.hsva : { ...current.hsva, a: 1 }
  const value = current.from

  const emit = (next: Hsva, fmt = format) => {
    const clean = alpha ? next : { ...next, a: 1 }
    const out = formatColor(toRgba(clean), fmt)
    setState({ hsva: clean, from: out })
    onValueChange?.(out)
  }

  const changeFormat = (next: ColorFormat) => {
    setFormat(next)
    onFormatChange?.(next)
    if (value) emit(hsva, next)
  }

  const panel = (
    <ColorPanel
      hsva={hsva}
      onChange={emit}
      format={format}
      formats={formats}
      onFormatChange={changeFormat}
      alpha={alpha}
      swatches={swatches}
      showPicker={showPicker}
      showInputs={showInputs}
      eyeDropper={eyeDropper}
      disabled={disabled}
      labels={labels}
    />
  )

  if (inline) {
    return (
      <div
        data-slot="color-picker"
        data-disabled={disabled || undefined}
        className={cn(
          'bg-popover text-popover-foreground w-72 rounded-xl border p-3 shadow-md',
          disabled && 'pointer-events-none opacity-50',
          className,
        )}
      >
        {panel}
      </div>
    )
  }

  const swatch = (
    <span
      aria-hidden
      className={cn(
        'relative shrink-0 overflow-hidden rounded-full shadow-[inset_0_0_0_1px_var(--border)]',
        checker,
        size === 'sm' ? 'size-4' : size === 'lg' ? 'size-6' : 'size-5',
      )}
    >
      <span
        className="absolute inset-0 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)]"
        style={{ backgroundColor: value ? formatColor(toRgba(hsva), 'rgb') : undefined }}
      />
    </span>
  )

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size={variant === 'swatch' ? (size === 'default' ? 'icon' : `icon-${size}`) : size}
          disabled={disabled}
          aria-label={variant === 'swatch' ? value || placeholder || labels.trigger : undefined}
          data-slot="color-picker"
          className={cn(
            variant === 'default' ? 'justify-start gap-2 ps-2 font-normal' : 'rounded-full',
            className,
          )}
        >
          {swatch}
          {variant === 'default' && (
            <span className={cn('truncate tabular-nums', !value && 'text-muted-foreground')}>
              {value || placeholder || labels.trigger}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 rounded-xl p-3">
        {panel}
      </PopoverContent>
    </Popover>
  )
}

const checker =
  'bg-[conic-gradient(var(--muted)_25%,var(--background)_0_50%,var(--muted)_0_75%,var(--background)_0)] bg-[length:8px_8px]'

const thumb =
  'pointer-events-none absolute rounded-full shadow-[0_0_0_2px_white,0_0_0_3px_rgb(0_0_0/0.15),0_2px_6px_rgb(0_0_0/0.25)] motion-safe:transition-transform motion-safe:duration-100 group-active:scale-125 group-focus-visible:shadow-[0_0_0_2px_white,0_0_0_5px_var(--ring)]'

interface PanelProps {
  hsva: Hsva
  onChange: (next: Hsva) => void
  format: ColorFormat
  formats: ColorFormat[]
  onFormatChange: (format: ColorFormat) => void
  alpha: boolean
  swatches?: string[]
  showPicker: boolean
  showInputs: boolean
  eyeDropper: boolean
  disabled: boolean
  labels: ColorPickerLabels
}

function ColorPanel({
  hsva,
  onChange,
  format,
  formats,
  onFormatChange,
  alpha,
  swatches,
  showPicker,
  showInputs,
  eyeDropper,
  disabled,
  labels,
}: PanelProps) {
  const hasEyeDropper = useHasEyeDropper() && eyeDropper
  // The colour when the panel opened (popover) or mounted (inline), to compare and revert to.
  const [initial] = React.useState(hsva)
  const rgba = toRgba(hsva)
  const opaque = formatColor({ ...rgba, a: 1 }, 'rgb')
  const pure = formatColor({ ...hsvToRgb({ h: hsva.h, s: 1, v: 1 }), a: 1 }, 'rgb')
  const currentHex = formatColor(rgba, 'hex')
  const initialHex = formatColor(toRgba(initial), 'hex')
  const changed = initialHex !== currentHex

  const pickFromScreen = async () => {
    const Ctor = (
      window as unknown as { EyeDropper: new () => { open(): Promise<{ sRGBHex: string }> } }
    ).EyeDropper
    try {
      const { sRGBHex } = await new Ctor().open()
      const picked = parseColor(sRGBHex)
      if (picked) onChange({ ...fromString(sRGBHex, hsva.h), a: hsva.a })
    } catch {
      // Cancelled with Escape.
    }
  }

  return (
    <div className="grid gap-3">
      {showPicker && (
        <>
          <SaturationArea
            hsva={hsva}
            pure={pure}
            color={opaque}
            onChange={onChange}
            disabled={disabled}
            labels={labels}
          />
          <div className="flex items-center gap-3">
            <div
              className={cn(
                'relative flex size-9 shrink-0 overflow-hidden rounded-full shadow-[inset_0_0_0_1px_var(--border)]',
                checker,
              )}
            >
              {changed && (
                <button
                  type="button"
                  aria-label={labels.revert(initialHex)}
                  title={labels.revert(initialHex)}
                  disabled={disabled}
                  onClick={() => onChange(initial)}
                  className="focus-visible:ring-ring h-full w-1/2 outline-none focus-visible:ring-2 focus-visible:ring-inset"
                  style={{ backgroundColor: formatColor(toRgba(initial), 'rgb') }}
                />
              )}
              <span
                aria-hidden
                className="h-full flex-1"
                style={{ backgroundColor: formatColor(rgba, 'rgb') }}
              />
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)]"
              />
            </div>
            <div className="grid flex-1 gap-3">
              <ChannelSlider
                label={labels.hue}
                value={Math.round(hsva.h)}
                max={360}
                disabled={disabled}
                onChange={(h) => onChange({ ...hsva, h })}
                trackStyle={{
                  background:
                    'linear-gradient(to right,#f00 0%,#ff0 17%,#0f0 33%,#0ff 50%,#00f 67%,#f0f 83%,#f00 100%)',
                }}
                thumbColor={pure}
              />
              {alpha && (
                <ChannelSlider
                  label={labels.alpha}
                  value={Math.round(hsva.a * 100)}
                  max={100}
                  unit="%"
                  disabled={disabled}
                  onChange={(a) => onChange({ ...hsva, a: a / 100 })}
                  trackClassName={checker}
                  trackStyle={{
                    backgroundImage: `linear-gradient(to right, transparent, ${opaque})`,
                  }}
                  thumbColor={formatColor(rgba, 'rgb')}
                />
              )}
            </div>
            {hasEyeDropper && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={labels.eyeDropper}
                title={labels.eyeDropper}
                disabled={disabled}
                onClick={pickFromScreen}
                className="text-muted-foreground hover:text-foreground"
              >
                <PipetteIcon />
              </Button>
            )}
          </div>
        </>
      )}
      {showInputs && (
        <ColorInputs
          hsva={hsva}
          onChange={onChange}
          format={format}
          formats={formats}
          onFormatChange={onFormatChange}
          alpha={alpha}
          disabled={disabled}
          labels={labels}
        />
      )}
      {swatches && swatches.length > 0 && (
        <div
          role="group"
          aria-label={labels.swatches}
          className={cn('flex flex-wrap gap-2', (showPicker || showInputs) && 'border-t pt-3')}
        >
          {swatches.map((s) => {
            const parsed = parseColor(s)
            if (!parsed) return null
            const pressed = formatColor(parsed, 'hex') === currentHex
            const light = rgbToHsl(parsed).l > 0.6 || parsed.a < 0.5
            return (
              <button
                key={s}
                type="button"
                aria-label={s}
                aria-pressed={pressed}
                title={s}
                disabled={disabled}
                onClick={() => onChange(fromString(s, hsva.h))}
                className={cn(
                  'focus-visible:ring-ring relative flex size-6 items-center justify-center overflow-hidden rounded-full outline-none focus-visible:ring-2 focus-visible:ring-offset-2 motion-safe:transition-transform motion-safe:hover:scale-110',
                  'ring-offset-background',
                  checker,
                  pressed && 'ring-foreground/70 ring-2 ring-offset-2',
                )}
              >
                <span
                  aria-hidden
                  className="absolute inset-0 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)]"
                  style={{ backgroundColor: s }}
                />
                {pressed && (
                  <CheckIcon
                    aria-hidden
                    strokeWidth={3}
                    className={cn('relative size-3', light ? 'text-black' : 'text-white')}
                  />
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function SaturationArea({
  hsva,
  pure,
  color,
  onChange,
  disabled,
  labels,
}: {
  hsva: Hsva
  pure: string
  color: string
  onChange: (next: Hsva) => void
  disabled: boolean
  labels: ColorPickerLabels
}) {
  const fromPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const s = clamp((e.clientX - rect.left) / rect.width, 0, 1)
    const v = clamp(1 - (e.clientY - rect.top) / rect.height, 0, 1)
    onChange({ ...hsva, s, v })
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.01
    let { s, v } = hsva
    if (e.key === 'ArrowLeft') s -= step
    else if (e.key === 'ArrowRight') s += step
    else if (e.key === 'ArrowUp') v += step
    else if (e.key === 'ArrowDown') v -= step
    else if (e.key === 'Home') s = 0
    else if (e.key === 'End') s = 1
    else if (e.key === 'PageUp') v = 1
    else if (e.key === 'PageDown') v = 0
    else return
    e.preventDefault()
    onChange({ ...hsva, s: clamp(round(s, 2), 0, 1), v: clamp(round(v, 2), 0, 1) })
  }
  const sPct = Math.round(hsva.s * 100)
  const vPct = Math.round(hsva.v * 100)
  return (
    <div
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={labels.area}
      aria-valuetext={labels.areaValue(sPct, vPct)}
      aria-valuenow={sPct}
      aria-disabled={disabled || undefined}
      onPointerDown={(e) => {
        if (disabled) return
        e.currentTarget.setPointerCapture?.(e.pointerId)
        fromPointer(e)
      }}
      onPointerMove={(e) => {
        if (e.buttons === 1 && !disabled) fromPointer(e)
      }}
      onKeyDown={onKeyDown}
      className="group relative h-40 w-full cursor-crosshair touch-none rounded-lg outline-none"
      style={{
        backgroundColor: pure,
        backgroundImage:
          'linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)',
      }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-lg shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)]"
      />
      <span
        aria-hidden
        className={cn(thumb, 'size-5 -translate-x-1/2 translate-y-1/2')}
        style={{ left: `${hsva.s * 100}%`, bottom: `${hsva.v * 100}%`, backgroundColor: color }}
      />
    </div>
  )
}

function ChannelSlider({
  label,
  value,
  max,
  unit = '',
  onChange,
  disabled,
  trackStyle,
  trackClassName,
  thumbColor,
}: {
  label: string
  value: number
  max: number
  unit?: string
  onChange: (value: number) => void
  disabled: boolean
  trackStyle?: React.CSSProperties
  trackClassName?: string
  thumbColor: string
}) {
  const fromPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    if (!rect.width) return
    onChange(Math.round(clamp((e.clientX - rect.left) / rect.width, 0, 1) * max))
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    const big = Math.round(max / 10)
    let next = value
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next -= e.shiftKey ? big : 1
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next += e.shiftKey ? big : 1
    else if (e.key === 'PageDown') next -= big
    else if (e.key === 'PageUp') next += big
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = max
    else return
    e.preventDefault()
    onChange(clamp(next, 0, max))
  }
  return (
    <div
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={`${value}${unit}`}
      aria-disabled={disabled || undefined}
      onPointerDown={(e) => {
        if (disabled) return
        e.currentTarget.setPointerCapture?.(e.pointerId)
        fromPointer(e)
      }}
      onPointerMove={(e) => {
        if (e.buttons === 1 && !disabled) fromPointer(e)
      }}
      onKeyDown={onKeyDown}
      className={cn(
        'group relative h-2.5 w-full cursor-pointer touch-none rounded-full outline-none',
        trackClassName,
      )}
    >
      <span
        className="absolute inset-0 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)]"
        style={trackStyle}
        aria-hidden
      />
      <span
        aria-hidden
        className={cn(thumb, 'top-1/2 size-4 -translate-x-1/2 -translate-y-1/2')}
        style={{ left: `${(value / max) * 100}%`, backgroundColor: thumbColor }}
      />
    </div>
  )
}

function ColorInputs({
  hsva,
  onChange,
  format,
  formats,
  onFormatChange,
  alpha,
  disabled,
  labels,
}: {
  hsva: Hsva
  onChange: (next: Hsva) => void
  format: ColorFormat
  formats: ColorFormat[]
  onFormatChange: (format: ColorFormat) => void
  alpha: boolean
  disabled: boolean
  labels: ColorPickerLabels
}) {
  const rgba = toRgba(hsva)
  const [hexDraft, setHexDraft] = React.useState<string | null>(null)
  const [copied, setCopied] = React.useState(false)
  const hex = formatColor({ ...rgba, a: 1 }, 'hex')

  const commitHex = () => {
    if (hexDraft === null) return
    const parsed = parseColor(hexDraft)
    setHexDraft(null)
    if (
      parsed &&
      formatColor(parsed, 'hex') !== formatColor(alpha ? rgba : { ...rgba, a: 1 }, 'hex')
    )
      onChange({ ...fromString(hexDraft, hsva.h), a: alpha && parsed.a < 1 ? parsed.a : hsva.a })
  }

  const setRgb = (key: keyof Rgb, n: number) => {
    const next = { ...rgba, [key]: clamp(Math.round(n), 0, 255) }
    onChange({ ...fromString(formatColor({ ...next, a: 1 }, 'hex'), hsva.h), a: hsva.a })
  }
  const hsl = rgbToHsl(rgba)
  const setHsl = (key: keyof Hsl, n: number) => {
    const next = {
      h: hsva.h,
      s: hsl.s,
      l: hsl.l,
      [key]: key === 'h' ? clamp(n, 0, 360) : clamp(n, 0, 100) / 100,
    }
    const rgb = hslToRgb(next)
    const hsv = rgbToHsv(rgb)
    onChange({ ...hsv, h: key === 'h' || hsv.s === 0 ? next.h : hsv.h, a: hsva.a })
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(formatColor(alpha ? rgba : { ...rgba, a: 1 }, format))
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard blocked.
    }
  }

  const cell =
    'h-full min-w-0 flex-1 border-0 bg-transparent px-2 text-center text-xs tabular-nums shadow-none outline-none focus-visible:bg-accent/60 focus-visible:ring-0 dark:bg-transparent'

  const field = (
    label: string,
    short: string,
    value: number,
    max: number,
    set: (n: number) => void,
  ) => (
    <div key={label} className="relative flex h-full min-w-0 flex-1 items-center">
      <Input
        type="number"
        inputMode="numeric"
        aria-label={label}
        title={label}
        min={0}
        max={max}
        value={Math.round(value)}
        disabled={disabled}
        onChange={(e) => {
          const n = e.target.valueAsNumber
          if (!Number.isNaN(n)) set(n)
        }}
        className={cn(
          cell,
          '[appearance:textfield] px-1 [&::-webkit-inner-spin-button]:appearance-none',
          short && 'pe-4',
        )}
      />
      {short && (
        <span
          aria-hidden
          className="text-muted-foreground pointer-events-none absolute end-1.5 text-[10px]"
        >
          {short}
        </span>
      )}
    </div>
  )

  return (
    <div className="border-input dark:bg-input/30 focus-within:border-ring flex h-8 items-stretch divide-x overflow-hidden rounded-md border shadow-xs">
      {formats.length > 1 && (
        <Select
          value={format}
          onValueChange={(v) => onFormatChange(v as ColorFormat)}
          disabled={disabled}
        >
          <SelectTrigger
            size="sm"
            aria-label={labels.format}
            className="text-muted-foreground hover:text-foreground !h-full w-auto shrink-0 gap-1 rounded-none border-0 bg-transparent px-2 text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {formats.map((f) => (
              <SelectItem key={f} value={f} className="text-xs">
                {f.toUpperCase()}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {format === 'hex' && (
        <Input
          aria-label={labels.hex}
          value={hexDraft ?? hex}
          disabled={disabled}
          spellCheck={false}
          onChange={(e) => setHexDraft(e.target.value)}
          onBlur={commitHex}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commitHex()
            }
          }}
          className={cn(cell, 'px-2.5 text-start')}
        />
      )}
      {format === 'rgb' && [
        field(labels.red, '', rgba.r, 255, (n) => setRgb('r', n)),
        field(labels.green, '', rgba.g, 255, (n) => setRgb('g', n)),
        field(labels.blue, '', rgba.b, 255, (n) => setRgb('b', n)),
      ]}
      {format === 'hsl' && [
        field(labels.hue, '', hsva.h, 360, (n) => setHsl('h', n)),
        field(labels.saturation, '', hsl.s * 100, 100, (n) => setHsl('s', n)),
        field(labels.lightness, '', hsl.l * 100, 100, (n) => setHsl('l', n)),
      ]}
      {alpha && (
        <div className="w-12 shrink-0">
          {field(labels.alpha, '%', hsva.a * 100, 100, (n) =>
            onChange({ ...hsva, a: clamp(n, 0, 100) / 100 }),
          )}
        </div>
      )}
      <button
        type="button"
        aria-label={copied ? labels.copied : labels.copy}
        title={copied ? labels.copied : labels.copy}
        disabled={disabled}
        onClick={copy}
        className="text-muted-foreground hover:text-foreground hover:bg-accent focus-visible:bg-accent flex w-8 shrink-0 items-center justify-center outline-none"
      >
        {copied ? (
          <CheckIcon className="text-primary size-3.5" />
        ) : (
          <CopyIcon className="size-3.5" />
        )}
      </button>
    </div>
  )
}
