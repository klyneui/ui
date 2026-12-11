'use client'

import * as React from 'react'
import { cn } from 'cn'
import { MoreHorizontalIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

export interface ToolbarAction {
  type?: 'action'
  id: string
  label: string
  icon?: React.ReactNode
  onSelect?: () => void
  disabled?: boolean
  /** Default 'ghost'. `destructive` also marks the item in the More menu. */
  variant?: 'ghost' | 'outline' | 'secondary' | 'default' | 'destructive'
  /** Higher stays visible longer. Default 0; ties fold from the end. */
  priority?: number
  /** Never folds into the More menu. */
  pinned?: boolean
  /** Always show just the icon (with the label as its name and tooltip). */
  iconOnly?: boolean
}

export interface ToolbarSeparator {
  type: 'separator'
  id: string
}

export type ToolbarItem = ToolbarAction | ToolbarSeparator

export interface ToolbarMeasure {
  width: number
  iconWidth?: number
  priority?: number
  pinned?: boolean
  separator?: boolean
}

export interface ToolbarFit {
  /** Which items stay in the toolbar; the rest go into the More menu. */
  shown: boolean[]
  /** Whether actions show only their icons. */
  iconsOnly: boolean
}

/** Hides separators at the start or end, or next to another separator. */
function tidySeparators(shown: boolean[], isSeparator: (index: number) => boolean) {
  const out = [...shown]
  let previous: 'none' | 'item' | 'separator' = 'none'
  let lastSeparator = -1
  for (let i = 0; i < out.length; i++) {
    if (!out[i]) continue
    if (isSeparator(i)) {
      if (previous !== 'item') out[i] = false
      else {
        previous = 'separator'
        lastSeparator = i
      }
    } else previous = 'item'
  }
  if (previous === 'separator') out[lastSeparator] = false
  return out
}

/**
 * Decides which toolbar items fit in `available` pixels. Pure, so layouts can be tested without a
 * browser: everything fits; or (with `collapse: 'icons'`) everything fits as icons; or items fold
 * into the More menu, lowest priority first, ties from the end, pinned never.
 */
export function fitToolbar(
  items: ToolbarMeasure[],
  available: number,
  {
    moreWidth,
    gap = 4,
    collapse = 'menu',
  }: { moreWidth: number; gap?: number; collapse?: 'menu' | 'icons' },
): ToolbarFit {
  const total = (shown: boolean[], icons: boolean) => {
    let sum = 0
    let count = 0
    items.forEach((item, i) => {
      if (!shown[i]) return
      sum += icons && !item.separator ? (item.iconWidth ?? item.width) : item.width
      count++
    })
    return sum + gap * Math.max(0, count - 1)
  }
  const isSeparator = (i: number) => !!items[i].separator
  const all = items.map(() => true)
  if (total(all, false) <= available) return { shown: all, iconsOnly: false }
  const iconsOnly = collapse === 'icons'
  if (iconsOnly && total(all, true) <= available) return { shown: all, iconsOnly }

  const budget = available - moreWidth - gap
  const order = items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => !item.separator && !item.pinned)
    .sort((a, b) => (a.item.priority ?? 0) - (b.item.priority ?? 0) || b.index - a.index)
  const shown = [...all]
  for (const { index } of order) {
    if (total(shown, iconsOnly) <= budget) break
    shown[index] = false
  }
  return { shown: tidySeparators(shown, isSeparator), iconsOnly }
}

export interface ResponsiveToolbarProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  items: ToolbarItem[]
  /** `menu` (default): fold into More. `icons`: drop labels first, then fold. */
  collapse?: 'menu' | 'icons'
  size?: 'sm' | 'default'
  /** The More button's name. Default "More actions". */
  moreLabel?: string
  /** Where the actions sit. Default 'start'. */
  align?: 'start' | 'end'
}

const sameFit = (a: ToolbarFit | null, b: ToolbarFit) =>
  !!a && a.iconsOnly === b.iconsOnly && a.shown.every((s, i) => s === b.shown[i])

/** A row of actions that folds into a "More" menu when there's no room. */
export function ResponsiveToolbar({
  items,
  collapse = 'menu',
  size = 'sm',
  moreLabel = 'More actions',
  align = 'start',
  className,
  onKeyDown,
  ...props
}: ResponsiveToolbarProps) {
  const rootRef = React.useRef<HTMLDivElement>(null)
  const measureRef = React.useRef<HTMLDivElement>(null)
  const [fit, setFit] = React.useState<ToolbarFit | null>(null)
  const [activeId, setActiveId] = React.useState<string | null>(null)
  const signature = items
    .map((item) =>
      item.type === 'separator' ? '|' : `${item.id}:${item.label}:${item.iconOnly ?? ''}`,
    )
    .join(',')

  React.useEffect(() => {
    const root = rootRef.current
    const measure = measureRef.current
    if (!root || !measure) return
    const update = () => {
      const width = (selector: string) =>
        Array.from(measure.querySelectorAll<HTMLElement>(selector), (el) => el.offsetWidth)
      const full = width('[data-measure="full"], [data-measure="separator"]')
      const icons = width('[data-measure="icon"], [data-measure="separator"]')
      const more = width('[data-measure="more"]')[0] ?? 0
      const gap = parseFloat(getComputedStyle(root).columnGap) || 4
      const next = fitToolbar(
        items.map((item, i) => ({
          width: full[i] ?? 0,
          iconWidth: icons[i],
          separator: item.type === 'separator',
          priority: item.type === 'separator' ? undefined : item.priority,
          pinned: item.type === 'separator' ? undefined : item.pinned,
        })),
        root.offsetWidth,
        { moreWidth: more, gap, collapse },
      )
      setFit((previous) => (sameFit(previous, next) ? previous : next))
    }
    const observer = new ResizeObserver(update)
    observer.observe(root)
    observer.observe(measure)
    return () => observer.disconnect()
    // `signature` stands for the items' content; their identity may change every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, collapse, size])

  const shown = fit?.shown ?? items.map(() => true)
  const iconsOnly = fit?.iconsOnly ?? false
  const hidden = tidySeparators(
    items.map((_, i) => !shown[i]),
    (i) => items[i].type === 'separator',
  )
  const hasMore = items.some((item, i) => item.type !== 'separator' && hidden[i])
  const visibleIds = [
    ...items
      .filter((item, i) => shown[i] && item.type !== 'separator' && !item.disabled)
      .map((item) => item.id),
    ...(hasMore ? ['__more'] : []),
  ]
  const tabStop = activeId && visibleIds.includes(activeId) ? activeId : visibleIds[0]

  const buttonSize = size === 'sm' ? 'sm' : 'default'
  const iconSize = size === 'sm' ? 'icon-sm' : 'icon'

  const renderButton = (item: ToolbarAction, measure?: 'full' | 'icon') => {
    const icon = (measure ?? (iconsOnly ? 'icon' : 'full')) === 'icon' || item.iconOnly
    const button = (
      <Button
        type="button"
        variant={item.variant ?? 'ghost'}
        size={icon && item.icon ? iconSize : buttonSize}
        disabled={item.disabled}
        aria-label={icon && item.icon ? item.label : undefined}
        tabIndex={measure ? -1 : item.id === tabStop ? 0 : -1}
        data-measure={measure}
        data-toolbar-item={measure ? undefined : item.id}
        onFocus={measure ? undefined : () => setActiveId(item.id)}
        onClick={measure ? undefined : item.onSelect}
      >
        {item.icon}
        {!(icon && item.icon) && item.label}
      </Button>
    )
    if (measure || !(icon && item.icon)) return button
    return (
      <Tooltip>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent>{item.label}</TooltipContent>
      </Tooltip>
    )
  }

  const separator = (key: string, measure?: boolean) => (
    <div
      key={key}
      role={measure ? undefined : 'separator'}
      aria-orientation="vertical"
      data-measure={measure ? 'separator' : undefined}
      className="flex h-5 shrink-0 items-center px-1"
    >
      <span className="bg-border h-full w-px" />
    </div>
  )

  const moreButton = (measure?: boolean) => (
    <Button
      type="button"
      variant="ghost"
      size={iconSize}
      aria-label={moreLabel}
      tabIndex={measure ? -1 : tabStop === '__more' ? 0 : -1}
      data-measure={measure ? 'more' : undefined}
      data-toolbar-item={measure ? undefined : '__more'}
      onFocus={measure ? undefined : () => setActiveId('__more')}
    >
      <MoreHorizontalIcon />
    </Button>
  )

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    onKeyDown?.(event)
    if (event.defaultPrevented) return
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End']
    if (!keys.includes(event.key)) return
    const buttons = Array.from(
      rootRef.current?.querySelectorAll<HTMLElement>('[data-toolbar-item]:not(:disabled)') ?? [],
    )
    const current = buttons.indexOf(document.activeElement as HTMLElement)
    if (current === -1) return
    event.preventDefault()
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl'
    const forward = event.key === (rtl ? 'ArrowLeft' : 'ArrowRight')
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? buttons.length - 1
          : (current + (forward ? 1 : -1) + buttons.length) % buttons.length
    buttons[next]?.focus()
  }

  return (
    <TooltipProvider>
      <div
        ref={rootRef}
        role="toolbar"
        aria-orientation="horizontal"
        data-slot="responsive-toolbar"
        data-collapsed={hasMore || iconsOnly || undefined}
        className={cn(
          'relative flex w-full min-w-0 items-center gap-1 overflow-hidden',
          align === 'end' && 'justify-end',
          className,
        )}
        onKeyDown={handleKeyDown}
        {...props}
      >
        {items.map((item, i) =>
          !shown[i] ? null : item.type === 'separator' ? (
            separator(item.id)
          ) : (
            <React.Fragment key={item.id}>{renderButton(item)}</React.Fragment>
          ),
        )}
        {hasMore && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>{moreButton()}</DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {items.map((item, i) =>
                !hidden[i] ? null : item.type === 'separator' ? (
                  <DropdownMenuSeparator key={item.id} />
                ) : (
                  <DropdownMenuItem
                    key={item.id}
                    disabled={item.disabled}
                    variant={item.variant === 'destructive' ? 'destructive' : 'default'}
                    onSelect={item.onSelect}
                  >
                    {item.icon}
                    {item.label}
                  </DropdownMenuItem>
                ),
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {/* An invisible copy of every item, measured to decide what fits. */}
        <div
          ref={measureRef}
          aria-hidden
          inert
          className="pointer-events-none invisible absolute start-0 top-0 flex w-max items-center gap-1"
        >
          {items.map((item) =>
            item.type === 'separator' ? (
              separator(item.id, true)
            ) : (
              <React.Fragment key={item.id}>
                {renderButton(item, 'full')}
                {renderButton(item, 'icon')}
              </React.Fragment>
            ),
          )}
          {moreButton(true)}
        </div>
      </div>
    </TooltipProvider>
  )
}
