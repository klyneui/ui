'use client'

import * as React from 'react'

import { OnboardingChecklist, type OnboardingStep } from '@/components/onboarding-checklist'

const initialSteps: OnboardingStep[] = [
  {
    id: 'account',
    title: 'Create your workspace',
    description: 'Name it and pick a region.',
    done: true,
  },
  {
    id: 'import',
    title: 'Import your first file',
    description: 'Drop a CSV or Excel file and map its columns.',
    done: false,
    action: { label: 'Import a file' },
  },
  {
    id: 'invite',
    title: 'Invite your team',
    description: 'Teammates can review and fix rows with you.',
    done: false,
    action: { label: 'Invite people' },
  },
  {
    id: 'webhook',
    title: 'Connect a webhook',
    description: 'Send finished imports to your backend.',
    done: false,
    optional: true,
    action: { label: 'Add a webhook' },
  },
]

export default function OnboardingChecklistDemo() {
  const [steps, setSteps] = React.useState(initialSteps)
  const complete = (id: string, done = true) =>
    setSteps((all) => all.map((s) => (s.id === id ? { ...s, done } : s)))

  return (
    <OnboardingChecklist
      className="w-full max-w-md"
      title="Get started"
      description="A few steps to your first import."
      collapsible
      steps={steps.map((s) =>
        s.action ? { ...s, action: { ...s.action, onClick: () => complete(s.id) } } : s,
      )}
      onToggle={complete}
    />
  )
}
