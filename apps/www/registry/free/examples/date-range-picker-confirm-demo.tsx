import * as React from 'react'

import { DateRangePicker, type DateRange } from '@/components/date-range-picker'

export default function DateRangePickerConfirmDemo() {
  const [range, setRange] = React.useState<DateRange>()
  return (
    <DateRangePicker value={range} onValueChange={setRange} confirm clearable className="w-64" />
  )
}
