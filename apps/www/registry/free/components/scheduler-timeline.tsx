'use client'

import { cn } from 'cn'
import * as React from 'react'

import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area'
import {
  addCalendarDays,
  formatInZone,
  fromZonedTime,
  layoutLanes,
  localTimeZone,
  toZonedParts,
  type Resource,
  type SchedulerEvent,
  type TimeRange,
} from '@/lib/scheduler'

export interface TimelineGeometryOptions {
  range: TimeRange
  timeZone?: string
  /** First visible hour of each day (0–23). Default 0. */
  dayStart?: number
  /** Last visible hour of each day (1–24). Default 24. */
  dayEnd?: number
  /** Pixels per hour. Default 48. */
  hourWidth?: number
}

export interface TimelineGeometry {
  /** Total width of the time area in pixels. */
  width: number
  dayWidth: number
  /** Midnight of each visible day. */
  days: Date[]
  /** Pixel position of an instant; times in hidden hours stick to the nearest edge. */
  x: (date: Date) => number
  /** The instant at a pixel position, optionally rounded down to a step of minutes. */
  time: (x: number, snapMinutes?: number) => Date
}

/** Maps between instants and pixels for a timeline. The Pro board uses it to turn drags into times. */
export function timelineGeometry({
  range,
  timeZone = localTimeZone(),
  dayStart = 0,
  dayEnd = 24,
  hourWidth = 48,
}: TimelineGeometryOptions): TimelineGeometry {
  const days: Date[] = []
  const dayParts: { year: number; month: number; day: number }[] = []
  let p = toZonedParts(range.start, timeZone)
  for (let i = 0; i < 400; i++) {
    const midnight = fromZonedTime({ ...p, hour: 0, minute: 0 }, timeZone)
    if (midnight >= range.end) break
    days.push(midnight)
    dayParts.push({ year: p.year, month: p.month, day: p.day })
    p = { ...p, ...addCalendarDays(p, 1) }
  }
  const visibleMinutes = (dayEnd - dayStart) * 60
  const dayWidth = (visibleMinutes / 60) * hourWidth
  const x = (date: Date) => {
    let index = days.length - 1
    while (index > 0 && days[index]! > date) index--
    if (index < 0 || date < (days[0] ?? date)) return 0
    const z = toZonedParts(date, timeZone)
    const sameDay = z.day === dayParts[index]!.day
    const minutes = sameDay ? z.hour * 60 + z.minute + z.second / 60 : 24 * 60
    const clamped = Math.min(Math.max(minutes - dayStart * 60, 0), visibleMinutes)
    return index * dayWidth + (clamped / 60) * hourWidth
  }
  const time = (px: number, snapMinutes?: number) => {
    const index = Math.min(Math.max(Math.floor(px / dayWidth), 0), Math.max(days.length - 1, 0))
    let minutes = dayStart * 60 + ((px - index * dayWidth) / hourWidth) * 60
    minutes = Math.min(Math.max(minutes, dayStart * 60), dayEnd * 60)
    if (snapMinutes) minutes = Math.floor(minutes / snapMinutes) * snapMinutes
    const day = dayParts[index] ?? toZonedParts(range.start, timeZone)
    const extra = Math.floor(minutes / (24 * 60))
    const date = extra ? addCalendarDays(day, extra) : day
    const rest = minutes - extra * 24 * 60
    return fromZonedTime(
      { ...date, hour: Math.floor(rest / 60), minute: Math.round(rest % 60) },
      timeZone,
    )
  }
  return { width: days.length * dayWidth, dayWidth, days, x, time }
}

export interface SchedulerTimelineLabels {
  region: string
  resources: string
  empty: string
  clash: string
}

export const defaultSchedulerTimelineLabels: SchedulerTimelineLabels = {
  region: 'Schedule',
  resources: 'Resources',
  empty: 'No resources yet.',
  clash: 'clashes with another booking',
}

export interface SchedulerTimelineProps<E extends SchedulerEvent = SchedulerEvent> {
  resources: Resource[]
  /** Events to draw. Repeats should already be expanded (useScheduler does this). */
  events: E[]
  range: TimeRange
  timeZone?: string
  /** First and last visible hour of each day. Default 0 and 24. */
  dayStart?: number
  dayEnd?: number
  /** Pixels per hour. Default 48. */
  hourWidth?: number
  /** Minutes between grid lines and the step for slot clicks. Default 60. */
  slotMinutes?: number
  density?: 'compact' | 'default' | 'comfortable'
  /** Event ids to mark as clashing. */
  conflictIds?: ReadonlySet<string>
  onEventClick?: (event: E) => void
  /** Called with the resource and the start of the slot clicked. */
  onSlotClick?: (resourceId: string, time: Date) => void
  /** Content inside each event block. Default: the title and the time. */
  renderEvent?: (event: E, state: { conflict: boolean }) => React.ReactNode
  /** Extra attributes for each event block, such as drag handlers. */
  eventProps?: (event: E) => React.HTMLAttributes<HTMLElement> & Record<`data-${string}`, string>
  /** Extra classes for each event block. */
  eventClassName?: (event: E) => string | undefined
  /** Group rows under headings by the resource's `group`. */
  groupBy?: 'group'
  /** Draw a line at the current time. Default true. */
  nowIndicator?: boolean
  /** Width of the resource column. Default '10rem'. */
  resourceWidth?: string
  /** Render something on top of each row's time area, such as a drag preview. */
  rowOverlay?: (resource: Resource, geometry: TimelineGeometry) => React.ReactNode
  /** Format for day and hour headings. */
  locale?: string
  labels?: Partial<SchedulerTimelineLabels>
  className?: string
}

const LANE_HEIGHT = { compact: 28, default: 40, comfortable: 52 }

/** A read-only schedule: resources down the side, time across, events as blocks. */
export function SchedulerTimeline<E extends SchedulerEvent = SchedulerEvent>({
  resources,
  events,
  range,
  timeZone = localTimeZone(),
  dayStart = 0,
  dayEnd = 24,
  hourWidth = 48,
  slotMinutes = 60,
  density = 'default',
  conflictIds,
  onEventClick,
  onSlotClick,
  renderEvent,
  eventProps,
  eventClassName,
  groupBy,
  nowIndicator = true,
  resourceWidth = '10rem',
  rowOverlay,
  locale,
  labels: labelsProp,
  className,
}: SchedulerTimelineProps<E>) {
  const labels = { ...defaultSchedulerTimelineLabels, ...labelsProp }
  const geometry = React.useMemo(
    () => timelineGeometry({ range, timeZone, dayStart, dayEnd, hourWidth }),
    [range, timeZone, dayStart, dayEnd, hourWidth],
  )
  const laneHeight = LANE_HEIGHT[density]
  const [now, setNow] = React.useState<Date | null>(null)
  React.useEffect(() => {
    if (!nowIndicator) return
    // Set after mount (not during server rendering) and refresh every minute.
    const first = window.setTimeout(() => setNow(new Date()), 0)
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(timer)
    }
  }, [nowIndicator])

  const time = (date: Date) =>
    formatInZone(date, timeZone, { hour: '2-digit', minute: '2-digit', hour12: false }, locale)

  const visible = (e: E) => {
    const left = geometry.x(e.start)
    const right = geometry.x(e.end)
    return right > left && e.end > range.start && e.start < range.end
  }

  const grouped = React.useMemo(() => {
    if (groupBy !== 'group') return [{ name: undefined as string | undefined, resources }]
    const order: string[] = []
    const map = new Map<string, Resource[]>()
    for (const r of resources) {
      const key = r.group ?? ''
      if (!map.has(key)) {
        map.set(key, [])
        order.push(key)
      }
      map.get(key)!.push(r)
    }
    return order.map((name) => ({ name: name || undefined, resources: map.get(name)! }))
  }, [resources, groupBy])

  const hours: number[] = []
  for (let h = dayStart; h < dayEnd; h++) hours.push(h)
  const gridStep = (slotMinutes / 60) * hourWidth
  const gridBackground = {
    backgroundImage: `repeating-linear-gradient(to right, var(--border) 0 1px, transparent 1px ${gridStep}px)`,
  }

  if (resources.length === 0) {
    return (
      <div
        className={cn(
          'text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm',
          className,
        )}
      >
        {labels.empty}
      </div>
    )
  }

  const nowX = now && now >= range.start && now < range.end ? geometry.x(now) : null

  return (
    <section aria-label={labels.region} className={cn('bg-card rounded-lg border', className)}>
      <ScrollArea className="w-full">
        <div
          style={{ width: `calc(${resourceWidth} + ${geometry.width}px)` }}
          className="relative text-sm"
        >
          <div className="bg-card sticky top-0 z-20 flex border-b">
            <div
              className="bg-card text-muted-foreground sticky left-0 z-10 flex shrink-0 items-end border-r px-3 py-1.5 text-xs font-medium"
              style={{ width: resourceWidth }}
            >
              {labels.resources}
            </div>
            <div className="flex" style={{ width: geometry.width }}>
              {geometry.days.map((day) => (
                <div
                  key={day.getTime()}
                  className="border-r last:border-r-0"
                  style={{ width: geometry.dayWidth }}
                >
                  <div className="truncate px-2 pt-1.5 text-xs font-medium">
                    {formatInZone(
                      day,
                      timeZone,
                      { weekday: 'short', day: 'numeric', month: 'short' },
                      locale,
                    )}
                  </div>
                  <div className="text-muted-foreground flex text-[11px]">
                    {hours.map((h) => (
                      <div key={h} className="truncate px-1 pb-1" style={{ width: hourWidth }}>
                        {String(h).padStart(2, '0')}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {grouped.map((group, gi) => (
            <div key={group.name ?? gi} role="group" aria-label={group.name}>
              {group.name && (
                <h3 className="bg-muted/60 text-muted-foreground sticky left-0 border-b px-3 py-1 text-xs font-medium">
                  {group.name}
                </h3>
              )}
              {group.resources.map((resource) => {
                const rowEvents = events.filter((e) => e.resourceId === resource.id && visible(e))
                const lanes = layoutLanes(rowEvents)
                const laneCount = Math.max(1, ...lanes.map((l) => l.lanes))
                const height = laneCount * laneHeight + 8
                return (
                  <div
                    key={resource.id}
                    className="flex border-b last:border-b-0"
                    role="group"
                    aria-label={resource.name}
                  >
                    <div
                      className="bg-card sticky left-0 z-10 flex shrink-0 items-center border-r px-3 font-medium"
                      style={{ width: resourceWidth, minHeight: height }}
                    >
                      <span className="truncate">{resource.name}</span>
                    </div>
                    <div
                      data-testid={`timeline-row-${resource.id}`}
                      data-resource-id={resource.id}
                      className={cn('relative', onSlotClick && 'cursor-pointer')}
                      style={{ width: geometry.width, height, ...gridBackground }}
                      onClick={
                        onSlotClick
                          ? (e) => {
                              if (e.target !== e.currentTarget) return
                              const rect = e.currentTarget.getBoundingClientRect()
                              onSlotClick(
                                resource.id,
                                geometry.time(e.clientX - rect.left, slotMinutes),
                              )
                            }
                          : undefined
                      }
                    >
                      {lanes.map(({ event, lane, lanes: total }) => {
                        const left = geometry.x(event.start)
                        const width = Math.max(geometry.x(event.end) - left, 4)
                        const conflict = conflictIds?.has(event.id) ?? false
                        const label =
                          `${event.title ?? ''}, ${time(event.start)} – ${time(event.end)}` +
                          (conflict ? `, ${labels.clash}` : '')
                        const color = event.color ?? 'primary'
                        const style: React.CSSProperties = {
                          left,
                          width,
                          top: 4 + (lane * (height - 8)) / total,
                          height: (height - 8) / total - 2,
                          backgroundColor: `color-mix(in oklab, var(--${color}) 16%, var(--card))`,
                          borderLeftColor: `var(--${color})`,
                        }
                        const content = renderEvent ? (
                          renderEvent(event, { conflict })
                        ) : (
                          <>
                            <span className="truncate font-medium">{event.title}</span>
                            {density !== 'compact' && (
                              <span className="text-muted-foreground truncate text-xs">
                                {time(event.start)} – {time(event.end)}
                              </span>
                            )}
                          </>
                        )
                        const classes = cn(
                          'absolute flex min-w-0 flex-col justify-center overflow-hidden rounded-md border border-l-4 px-1.5 text-left leading-tight',
                          'focus-visible:ring-ring/50 outline-none focus-visible:ring-[3px]',
                          conflict && 'ring-destructive ring-2',
                          eventClassName?.(event),
                        )
                        const extra = eventProps?.(event) ?? {}
                        return onEventClick ? (
                          <button
                            key={event.id}
                            type="button"
                            aria-label={label}
                            className={classes}
                            style={style}
                            onClick={() => onEventClick(event)}
                            {...extra}
                          >
                            {content}
                          </button>
                        ) : (
                          <div
                            key={event.id}
                            aria-label={label}
                            role="note"
                            className={classes}
                            style={style}
                            {...extra}
                          >
                            {content}
                          </div>
                        )
                      })}
                      {rowOverlay?.(resource, geometry)}
                      {nowX !== null && (
                        <div
                          aria-hidden
                          className="bg-destructive pointer-events-none absolute inset-y-0 w-px"
                          style={{ left: nowX }}
                        />
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </section>
  )
}
