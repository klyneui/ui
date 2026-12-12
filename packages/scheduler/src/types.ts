/** A booking, shift or other block of time on one resource. */
export interface SchedulerEvent {
  id: string
  resourceId: string
  start: Date
  end: Date
  title?: string
  /** A theme colour name for the event, such as 'primary' or 'chart-2'. */
  color?: string
  /** The time zone the event repeats in, so 09:00 stays 09:00 across DST. Default: the viewer's. */
  timeZone?: string
  recurrence?: Recurrence
  /** Set on occurrences made by `expandRecurrence`: the id of the repeating event. */
  occurrenceOf?: string
}

/** A person, room or piece of equipment that events are booked on. */
export interface Resource {
  id: string
  name: string
  /** Optional heading to group resources under, such as a team or a floor. */
  group?: string
  timeZone?: string
  hours?: WeeklyHours
}

export interface Recurrence {
  freq: 'daily' | 'weekly' | 'monthly'
  /** Every n days, weeks or months. Default 1. */
  interval?: number
  /** For weekly: days of the week, 0 = Sunday … 6 = Saturday. Default: the start's weekday. */
  byWeekday?: number[]
  /** Last possible start (inclusive). */
  until?: Date
  /** Total number of occurrences, counted from the first. */
  count?: number
  /** Dates to skip, as YYYY-MM-DD in the event's time zone. */
  exceptions?: string[]
}

export interface TimeRange {
  start: Date
  end: Date
}

/** Opening or working hours as `HH:MM` pairs, by weekday (0 = Sunday … 6 = Saturday). */
export type WeeklyHours = Partial<Record<number, { start: string; end: string }[]>>

export interface TimeOff extends TimeRange {
  /** Leave the resource out to block everyone, such as a public holiday. */
  resourceId?: string
  reason?: string
}
