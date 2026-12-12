'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import * as React from 'react'

import { SchedulerTimeline } from '@/components/scheduler-timeline'
import { Button } from '@/components/ui/button'
import { useScheduler } from '@/hooks/use-scheduler'
import { startOfWeek, type Resource, type SchedulerEvent } from '@/lib/scheduler'

const resources: Resource[] = [
  { id: 'amara', name: 'Amara', group: 'Front desk' },
  { id: 'tomas', name: 'Tomás', group: 'Front desk' },
  { id: 'jun', name: 'Jun', group: 'Kitchen' },
  { id: 'priya', name: 'Priya', group: 'Kitchen' },
]

function makeEvents(): SchedulerEvent[] {
  const monday = startOfWeek(new Date())
  const at = (day: number, hour: number) =>
    new Date(monday.getTime() + (day * 24 + hour) * 3_600_000)
  return [
    {
      id: 'standup',
      resourceId: 'amara',
      title: 'Briefing',
      start: at(0, 8),
      end: at(0, 8.5),
      recurrence: { freq: 'weekly', byWeekday: [1, 2, 3, 4, 5] },
      color: 'chart-2',
    },
    { id: 'a1', resourceId: 'amara', title: 'Early shift', start: at(0, 9), end: at(0, 15) },
    { id: 't1', resourceId: 'tomas', title: 'Late shift', start: at(0, 13), end: at(0, 20) },
    {
      id: 't2',
      resourceId: 'tomas',
      title: 'Training',
      start: at(0, 15),
      end: at(0, 17),
      color: 'chart-4',
    },
    {
      id: 'j1',
      resourceId: 'jun',
      title: 'Prep',
      start: at(1, 7),
      end: at(1, 12),
      color: 'chart-3',
    },
    { id: 'p1', resourceId: 'priya', title: 'Service', start: at(2, 11), end: at(2, 19) },
  ]
}

export default function SchedulerTimelineDemo() {
  const [events] = React.useState(makeEvents)
  const scheduler = useScheduler({
    resources,
    defaultEvents: events,
    defaultView: 'day',
    // The demo shifts start on Monday, so open there.
    defaultDate: new Date(startOfWeek(new Date()).getTime() + 12 * 3_600_000),
  })
  return (
    <div className="w-full space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Previous" onClick={scheduler.previous}>
          <ChevronLeft />
        </Button>
        <Button variant="outline" size="sm" onClick={scheduler.today}>
          Today
        </Button>
        <Button variant="outline" size="icon" aria-label="Next" onClick={scheduler.next}>
          <ChevronRight />
        </Button>
        <span className="text-sm font-medium">{scheduler.title}</span>
        <div className="ml-auto flex gap-1">
          {(['day', 'week'] as const).map((v) => (
            <Button
              key={v}
              size="sm"
              variant={scheduler.view === v ? 'secondary' : 'ghost'}
              onClick={() => scheduler.setView(v)}
            >
              {v === 'day' ? 'Day' : 'Week'}
            </Button>
          ))}
        </div>
      </div>
      <SchedulerTimeline
        resources={scheduler.resources}
        events={scheduler.events}
        range={scheduler.range}
        timeZone={scheduler.timeZone}
        conflictIds={scheduler.conflictIds}
        dayStart={7}
        dayEnd={21}
        hourWidth={scheduler.view === 'day' ? 56 : 24}
        density={scheduler.view === 'day' ? 'default' : 'compact'}
        groupBy="group"
      />
    </div>
  )
}
