import * as React from 'react'

import { Stepper } from '@/components/stepper'
import { Button } from '@/components/ui/button'

const steps = [
  { id: 'upload', label: 'Upload' },
  { id: 'map', label: 'Match columns' },
  { id: 'review', label: 'Review' },
  { id: 'import', label: 'Import' },
]

export default function StepperDemo() {
  const [index, setIndex] = React.useState(0)
  const complete = index === steps.length
  return (
    <div className="flex w-fit max-w-full flex-col items-start gap-4">
      <Stepper
        steps={steps}
        current={steps[Math.min(index, steps.length - 1)].id}
        complete={complete}
        aria-label="Import progress"
      />
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={index === 0}
          onClick={() => setIndex(index - 1)}
        >
          Back
        </Button>
        <Button size="sm" disabled={complete} onClick={() => setIndex(index + 1)}>
          {index === steps.length - 1 ? 'Finish' : 'Next'}
        </Button>
      </div>
    </div>
  )
}
