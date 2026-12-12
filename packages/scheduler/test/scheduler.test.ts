import { parseCsv } from '@verdeui/core'
import { readFixture, type FixtureName } from '@verdeui/fixtures'
import { describe, expect, it } from 'vitest'

import {
  addMinutes,
  eventsInRange,
  expandRecurrence,
  findConflicts,
  conflictsWith,
  formatInZone,
  freeSlots,
  fromZonedTime,
  isAvailable,
  layoutLanes,
  overlaps,
  snapTo,
  startOfDay,
  startOfWeek,
  toZonedParts,
  type Recurrence,
  type SchedulerEvent,
  type WeeklyHours,
} from '../src'

const table = (name: FixtureName) => {
  const t = parseCsv(readFixture(name))
  return t.rows.map((r) => Object.fromEntries(t.headers.map((h, i) => [h, r[i] ?? ''])))
}

const events: SchedulerEvent[] = table('schedulerEvents').map((r) => ({
  id: r.id!,
  resourceId: r.resourceId!,
  start: new Date(r.start!),
  end: new Date(r.end!),
}))

const d = (iso: string) => new Date(iso)

describe('time maths', () => {
  it('treats touching ranges as not overlapping', () => {
    expect(
      overlaps(
        d('2026-01-01T09:00Z'),
        d('2026-01-01T10:00Z'),
        d('2026-01-01T10:00Z'),
        d('2026-01-01T11:00Z'),
      ),
    ).toBe(false)
    expect(
      overlaps(
        d('2026-01-01T09:00Z'),
        d('2026-01-01T10:01Z'),
        d('2026-01-01T10:00Z'),
        d('2026-01-01T11:00Z'),
      ),
    ).toBe(true)
  })

  it('snaps to a step', () => {
    expect(snapTo(d('2026-01-01T09:07:00Z'), 15).toISOString()).toBe('2026-01-01T09:00:00.000Z')
    expect(snapTo(d('2026-01-01T09:08:00Z'), 15).toISOString()).toBe('2026-01-01T09:15:00.000Z')
    expect(snapTo(d('2026-01-01T09:01:00Z'), 15, 'ceil').toISOString()).toBe(
      '2026-01-01T09:15:00.000Z',
    )
  })

  it('finds the start of a day and a week in a time zone', () => {
    // 01:30 in London on 1 July is 00:30 UTC; the day started at 23:00 UTC the day before.
    expect(startOfDay(d('2026-07-01T00:30Z'), 'Europe/London').toISOString()).toBe(
      '2026-06-30T23:00:00.000Z',
    )
    expect(startOfWeek(d('2026-12-17T12:00Z'), { timeZone: 'UTC' }).toISOString()).toBe(
      '2026-12-14T00:00:00.000Z',
    )
    expect(
      startOfWeek(d('2026-12-17T12:00Z'), { timeZone: 'UTC', weekStartsOn: 0 }).toISOString(),
    ).toBe('2026-12-13T00:00:00.000Z')
  })
})

describe('time zones', () => {
  it('reads wall-clock parts in a zone', () => {
    expect(toZonedParts(d('2026-07-01T12:00Z'), 'Asia/Dhaka')).toMatchObject({
      year: 2026,
      month: 7,
      day: 1,
      hour: 18,
      minute: 0,
      weekday: 3,
    })
  })

  it('turns a wall-clock time into an instant, across DST', () => {
    expect(
      fromZonedTime(
        { year: 2026, month: 3, day: 30, hour: 9, minute: 0 },
        'Europe/London',
      ).toISOString(),
    ).toBe('2026-03-30T08:00:00.000Z')
    expect(
      fromZonedTime(
        { year: 2026, month: 3, day: 27, hour: 9, minute: 0 },
        'Europe/London',
      ).toISOString(),
    ).toBe('2026-03-27T09:00:00.000Z')
  })

  it('moves a time inside the spring gap forward', () => {
    // 01:30 on 29 March 2026 doesn't exist in London; it becomes 02:30 BST (01:30 UTC).
    expect(
      fromZonedTime(
        { year: 2026, month: 3, day: 29, hour: 1, minute: 30 },
        'Europe/London',
      ).toISOString(),
    ).toBe('2026-03-29T01:30:00.000Z')
  })

  it('formats in a zone', () => {
    expect(
      formatInZone(
        d('2026-07-01T12:00Z'),
        'Asia/Dhaka',
        { hour: '2-digit', minute: '2-digit', hour12: false },
        'en-GB',
      ),
    ).toBe('18:00')
  })
})

describe('recurrence', () => {
  it.each(table('schedulerDst'))('$case', (row) => {
    const recurrence: Recurrence = {
      freq: row.freq as Recurrence['freq'],
      interval: Number(row.interval),
      byWeekday: row.byWeekday ? row.byWeekday.split(';').map(Number) : undefined,
      count: Number(row.count),
    }
    const event: SchedulerEvent = {
      id: 'r',
      resourceId: 'x',
      start: d(row.start!),
      end: d(row.end!),
      recurrence,
      timeZone: row.timeZone,
    }
    const out = expandRecurrence(event, {
      start: d('2026-01-01T00:00Z'),
      end: d('2028-01-01T00:00Z'),
    })
    expect(out.map((o) => o.start.toISOString()).join('|')).toBe(row.expected)
    const length = d(row.end!).getTime() - d(row.start!).getTime()
    expect(out.every((o) => o.end.getTime() - o.start.getTime() === length)).toBe(true)
  })

  it('skips exception dates, stops at until, and names occurrences', () => {
    const event: SchedulerEvent = {
      id: 'standup',
      resourceId: 'x',
      start: d('2026-12-14T09:00Z'),
      end: d('2026-12-14T09:15Z'),
      timeZone: 'UTC',
      recurrence: { freq: 'daily', until: d('2026-12-18T23:59Z'), exceptions: ['2026-12-16'] },
    }
    const out = expandRecurrence(event, {
      start: d('2026-12-01T00:00Z'),
      end: d('2027-01-01T00:00Z'),
    })
    expect(out.map((o) => o.id)).toEqual([
      'standup@2026-12-14',
      'standup@2026-12-15',
      'standup@2026-12-17',
      'standup@2026-12-18',
    ])
    expect(out[0]!.occurrenceOf).toBe('standup')
  })

  it('only returns occurrences in the range, and the event itself when it does not repeat', () => {
    const event: SchedulerEvent = {
      id: 'x',
      resourceId: 'r',
      start: d('2026-12-14T09:00Z'),
      end: d('2026-12-14T10:00Z'),
      timeZone: 'UTC',
      recurrence: { freq: 'daily' },
    }
    const out = expandRecurrence(event, {
      start: d('2026-12-20T00:00Z'),
      end: d('2026-12-22T00:00Z'),
    })
    expect(out.map((o) => o.id)).toEqual(['x@2026-12-20', 'x@2026-12-21'])
    const single = { ...event, recurrence: undefined }
    expect(
      expandRecurrence(single, { start: d('2026-12-14T00:00Z'), end: d('2026-12-15T00:00Z') }),
    ).toEqual([single])
  })

  it('lists events in a range, expanding repeats', () => {
    const all = eventsInRange(events, {
      start: d('2026-12-15T00:00Z'),
      end: d('2026-12-16T00:00Z'),
    })
    expect(all.map((e) => e.id).sort()).toEqual(['a5', 'a6'])
  })
})

describe('conflicts', () => {
  it('finds overlapping events on the same resource only', () => {
    const pairs = findConflicts(events).map((c) => `${c.a.id}-${c.b.id}`)
    expect(pairs).toEqual(['a2-a3', 'a5-a6', 'b1-b2', 'b1-b3', 'b2-b3'])
  })

  it('lists what a new event would clash with', () => {
    const draft: SchedulerEvent = {
      id: 'new',
      resourceId: 'alice',
      start: d('2026-12-14T09:30Z'),
      end: d('2026-12-14T10:15Z'),
    }
    expect(conflictsWith(draft, events).map((e) => e.id)).toEqual(['a1', 'a2'])
    expect(conflictsWith({ ...events[0]! }, events).map((e) => e.id)).toEqual([])
  })
})

describe('layoutLanes', () => {
  it('puts overlapping events side by side and reuses free lanes', () => {
    const bob = events.filter((e) => e.resourceId === 'bob')
    const lanes = layoutLanes(bob)
    expect(lanes.map((l) => [l.event.id, l.lane, l.lanes])).toEqual([
      ['b1', 0, 3],
      ['b2', 1, 3],
      ['b3', 2, 3],
    ])
    const alice = layoutLanes(events.filter((e) => ['a1', 'a2'].includes(e.id)))
    expect(alice.map((l) => [l.lane, l.lanes])).toEqual([
      [0, 1],
      [0, 1],
    ])
  })
})

describe('availability and free slots', () => {
  const hours: WeeklyHours = {
    1: [
      { start: '09:00', end: '12:00' },
      { start: '13:00', end: '17:00' },
    ],
    2: [{ start: '09:00', end: '17:00' }],
  }

  it('checks a time against working hours and time off', () => {
    const tz = 'Europe/London'
    expect(
      isAvailable(d('2026-12-14T09:00Z'), d('2026-12-14T10:00Z'), { hours, timeZone: tz }),
    ).toBe(true)
    expect(
      isAvailable(d('2026-12-14T11:30Z'), d('2026-12-14T12:30Z'), { hours, timeZone: tz }),
    ).toBe(false)
    expect(
      isAvailable(d('2026-12-16T09:00Z'), d('2026-12-16T10:00Z'), { hours, timeZone: tz }),
    ).toBe(false)
    expect(
      isAvailable(d('2026-12-15T09:00Z'), d('2026-12-15T10:00Z'), {
        hours,
        timeZone: tz,
        timeOff: [{ start: d('2026-12-15T00:00Z'), end: d('2026-12-16T00:00Z'), reason: 'Leave' }],
      }),
    ).toBe(false)
  })

  it('lists free slots around busy events, with a buffer', () => {
    const slots = freeSlots({
      range: { start: d('2026-12-14T00:00Z'), end: d('2026-12-15T00:00Z') },
      duration: 60,
      step: 30,
      hours,
      timeZone: 'UTC',
      events: [
        { id: 'busy', resourceId: 'x', start: d('2026-12-14T10:00Z'), end: d('2026-12-14T11:00Z') },
      ],
      buffer: 15,
    })
    expect(slots.map((s) => s.start.toISOString().slice(11, 16))).toEqual([
      '13:00',
      '13:30',
      '14:00',
      '14:30',
      '15:00',
      '15:30',
      '16:00',
    ])
  })

  it('never offers slots in the past', () => {
    const slots = freeSlots({
      range: { start: d('2026-12-15T00:00Z'), end: d('2026-12-16T00:00Z') },
      duration: 60,
      step: 60,
      hours,
      timeZone: 'UTC',
      notBefore: d('2026-12-15T14:20Z'),
    })
    expect(slots.map((s) => s.start.toISOString().slice(11, 16))).toEqual(['15:00', '16:00'])
  })

  it('adds minutes across a DST change by real time', () => {
    expect(addMinutes(d('2026-03-29T00:30Z'), 60).toISOString()).toBe('2026-03-29T01:30:00.000Z')
  })
})
