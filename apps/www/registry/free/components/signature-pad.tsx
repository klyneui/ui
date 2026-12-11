'use client'

import * as React from 'react'
import { cn } from 'cn'
import { EraserIcon, Undo2Icon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export interface SignaturePoint {
  x: number
  y: number
  /** Pen pressure, 0 to 1. Only recorded for pens. */
  p?: number
}

export interface SignatureStroke {
  points: SignaturePoint[]
  /** Leave out to follow the theme's text colour. */
  color?: string
  width: number
}

export interface SignatureChange {
  isEmpty: boolean
  strokes: SignatureStroke[]
  /** The typed name, when the person typed instead of drawing. */
  typed?: string
}

export interface SignaturePadHandle {
  clear: () => void
  undo: () => void
  isEmpty: () => boolean
  /** A PNG (or other image type) of the pad. */
  toDataURL: (type?: string, quality?: number) => string
  /** The signature as an SVG document string. */
  toSVG: () => string
  getStrokes: () => SignatureStroke[]
}

export interface SignaturePadLabels {
  signature: string
  placeholder: string
  clear: string
  undo: string
  draw: string
  type: string
  typeField: string
}

export const defaultSignaturePadLabels: SignaturePadLabels = {
  signature: 'Signature',
  placeholder: 'Sign here',
  clear: 'Clear',
  undo: 'Undo',
  draw: 'Draw',
  type: 'Type',
  typeField: 'Type your name',
}

export interface SignaturePadProps {
  ref?: React.Ref<SignaturePadHandle>
  /** Defaults to the theme's text colour. */
  penColor?: string
  penWidth?: number
  /** Vary the line width with pen pressure. */
  pressure?: boolean
  /** Filled into exports too. Transparent by default. */
  backgroundColor?: string
  height?: number
  /** A baseline with a × to sign on. */
  guideline?: boolean
  placeholder?: string
  /** `outline` (default), `muted` (filled) or `underline` (just the line). */
  variant?: 'outline' | 'muted' | 'underline'
  /** Clear and Undo buttons. */
  showControls?: boolean
  /** Adds a Type tab so people can type their name instead of drawing. */
  allowTyped?: boolean
  /** The font for typed signatures. */
  typedFont?: string
  defaultStrokes?: SignatureStroke[]
  disabled?: boolean
  onChange?: (change: SignatureChange) => void
  labels?: Partial<SignaturePadLabels>
  className?: string
}

const DEFAULT_FONT = '"Segoe Script", "Brush Script MT", "Snell Roundhand", cursive'
const r1 = (n: number) => Math.round(n * 10) / 10

function strokePath(points: SignaturePoint[]) {
  let d = `M${points[0].x} ${points[0].y}`
  for (let i = 1; i < points.length - 1; i++) {
    const mx = r1((points[i].x + points[i + 1].x) / 2)
    const my = r1((points[i].y + points[i + 1].y) / 2)
    d += ` Q${points[i].x} ${points[i].y} ${mx} ${my}`
  }
  const last = points[points.length - 1]
  if (points.length > 1) d += ` L${last.x} ${last.y}`
  return d
}

function paintStroke(
  ctx: CanvasRenderingContext2D,
  stroke: SignatureStroke,
  fallbackColor: string,
  pressure: boolean,
) {
  const { points, width } = stroke
  const color = stroke.color ?? fallbackColor
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (points.length === 1) {
    ctx.beginPath()
    ctx.arc(points[0].x, points[0].y, width / 2, 0, Math.PI * 2)
    ctx.fill()
    return
  }
  const varies = pressure && points.some((p) => p.p !== undefined)
  if (!varies) {
    ctx.lineWidth = width
    ctx.stroke(new Path2D(strokePath(points)))
    return
  }
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    ctx.lineWidth = width * (0.4 + (b.p ?? 0.5) * 1.2)
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.stroke()
  }
}

const escapeXml = (s: string) =>
  s.replace(
    /[<>&"']/g,
    (c) => `&${{ '<': 'lt', '>': 'gt', '&': 'amp', '"': 'quot', "'": 'apos' }[c]};`,
  )

/** A pad for drawn signatures, with undo, PNG and SVG export, and a typed fallback. */
export function SignaturePad({
  ref,
  penColor,
  penWidth = 2,
  pressure = true,
  backgroundColor,
  height = 160,
  guideline = true,
  placeholder,
  variant = 'outline',
  showControls = true,
  allowTyped = false,
  typedFont = DEFAULT_FONT,
  defaultStrokes,
  disabled = false,
  onChange,
  labels: labelsProp,
  className,
}: SignaturePadProps) {
  const labels = { ...defaultSignaturePadLabels, ...labelsProp }
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const active = React.useRef<SignatureStroke | null>(null)
  const [strokes, setStrokes] = React.useState<SignatureStroke[]>(defaultStrokes ?? [])
  const [mode, setMode] = React.useState<'draw' | 'type'>('draw')
  const [typed, setTyped] = React.useState('')
  const [width, setWidth] = React.useState(0)
  const [drawing, setDrawing] = React.useState(false)
  const id = React.useId()
  // The latest data, for the ref handle, which may be called before a re-render.
  const latest = React.useRef({ strokes, mode, typed })

  const empty = mode === 'type' ? !typed.trim() : strokes.length === 0 && !drawing

  const report = (next: {
    strokes?: SignatureStroke[]
    mode?: 'draw' | 'type'
    typed?: string
  }) => {
    const m = next.mode ?? latest.current.mode
    const s = next.strokes ?? latest.current.strokes
    const t = next.typed ?? latest.current.typed
    latest.current = { strokes: s, mode: m, typed: t }
    if (next.strokes) setStrokes(s)
    if (next.mode) setMode(m)
    if (next.typed !== undefined) setTyped(t)
    onChange?.({
      isEmpty: m === 'type' ? !t.trim() : s.length === 0,
      strokes: m === 'type' ? [] : s,
      typed: m === 'type' ? t : undefined,
    })
  }

  const inkColor = () => {
    if (penColor) return penColor
    const c = canvasRef.current && getComputedStyle(canvasRef.current).color
    return c || '#000'
  }

  const typedFontSize = Math.round(height * 0.32)
  const baseline = Math.round(height * 0.72)

  const redraw = React.useEffectEvent(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const dpr = window.devicePixelRatio || 1
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (backgroundColor) {
      ctx.fillStyle = backgroundColor
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    const ink = inkColor()
    if (mode === 'type') {
      if (!typed.trim()) return
      ctx.fillStyle = ink
      ctx.font = `${typedFontSize}px ${typedFont}`
      ctx.textBaseline = 'alphabetic'
      ctx.fillText(typed, 32, baseline - 4, Math.max(0, width - 48))
      return
    }
    for (const s of strokes) paintStroke(ctx, s, ink, pressure)
  })

  // Keep the canvas sharp at its real size.
  React.useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const resize = () => {
      const w = canvas.clientWidth
      const dpr = window.devicePixelRatio || 1
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(height * dpr)
      setWidth(w)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [height])

  React.useEffect(() => {
    redraw()
  }, [strokes, mode, typed, width, penColor, backgroundColor, pressure, typedFont])

  const pointFrom = (e: React.PointerEvent<HTMLCanvasElement>): SignaturePoint => {
    const rect = e.currentTarget.getBoundingClientRect()
    const point: SignaturePoint = { x: r1(e.clientX - rect.left), y: r1(e.clientY - rect.top) }
    if (e.pointerType === 'pen' && e.pressure > 0) point.p = Math.round(e.pressure * 100) / 100
    return point
  }

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled || mode !== 'draw' || e.button > 0) return
    e.preventDefault()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    active.current = { points: [pointFrom(e)], color: penColor, width: penWidth }
    setDrawing(true)
    const ctx = e.currentTarget.getContext('2d')
    if (ctx) paintStroke(ctx, active.current, inkColor(), pressure)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const stroke = active.current
    if (!stroke) return
    const point = pointFrom(e)
    const prev = stroke.points[stroke.points.length - 1]
    if (prev.x === point.x && prev.y === point.y) return
    stroke.points.push(point)
    const ctx = e.currentTarget.getContext('2d')
    if (ctx) paintStroke(ctx, { ...stroke, points: [prev, point] }, inkColor(), pressure)
  }

  const finish = () => {
    const stroke = active.current
    if (!stroke) return
    active.current = null
    setDrawing(false)
    report({ strokes: [...latest.current.strokes, stroke] })
  }

  const clear = () => {
    if (latest.current.mode === 'type') report({ typed: '' })
    else report({ strokes: [] })
  }
  const undo = () => {
    if (latest.current.mode === 'type') return clear()
    report({ strokes: latest.current.strokes.slice(0, -1) })
  }

  const toSVG = () => {
    const { strokes, mode, typed } = latest.current
    const w = width || canvasRef.current?.clientWidth || 0
    const ink = inkColor()
    const parts = [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${height}" viewBox="0 0 ${w} ${height}">`,
    ]
    if (backgroundColor)
      parts.push(`<rect width="100%" height="100%" fill="${escapeXml(backgroundColor)}"/>`)
    if (mode === 'type') {
      if (typed.trim())
        parts.push(
          `<text x="32" y="${baseline - 4}" font-family="${escapeXml(typedFont)}" font-size="${typedFontSize}" fill="${escapeXml(ink)}">${escapeXml(typed)}</text>`,
        )
    } else {
      for (const s of strokes) {
        const color = escapeXml(s.color ?? ink)
        if (s.points.length === 1)
          parts.push(
            `<circle cx="${s.points[0].x}" cy="${s.points[0].y}" r="${s.width / 2}" fill="${color}"/>`,
          )
        else
          parts.push(
            `<path d="${strokePath(s.points)}" fill="none" stroke="${color}" stroke-width="${s.width}" stroke-linecap="round" stroke-linejoin="round"/>`,
          )
      }
    }
    parts.push('</svg>')
    return parts.join('')
  }

  React.useImperativeHandle(ref, () => ({
    clear,
    undo,
    isEmpty: () => {
      const { strokes, mode, typed } = latest.current
      return mode === 'type' ? !typed.trim() : strokes.length === 0
    },
    toDataURL: (type = 'image/png', quality?: number) =>
      canvasRef.current?.toDataURL(type, quality) ?? '',
    toSVG,
    getStrokes: () => latest.current.strokes,
  }))

  const switchMode = (next: 'draw' | 'type') => {
    if (next === mode) return
    report({ mode: next })
  }

  return (
    <div data-slot="signature-pad" className={cn('grid gap-2', className)}>
      {allowTyped && (
        <div
          role="tablist"
          aria-label={labels.signature}
          className="bg-muted inline-flex w-fit rounded-md p-0.5"
        >
          {(['draw', 'type'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              id={`${id}-${m}`}
              aria-selected={mode === m}
              aria-controls={`${id}-panel`}
              disabled={disabled}
              onClick={() => switchMode(m)}
              className={cn(
                'focus-visible:ring-ring/50 rounded-sm px-3 py-1 text-xs font-medium outline-none focus-visible:ring-[3px] disabled:opacity-50',
                mode === m ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground',
              )}
            >
              {m === 'draw' ? labels.draw : labels.type}
            </button>
          ))}
        </div>
      )}
      <div
        id={`${id}-panel`}
        role={allowTyped ? 'tabpanel' : undefined}
        aria-labelledby={allowTyped ? `${id}-${mode}` : undefined}
        className={cn(
          'relative overflow-hidden',
          variant === 'outline' && 'rounded-lg border',
          variant === 'muted' && 'bg-muted/50 rounded-lg',
          variant === 'underline' && 'border-b',
          disabled && 'opacity-60',
        )}
      >
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={labels.signature}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={finish}
          onPointerCancel={finish}
          onLostPointerCapture={finish}
          className={cn(
            'text-foreground block w-full touch-none',
            mode === 'draw' && !disabled && 'cursor-crosshair',
          )}
          style={{ height }}
        />
        {guideline && (
          <div
            data-slot="signature-guideline"
            aria-hidden
            className="text-muted-foreground pointer-events-none absolute inset-x-6 flex items-end gap-2"
            style={{ top: baseline - 18 }}
          >
            <span className="text-lg leading-none">×</span>
            <span className="border-muted-foreground/40 mb-0.5 flex-1 border-b border-dashed" />
          </div>
        )}
        {empty && mode === 'draw' && (
          <span className="text-muted-foreground pointer-events-none absolute inset-x-0 top-4 text-center text-sm">
            {placeholder ?? labels.placeholder}
          </span>
        )}
      </div>
      {(showControls || mode === 'type') && (
        <div className="flex items-center gap-2">
          {mode === 'type' && (
            <Input
              aria-label={labels.typeField}
              placeholder={labels.typeField}
              value={typed}
              disabled={disabled}
              onChange={(e) => report({ typed: e.target.value })}
              className="h-8 flex-1"
            />
          )}
          {showControls && (
            <div className="ms-auto flex gap-1">
              {mode === 'draw' && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={disabled || strokes.length === 0}
                  onClick={undo}
                >
                  <Undo2Icon />
                  {labels.undo}
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled || empty}
                onClick={clear}
              >
                <EraserIcon />
                {labels.clear}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
