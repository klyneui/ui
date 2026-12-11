import * as React from 'react'

import {
  DateRangePicker,
  lastDays,
  lastQuarter,
  today,
  type DateRange,
} from '@/components/date-range-picker'

const presets = [today(), lastDays(14, 'Last 2 weeks'), lastDays(90), lastQuarter()]

export default function DateRangePickerCustomDemo() {
  const [range, setRange] = React.useState<DateRange>()
  return (
    <DateRangePicker
      value={range}
      onValueChange={setRange}
      presets={presets}
      maxDays={92}
      disabledDays={{ dayOfWeek: [0, 6] }}
      weekStartsOn={1}
      placeholder="Any date"
      className="w-64"
    />
  )
}
