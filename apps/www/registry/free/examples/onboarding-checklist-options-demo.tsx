'use client'

import * as React from 'react'

import { Button } from '@/components/ui/button'
import { OnboardingChecklist, type OnboardingStep } from '@/components/onboarding-checklist'

const steps: OnboardingStep[] = [
  { id: 'profile', title: 'Complete your profile', done: true },
  { id: 'connect', title: 'Connect a data source', done: true },
  {
    id: 'rules',
    title: 'Add validation rules',
    done: false,
    action: { label: 'Add rules', href: '#rules' },
  },
  { id: 'review', title: 'Review your first import', done: false },
]

export default function OnboardingChecklistOptionsDemo() {
  const [dismissed, setDismissed] = React.useState(false)
  return (
    <div className="grid w-full max-w-3xl gap-4 md:grid-cols-2">
      <div className="grid gap-4">
        <OnboardingChecklist variant="compact" title="Setup" steps={steps} />
        {dismissed ? (
          <Button variant="outline" size="sm" onClick={() => setDismissed(false)}>
            Show checklist again
          </Button>
        ) : (
          <OnboardingChecklist
            variant="list"
            title="Remaining steps"
            hideCompleted
            dismissible
            onDismiss={() => setDismissed(true)}
            steps={steps}
          />
        )}
      </div>
      <OnboardingChecklist
        title="All done"
        steps={steps.map((s) => ({ ...s, done: true }))}
        labels={{ allDoneDescription: 'Your workspace is ready for real imports.' }}
      />
    </div>
  )
}
