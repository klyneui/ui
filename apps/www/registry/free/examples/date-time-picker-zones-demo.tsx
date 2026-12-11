import * as React from 'react'

import { DateTimePicker } from '@/components/date-time-picker'

export default function DateTimePickerZonesDemo() {
  const [value, setValue] = React.useState<Date>()
  const [timeZone, setTimeZone] = React.useState('Asia/Tokyo')
  return (
    <div className="flex flex-col items-start gap-6 text-sm lg:flex-row">
      <div className="flex flex-col gap-2">
        <span className="text-muted-foreground text-xs">Time zone, 24-hour, 15-minute steps</span>
        <DateTimePicker
          value={value}
          onValueChange={setValue}
          timeZone={timeZone}
          onTimeZoneChange={setTimeZone}
          showTimeZone
          hourCycle={24}
          minuteStep={15}
          className="w-80"
        />
        <span className="text-muted-foreground text-xs">
          Stored as {value ? value.toISOString() : '—'}
        </span>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-muted-foreground text-xs">Inline, with seconds</span>
        <DateTimePicker inline showSeconds hourCycle={24} clearable />
      </div>
    </div>
  )
}
