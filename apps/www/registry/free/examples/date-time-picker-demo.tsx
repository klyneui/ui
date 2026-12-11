import * as React from 'react'

import { DateTimePicker, defaultDateTimePresets } from '@/components/date-time-picker'

export default function DateTimePickerDemo() {
  const [value, setValue] = React.useState<Date>()
  return (
    <DateTimePicker
      value={value}
      onValueChange={setValue}
      presets={defaultDateTimePresets}
      clearable
      className="w-72"
    />
  )
}
