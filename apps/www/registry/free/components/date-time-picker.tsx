'use client'

import * as React from 'react'
import { cn } from 'cn'
import { CalendarClockIcon, CheckIcon, ChevronsUpDownIcon } from 'lucide-react'

import { NumberInput } from '@/components/number-input'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

/** A wall-clock time in some time zone. `month` is 1–12. */
export interface ZonedTime {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second?: number
}

const partsFormats = new Map<string, Intl.DateTimeFormat>()
function partsFormat(timeZone: string) {
  let format = partsFormats.get(timeZone)
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
    partsFormats.set(timeZone, format)
  }
  return format
}

/** The wall-clock time an instant shows in a time zone. */
export function dateToZonedTime(date: Date, timeZone: string): Required<ZonedTime> {
  const parts: Record<string, number> = {}
  for (const part of partsFormat(timeZone).formatToParts(date)) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value)
  }
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour % 24,
    minute: parts.minute,
    second: parts.second,
  }
}

const asUtc = (t: ZonedTime) =>
  Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second ?? 0)

/**
 * The instant at which a time zone shows this wall-clock time. A time that doesn't exist (the hour
 * skipped when clocks go forward) moves forward by the gap; a repeated hour picks the first one.
 */
export function zonedTimeToDate(time: ZonedTime, timeZone: string): Date {
  const wanted = asUtc(time)
  const offsetAt = (instant: number) =>
    asUtc(dateToZonedTime(new Date(instant), timeZone)) - instant
  const shows = (instant: number) => asUtc(dateToZonedTime(new Date(instant), timeZone)) === wanted
  const first = wanted - offsetAt(wanted)
  const second = wanted - offsetAt(first)
  if (shows(first) && shows(second)) return new Date(Math.min(first, second))
  if (shows(first)) return new Date(first)
  if (shows(second)) return new Date(second)
  // In a gap neither guess shows the wanted time; the later one is the time moved forward.
  return new Date(Math.max(first, second))
}

export interface DateTimePreset {
  label: string
  /** Gets the current time and the picker's time zone. */
  value: (now: Date, timeZone: string) => Date
}

/** Now, in one hour, and tomorrow at 9:00 in the picker's time zone. */
export const defaultDateTimePresets: DateTimePreset[] = [
  { label: 'Now', value: (now) => now },
  { label: 'In 1 hour', value: (now) => new Date(now.getTime() + 3_600_000) },
  {
    label: 'Tomorrow 9:00',
    value: (now, timeZone) => {
      const today = dateToZonedTime(now, timeZone)
      const tomorrow = new Date(Date.UTC(today.year, today.month - 1, today.day + 1))
      return zonedTimeToDate(
        {
          year: tomorrow.getUTCFullYear(),
          month: tomorrow.getUTCMonth() + 1,
          day: tomorrow.getUTCDate(),
          hour: 9,
          minute: 0,
        },
        timeZone,
      )
    },
  },
]

export interface DateTimePickerLabels {
  placeholder: string
  hours: string
  minutes: string
  seconds: string
  am: string
  pm: string
  timeZone: string
  searchTimeZone: string
  noTimeZone: string
  clear: string
  done: string
}

export const defaultDateTimePickerLabels: DateTimePickerLabels = {
  placeholder: 'Pick a date and time',
  hours: 'Hours',
  minutes: 'Minutes',
  seconds: 'Seconds',
  am: 'AM',
  pm: 'PM',
  timeZone: 'Time zone',
  searchTimeZone: 'Search time zones…',
  noTimeZone: 'No time zone found.',
  clear: 'Clear',
  done: 'Done',
}

/** A short list shown when `showTimeZone` is on and no `timeZones` are given; the local zone is added. */
export const commonTimeZones = [
  'UTC',
  'America/Los_Angeles',
  'America/Denver',
  'America/Chicago',
  'America/New_York',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Berlin',
  'Africa/Lagos',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Dhaka',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
]

export interface DateTimePickerProps {
  value?: Date
  defaultValue?: Date
  onValueChange?: (value: Date | undefined) => void
  /** The zone the date and time are picked in. Default: the browser's. */
  timeZone?: string
  defaultTimeZone?: string
  onTimeZoneChange?: (timeZone: string) => void
  /** Show the time zone in the text and a zone picker in the panel. */
  showTimeZone?: boolean
  /** Zones offered by the zone picker, or 'all' for every zone the browser knows. */
  timeZones?: string[] | 'all'
  /** Default: from the locale. */
  hourCycle?: 12 | 24
  /** Minute field step. Default 5. */
  minuteStep?: number
  showSeconds?: boolean
  /** Time used when a day is picked with no time yet, "HH:mm". Default '09:00'. */
  defaultTime?: string
  minDate?: Date
  maxDate?: Date
  presets?: DateTimePreset[]
  /** Show a Clear button. */
  clearable?: boolean
  locale?: string
  /** Render the panel in place, without a button and popover. */
  inline?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  disabled?: boolean
  align?: 'start' | 'center' | 'end'
  /** Replaces the button text for a value. */
  formatValue?: (value: Date, timeZone: string, locale: string | undefined) => React.ReactNode
  labels?: Partial<DateTimePickerLabels>
  className?: string
  contentClassName?: string
  id?: string
  'aria-label'?: string
}

const formats = new Map<string, Intl.DateTimeFormat>()
function dateFormat(locale: string | undefined, options: Intl.DateTimeFormatOptions) {
  const key = `${locale ?? ''}|${JSON.stringify(options)}`
  let format = formats.get(key)
  if (!format) {
    format = new Intl.DateTimeFormat(locale, options)
    formats.set(key, format)
  }
  return format
}

function zoneName(timeZone: string, at: Date, locale?: string) {
  if (timeZone === 'UTC' || timeZone === 'Etc/UTC') return 'UTC'
  const part = dateFormat(locale, { timeZone, timeZoneName: 'shortOffset' })
    .formatToParts(at)
    .find((p) => p.type === 'timeZoneName')
  return part?.value ?? timeZone
}

const cityOf = (timeZone: string) => {
  const parts = timeZone.split('/')
  const city = parts[parts.length - 1].replace(/_/g, ' ')
  return parts.length > 1 ? `${city} (${parts.slice(0, -1).join('/').replace(/_/g, ' ')})` : city
}

function localeHourCycle(locale: string | undefined): 12 | 24 {
  const cycle = dateFormat(locale, { hour: 'numeric' }).resolvedOptions().hourCycle
  return cycle === 'h11' || cycle === 'h12' ? 12 : 24
}

const noSubscribe = () => () => {}

/** Pick a date and a time, optionally in a chosen time zone. The value is an instant (`Date`). */
export function DateTimePicker(props: DateTimePickerProps) {
  const {
    value: valueProp,
    defaultValue,
    onValueChange,
    timeZone: zoneProp,
    defaultTimeZone,
    onTimeZoneChange,
    showTimeZone = false,
    timeZones,
    hourCycle: hourCycleProp,
    minuteStep = 5,
    showSeconds = false,
    defaultTime = '09:00',
    minDate,
    maxDate,
    presets,
    clearable = false,
    locale,
    inline = false,
    open: openProp,
    onOpenChange,
    disabled,
    align = 'start',
    formatValue,
    labels: labelsProp,
    className,
    contentClassName,
    id,
    'aria-label': ariaLabel,
  } = props
  const labels = { ...defaultDateTimePickerLabels, ...labelsProp }
  const hydrated = React.useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  )

  const [valueState, setValueState] = React.useState(defaultValue)
  // `value={undefined}` means controlled and empty, so a cleared value stays cleared.
  const controlled = 'value' in props
  const value = controlled ? valueProp : valueState
  const [zoneState, setZoneState] = React.useState(defaultTimeZone)
  const localZone = hydrated ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC'
  const zone = zoneProp ?? zoneState ?? localZone
  const [openState, setOpenState] = React.useState(false)
  const open = openProp ?? openState
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setOpenState(next)
    onOpenChange?.(next)
  }

  const hourCycle = hourCycleProp ?? localeHourCycle(locale)
  const now = new Date()
  const wall = value ? dateToZonedTime(value, zone) : undefined
  const today = dateToZonedTime(now, zone)
  const [defaultHour, defaultMinute] = defaultTime.split(':').map(Number)

  function commit(next: Date | undefined) {
    if (!controlled) setValueState(next)
    onValueChange?.(next)
  }

  function clampDate(d: Date) {
    if (minDate && d < minDate) return minDate
    if (maxDate && d > maxDate) return maxDate
    return d
  }

  /** Changes part of the wall-clock time, starting from the value or today at defaultTime. */
  function change(patch: Partial<ZonedTime>) {
    const base: ZonedTime = wall ?? {
      ...today,
      hour: defaultHour || 0,
      minute: defaultMinute || 0,
      second: 0,
    }
    commit(clampDate(zonedTimeToDate({ ...base, ...patch }, zone)))
  }

  function changeZone(next: string) {
    if (zoneProp === undefined) setZoneState(next)
    onTimeZoneChange?.(next)
    // The same wall-clock time, now in the new zone.
    if (wall) commit(clampDate(zonedTimeToDate(wall, next)))
  }

  const dayOf = (t: ZonedTime) => new Date(t.year, t.month - 1, t.day)
  const selectedDay = wall ? dayOf(wall) : undefined
  const [month, setMonth] = React.useState<Date>(() => selectedDay ?? dayOf(today))
  const disabledDays = [
    ...(minDate ? [{ before: dayOf(dateToZonedTime(minDate, zone)) }] : []),
    ...(maxDate ? [{ after: dayOf(dateToZonedTime(maxDate, zone)) }] : []),
  ]

  const pm = (wall?.hour ?? defaultHour) >= 12
  const hour12 = (((wall?.hour ?? defaultHour) + 11) % 12) + 1

  const zoneList =
    timeZones === 'all'
      ? Intl.supportedValuesOf('timeZone')
      : [...new Set([...(timeZones ?? commonTimeZones), ...(timeZones ? [] : [localZone])])]
  const [zoneOpen, setZoneOpen] = React.useState(false)

  const twoDigits = { minimumIntegerDigits: 2, useGrouping: false }
  const timeField = (
    <div className="flex flex-wrap items-center gap-2">
      <NumberInput
        aria-label={labels.hours}
        value={wall ? (hourCycle === 12 ? hour12 : wall.hour) : null}
        onValueChange={(h) => {
          if (h === null) return
          change({ hour: hourCycle === 12 ? (h % 12) + (pm ? 12 : 0) : h })
        }}
        min={hourCycle === 12 ? 1 : 0}
        max={hourCycle === 12 ? 12 : 23}
        stepper="none"
        size="sm"
        locale={locale}
        format={twoDigits}
        allowEmpty={false}
        className="w-12"
        inputClassName="text-center px-1"
      />
      <span aria-hidden="true" className="text-muted-foreground">
        :
      </span>
      <NumberInput
        aria-label={labels.minutes}
        value={wall?.minute ?? null}
        onValueChange={(m) => m !== null && change({ minute: m })}
        min={0}
        max={59}
        step={minuteStep}
        largeStep={15}
        stepper="none"
        size="sm"
        locale={locale}
        format={twoDigits}
        allowEmpty={false}
        className="w-12"
        inputClassName="text-center px-1"
      />
      {showSeconds && (
        <>
          <span aria-hidden="true" className="text-muted-foreground">
            :
          </span>
          <NumberInput
            aria-label={labels.seconds}
            value={wall?.second ?? null}
            onValueChange={(s) => s !== null && change({ second: s })}
            min={0}
            max={59}
            stepper="none"
            size="sm"
            locale={locale}
            format={twoDigits}
            allowEmpty={false}
            className="w-12"
            inputClassName="text-center px-1"
          />
        </>
      )}
      {hourCycle === 12 && (
        <div className="flex rounded-md border p-0.5" role="group">
          {([false, true] as const).map((isPm) => (
            <Button
              key={String(isPm)}
              type="button"
              size="sm"
              variant={pm === isPm ? 'secondary' : 'ghost'}
              aria-pressed={pm === isPm}
              className="h-7 px-2"
              onClick={() => {
                if (pm === isPm) return
                change({ hour: (hour12 % 12) + (isPm ? 12 : 0) })
              }}
            >
              {isPm ? labels.pm : labels.am}
            </Button>
          ))}
        </div>
      )}
    </div>
  )

  const zonePicker = showTimeZone && (
    <Popover open={zoneOpen} onOpenChange={setZoneOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          role="combobox"
          aria-expanded={zoneOpen}
          aria-label={labels.timeZone}
          className="w-full justify-between font-normal"
        >
          <span className="truncate">
            {cityOf(zone)} · {zoneName(zone, value ?? now, locale)}
          </span>
          <ChevronsUpDownIcon aria-hidden="true" className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="start">
        <Command>
          <CommandInput placeholder={labels.searchTimeZone} />
          <CommandList>
            <CommandEmpty>{labels.noTimeZone}</CommandEmpty>
            <CommandGroup>
              {zoneList.map((z) => (
                <CommandItem
                  key={z}
                  value={`${z} ${cityOf(z)}`}
                  onSelect={() => {
                    changeZone(z)
                    setZoneOpen(false)
                  }}
                >
                  <CheckIcon
                    aria-hidden="true"
                    className={cn('size-4', z === zone ? 'opacity-100' : 'opacity-0')}
                  />
                  <span className="truncate">{cityOf(z)}</span>
                  <span className="text-muted-foreground ms-auto text-xs">
                    {zoneName(z, value ?? now, locale)}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )

  const panel = (
    <div className={cn('flex flex-col sm:flex-row', contentClassName)}>
      {presets && presets.length > 0 && (
        <div className="flex flex-row flex-wrap gap-1 border-b p-2 sm:flex-col sm:border-e sm:border-b-0">
          {presets.map((preset) => (
            <Button
              key={preset.label}
              type="button"
              variant="ghost"
              size="sm"
              className="justify-start"
              onClick={() => {
                const next = clampDate(preset.value(new Date(), zone))
                commit(next)
                const t = dateToZonedTime(next, zone)
                setMonth(dayOf(t))
              }}
            >
              {preset.label}
            </Button>
          ))}
        </div>
      )}
      <div className="flex flex-col">
        <Calendar
          mode="single"
          selected={selectedDay}
          onSelect={(_, day) =>
            change({ year: day.getFullYear(), month: day.getMonth() + 1, day: day.getDate() })
          }
          month={month}
          onMonthChange={setMonth}
          disabled={disabledDays}
          formatters={{
            formatCaption: (m) => dateFormat(locale, { month: 'long', year: 'numeric' }).format(m),
            formatWeekdayName: (w) => dateFormat(locale, { weekday: 'short' }).format(w),
          }}
          labels={{
            labelDayButton: (d) => dateFormat(locale, { dateStyle: 'full' }).format(d),
            labelWeekday: (w) => dateFormat(locale, { weekday: 'long' }).format(w),
            labelGrid: (m) => dateFormat(locale, { month: 'long', year: 'numeric' }).format(m),
          }}
        />
        <div className="flex flex-col gap-2 border-t p-3">
          {timeField}
          {zonePicker}
        </div>
        {(clearable || !inline) && (
          <div className="flex items-center justify-end gap-2 border-t p-3">
            {clearable && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!value}
                onClick={() => commit(undefined)}
              >
                {labels.clear}
              </Button>
            )}
            {!inline && (
              <Button type="button" size="sm" onClick={() => setOpen(false)}>
                {labels.done}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )

  if (inline) {
    return (
      <div data-slot="date-time-picker" className={cn('w-fit rounded-md border', className)}>
        {panel}
      </div>
    )
  }

  const text = value
    ? formatValue && hydrated
      ? formatValue(value, zone, locale)
      : `${dateFormat(locale ?? (hydrated ? undefined : 'en-US'), {
          dateStyle: 'medium',
          timeStyle: showSeconds ? 'medium' : 'short',
          hourCycle: hourCycle === 12 ? 'h12' : 'h23',
          timeZone: zone,
        }).format(value)}${showTimeZone ? ` ${zoneName(zone, value, locale)}` : ''}`
    : labels.placeholder

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          disabled={disabled}
          aria-label={ariaLabel}
          data-slot="date-time-picker"
          className={cn('justify-start font-normal', !value && 'text-muted-foreground', className)}
        >
          <CalendarClockIcon aria-hidden="true" className="text-muted-foreground" />
          <span className="truncate">{text}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align={align} className="w-auto p-0">
        {panel}
      </PopoverContent>
    </Popover>
  )
}
