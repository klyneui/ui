import * as React from 'react'

import { NumberInput } from '@/components/number-input'

export default function NumberInputDemo() {
  const [seats, setSeats] = React.useState<number | null>(5)
  return (
    <div className="flex w-56 flex-col gap-2 text-sm">
      <label htmlFor="seats" className="font-medium">
        Seats
      </label>
      <NumberInput id="seats" value={seats} onValueChange={setSeats} min={1} max={500} />
      <p className="text-muted-foreground text-xs">
        Arrow keys step by 1, Shift or Page Up/Down by 10. Hold + or − to repeat.
      </p>
    </div>
  )
}
