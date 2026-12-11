'use client'

import * as React from 'react'
import { cn } from 'cn'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

export interface AvatarPerson {
  name: string
  src?: string
}

export interface AvatarStackLabels {
  /** Ends the group's name when some people are hidden: "and 2 others". */
  others: (count: number) => string
  /** Joins the last two names: "Ada and Grace". */
  and: string
  /** The +n chip's name. */
  showMore: (count: number) => string
  /** The name of the list in the overflow popover. */
  morePeople: string
}

export const defaultAvatarStackLabels: AvatarStackLabels = {
  others: (count) => `and ${count} ${count === 1 ? 'other' : 'others'}`,
  and: 'and',
  showMore: (count) => `Show ${count} more`,
  morePeople: 'More people',
}

export interface AvatarStackProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  people: AvatarPerson[]
  /** Avatars shown before the +n chip. Default 4. */
  max?: number
  size?: 'sm' | 'default' | 'lg'
  /** How much avatars overlap. Default 'normal'. */
  spacing?: 'tight' | 'normal' | 'loose'
  shape?: 'circle' | 'square'
  /** Which avatar sits on top. Default 'first'. */
  stackOrder?: 'first' | 'last'
  /** A ring in the background colour around each avatar, so overlaps stay readable. Default true. */
  ring?: boolean
  /** Show each person's name in a tooltip. Default true. */
  showNames?: boolean
  /** What the +n chip shows: a `tooltip` with the names (default), a `popover` list, or nothing. */
  overflow?: 'tooltip' | 'popover' | 'none'
  /** Called with the hidden people when the +n chip is clicked. */
  onOverflowClick?: (hidden: AvatarPerson[]) => void
  /** Draw the +n chip yourself. */
  renderOverflow?: (hidden: AvatarPerson[]) => React.ReactNode
  labels?: Partial<AvatarStackLabels>
}

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return (
    (words[0]?.[0] ?? '') + (words.length > 1 ? words[words.length - 1][0] : '')
  ).toUpperCase()
}

const overlap = {
  sm: { tight: '-ms-2.5', normal: '-ms-1.5', loose: '-ms-0.5' },
  default: { tight: '-ms-3', normal: '-ms-2', loose: '-ms-1' },
  lg: { tight: '-ms-4', normal: '-ms-2.5', loose: '-ms-1' },
}
const chipSize = { sm: 'size-6 text-[10px]', default: 'size-8 text-xs', lg: 'size-10 text-sm' }

/** Overlapping avatars with a "+5" chip for the rest. */
export function AvatarStack({
  people,
  max = 4,
  size = 'default',
  spacing = 'normal',
  shape = 'circle',
  stackOrder = 'first',
  ring = true,
  showNames = true,
  overflow = 'tooltip',
  onOverflowClick,
  renderOverflow,
  labels: labelsProp,
  className,
  ...props
}: AvatarStackProps) {
  const labels = { ...defaultAvatarStackLabels, ...labelsProp }
  const shown = people.slice(0, Math.max(0, max))
  const hidden = people.slice(shown.length)
  const names = shown.map((p) => p.name)
  const groupName = hidden.length
    ? `${names.join(', ')} ${labels.others(hidden.length)}`
    : names.length > 1
      ? `${names.slice(0, -1).join(', ')} ${labels.and} ${names[names.length - 1]}`
      : (names[0] ?? '')

  const rounded = shape === 'square' ? 'rounded-md' : 'rounded-full'
  const ringClass = ring && 'ring-background ring-2'
  const zIndex = (i: number, count: number) => (stackOrder === 'first' ? count - i : i + 1)
  const total = shown.length + (hidden.length ? 1 : 0)

  const avatar = (person: AvatarPerson, extra?: string) => (
    <Avatar size={size} className={cn(rounded, extra)}>
      {person.src && <AvatarImage src={person.src} alt="" className={rounded} />}
      <AvatarFallback className={rounded}>{initials(person.name)}</AvatarFallback>
    </Avatar>
  )

  const chip = hidden.length > 0 && (
    <button
      type="button"
      aria-label={labels.showMore(hidden.length)}
      onClick={onOverflowClick ? () => onOverflowClick(hidden) : undefined}
      className={cn(
        'bg-muted text-muted-foreground hover:bg-accent focus-visible:ring-ring/50 relative flex shrink-0 items-center justify-center font-medium tabular-nums outline-none focus-visible:ring-[3px]',
        chipSize[size],
        rounded,
        ringClass,
        overlap[size][spacing],
      )}
      style={{ zIndex: zIndex(shown.length, total) }}
    >
      {renderOverflow ? renderOverflow(hidden) : `+${hidden.length}`}
    </button>
  )

  return (
    <TooltipProvider delayDuration={200}>
      <div
        role="group"
        aria-label={groupName}
        data-slot="avatar-stack"
        data-size={size}
        data-spacing={spacing}
        data-shape={shape}
        className={cn('flex items-center', className)}
        {...props}
      >
        {shown.map((person, i) => {
          const node = (
            <span
              aria-hidden
              className={cn('relative flex', rounded, ringClass, i > 0 && overlap[size][spacing])}
              style={{ zIndex: zIndex(i, total) }}
            >
              {avatar(person)}
            </span>
          )
          return showNames ? (
            <Tooltip key={i}>
              <TooltipTrigger asChild>{node}</TooltipTrigger>
              <TooltipContent>{person.name}</TooltipContent>
            </Tooltip>
          ) : (
            <React.Fragment key={i}>{node}</React.Fragment>
          )
        })}
        {chip &&
          (overflow === 'popover' ? (
            <Popover>
              <PopoverTrigger asChild>{chip}</PopoverTrigger>
              <PopoverContent align="start" className="w-56 p-1">
                <ul aria-label={labels.morePeople} className="max-h-64 overflow-y-auto">
                  {hidden.map((person, i) => (
                    <li key={i} className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm">
                      {avatar(person, 'size-6')}
                      <span className="truncate">{person.name}</span>
                    </li>
                  ))}
                </ul>
              </PopoverContent>
            </Popover>
          ) : overflow === 'tooltip' ? (
            <Tooltip>
              <TooltipTrigger asChild>{chip}</TooltipTrigger>
              <TooltipContent className="max-w-60">
                {hidden.map((p) => p.name).join(', ')}
              </TooltipContent>
            </Tooltip>
          ) : (
            chip
          ))}
      </div>
    </TooltipProvider>
  )
}
