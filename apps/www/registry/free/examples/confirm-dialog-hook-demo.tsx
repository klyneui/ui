import * as React from 'react'

import { useConfirm } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export default function ConfirmDialogHookDemo() {
  const [confirm, dialog] = useConfirm()
  const [log, setLog] = React.useState('Nothing yet.')

  async function discard() {
    const ok = await confirm({
      title: 'Discard your changes?',
      description: 'You edited 3 cells since the last save.',
      confirmLabel: 'Discard',
      variant: 'destructive',
      size: 'sm',
    })
    setLog(ok ? 'Changes discarded.' : 'Kept editing.')
  }

  async function publish() {
    const ok = await confirm({
      title: 'Publish to 1,240 customers?',
      confirmLabel: 'Publish',
      onConfirm: async () => {
        await wait(1000)
        if (Math.random() < 0.5) throw new Error('The server is busy. Try again.')
      },
    })
    setLog(ok ? 'Published.' : 'Not published.')
  }

  return (
    <div className="flex flex-col items-start gap-3 text-sm">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={discard}>
          Discard changes
        </Button>
        <Button variant="outline" onClick={publish}>
          Publish (fails half the time)
        </Button>
      </div>
      <p className="text-muted-foreground" aria-live="polite">
        {log}
      </p>
      {dialog}
    </div>
  )
}
