import * as React from 'react'

import { DateRangePicker, type DateRange } from '@/components/date-range-picker'

export default function DateRangePickerSelectDemo() {
  const [range, setRange] = React.useState<DateRange>()
  return (
    <DateRangePicker
      value={range}
      onValueChange={setRange}
      presetsLayout="select"
      months={1}
      className="w-64"
    />
  )
}
