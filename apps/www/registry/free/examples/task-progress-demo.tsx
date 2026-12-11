import * as React from 'react'

import { TaskProgress, type TaskStatus } from '@/components/task-progress'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'

const TOTAL = 5000
const noun = { one: 'row', other: 'rows' }
const verb = { running: 'Saving', done: 'Saved' }

export default function TaskProgressDemo() {
  const [status, setStatus] = React.useState<TaskStatus | 'idle'>('idle')
  const [done, setDone] = React.useState(0)
  const [failSome, setFailSome] = React.useState(false)
  const timer = React.useRef<ReturnType<typeof setInterval>>(undefined)

  React.useEffect(() => () => clearInterval(timer.current), [])

  function start() {
    clearInterval(timer.current)
    setDone(0)
    setStatus('running')
    let current = 0
    timer.current = setInterval(() => {
      current = Math.min(TOTAL, current + 250)
      setDone(current)
      if (current === TOTAL) {
        clearInterval(timer.current)
        if (failSome) {
          setDone(TOTAL - 188)
          setStatus('partial')
        } else setStatus('done')
      }
    }, 100)
  }

  function cancel() {
    clearInterval(timer.current)
    setStatus('cancelled')
  }

  return (
    <div className="flex w-full max-w-md flex-col gap-4">
      {status === 'idle' ? (
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Button type="button" onClick={start}>
            Start import
          </Button>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={failSome} onCheckedChange={(v) => setFailSome(v === true)} />
            Fail some rows
          </label>
        </div>
      ) : (
        <TaskProgress
          status={status}
          done={done}
          total={TOTAL}
          noun={noun}
          verb={verb}
          onCancel={cancel}
          // Finished summaries are narrower than the bar: centre them in the demo column.
          className={status === 'running' ? undefined : 'mx-auto w-fit max-w-full'}
          issues={
            status === 'partial'
              ? [
                  { message: 'Email is invalid', count: 120 },
                  { message: 'Duplicate SKU', count: 68 },
                ]
              : undefined
          }
          actions={
            <>
              <Button type="button" size="sm" onClick={start}>
                Run again
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setStatus('idle')}>
                Close
              </Button>
            </>
          }
        />
      )}
    </div>
  )
}
