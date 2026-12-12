import { overlaps } from './time'
import type { SchedulerEvent } from './types'

export interface Conflict<E extends SchedulerEvent = SchedulerEvent> {
  resourceId: string
  /** The earlier of the two. */
  a: E
  b: E
}

const hasLength = (e: SchedulerEvent) => e.end.getTime() > e.start.getTime()
const byStart = (a: SchedulerEvent, b: SchedulerEvent) =>
  a.start.getTime() - b.start.getTime() || b.end.getTime() - a.end.getTime()

/** Every pair of events on the same resource that share time. Events that only touch don't clash. */
export function findConflicts<E extends SchedulerEvent>(events: readonly E[]): Conflict<E>[] {
  const byResource = new Map<string, E[]>()
  for (const e of events) {
    if (!hasLength(e)) continue
    const list = byResource.get(e.resourceId)
    if (list) list.push(e)
    else byResource.set(e.resourceId, [e])
  }
  const out: Conflict<E>[] = []
  for (const [resourceId, list] of byResource) {
    list.sort(byStart)
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length && list[j]!.start < list[i]!.end; j++) {
        if (overlaps(list[i]!.start, list[i]!.end, list[j]!.start, list[j]!.end))
          out.push({ resourceId, a: list[i]!, b: list[j]! })
      }
    }
  }
  return out
}

/** The events a new or moved event would clash with on its resource (itself excluded). */
export function conflictsWith<E extends SchedulerEvent>(
  event: SchedulerEvent,
  events: readonly E[],
): E[] {
  if (!hasLength(event)) return []
  return events
    .filter(
      (e) =>
        e.id !== event.id &&
        e.resourceId === event.resourceId &&
        hasLength(e) &&
        overlaps(event.start, event.end, e.start, e.end),
    )
    .sort(byStart)
}

export interface LaneLayout<E extends SchedulerEvent = SchedulerEvent> {
  event: E
  /** 0-based lane within its cluster of overlapping events. */
  lane: number
  /** How many lanes its cluster needs, for sizing. */
  lanes: number
}

/** Places overlapping events side by side (for drawing), reusing a lane once it is free. */
export function layoutLanes<E extends SchedulerEvent>(events: readonly E[]): LaneLayout<E>[] {
  const sorted = [...events].sort(byStart)
  const out: LaneLayout<E>[] = []
  let cluster: LaneLayout<E>[] = []
  let laneEnds: number[] = []
  let clusterEnd = -Infinity
  const close = () => {
    for (const item of cluster) item.lanes = laneEnds.length
    cluster = []
    laneEnds = []
  }
  for (const event of sorted) {
    const start = event.start.getTime()
    if (start >= clusterEnd) close()
    let lane = laneEnds.findIndex((end) => end <= start)
    if (lane < 0) lane = laneEnds.length
    laneEnds[lane] = Math.max(event.end.getTime(), start)
    clusterEnd = Math.max(clusterEnd, event.end.getTime())
    const item = { event, lane, lanes: 0 }
    cluster.push(item)
    out.push(item)
  }
  close()
  return out
}
