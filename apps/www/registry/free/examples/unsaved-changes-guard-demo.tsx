import { useState } from 'react'

import { UnsavedChangesDialog } from '@/components/unsaved-changes-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes'

export default function UnsavedChangesGuardDemo() {
  const [name, setName] = useState('')
  const [saved, setSaved] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [left, setLeft] = useState(false)
  const dirty = name !== saved

  useUnsavedChanges(dirty)

  function goElsewhere() {
    if (dirty) setConfirming(true)
    else setLeft(true)
  }

  if (left) {
    return (
      <div className="space-y-3 text-sm">
        <p>You are on another page.</p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setLeft(false)
            setName(saved)
          }}
        >
          Back to the form
        </Button>
      </div>
    )
  }

  return (
    <form
      className="w-full max-w-sm space-y-3"
      onSubmit={(event) => {
        event.preventDefault()
        setSaved(name)
      }}
    >
      <label className="block space-y-1.5 text-sm font-medium">
        Project name
        <Input value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <p className="text-muted-foreground text-xs" aria-live="polite">
        {dirty ? 'Unsaved changes' : 'All changes saved'}
      </p>
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={!dirty}>
          Save
        </Button>
        <button
          type="button"
          className="text-muted-foreground hover:text-foreground text-sm underline underline-offset-4"
          onClick={goElsewhere}
        >
          Go to another page
        </button>
      </div>
      <UnsavedChangesDialog
        open={confirming}
        onStay={() => setConfirming(false)}
        onLeave={() => {
          setConfirming(false)
          setLeft(true)
        }}
      />
    </form>
  )
}
