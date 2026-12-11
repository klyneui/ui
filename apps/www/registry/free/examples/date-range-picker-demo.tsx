import * as React from 'react'

import { DateRangePicker, type DateRange } from '@/components/date-range-picker'

export default function DateRangePickerDemo() {
  const [range, setRange] = React.useState<DateRange>()
  return (
    <div className="flex flex-col items-start gap-3 text-sm">
      <DateRangePicker value={range} onValueChange={setRange} className="w-64" />
      <p className="text-muted-foreground">
        {range?.from && range.to
          ? `${range.from.toLocaleDateString()} – ${range.to.toLocaleDateString()}`
          : 'No range picked'}
      </p>
    </div>
  )
}
