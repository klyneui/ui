import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { OnboardingChecklist, type OnboardingStep } from '@/components/onboarding-checklist'

afterEach(cleanup)

const steps = (onImport = vi.fn()): OnboardingStep[] => [
  { id: 'account', title: 'Create your account', done: true },
  { id: 'team', title: 'Invite your team', done: true },
  {
    id: 'import',
    title: 'Import your contacts',
    description: 'Upload a CSV or Excel file.',
    done: false,
    action: { label: 'Import', onClick: onImport },
  },
  {
    id: 'billing',
    title: 'Add billing details',
    description: 'Needed before your trial ends.',
    done: false,
    action: { label: 'Add card', href: '/billing' },
  },
  { id: 'theme', title: 'Pick a theme', done: true, optional: true },
]

const items = () => screen.getAllByRole('listitem')

describe('OnboardingChecklist', () => {
  it('shows progress and each step state', () => {
    render(<OnboardingChecklist steps={steps()} />)
    expect(screen.getByText('3 of 5 steps done')).toBeTruthy()
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('60')
    expect(items().map((li) => li.dataset.state)).toEqual([
      'done',
      'done',
      'current',
      'pending',
      'done',
    ])
    expect(screen.getByText('Optional')).toBeTruthy()
  })

  it('expands the current step; another step expands when clicked', () => {
    const onImport = vi.fn()
    render(<OnboardingChecklist steps={steps(onImport)} />)
    expect(screen.getByText('Upload a CSV or Excel file.')).toBeTruthy()
    expect(screen.queryByText('Needed before your trial ends.')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Import' }))
    expect(onImport).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: /Add billing details/ }))
    expect(screen.getByText('Needed before your trial ends.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Add card' }).getAttribute('href')).toBe('/billing')
    expect(screen.queryByText('Upload a CSV or Excel file.')).toBeNull()
  })

  it('onToggle adds checkboxes for marking steps by hand', () => {
    const onToggle = vi.fn()
    render(<OnboardingChecklist steps={steps()} onToggle={onToggle} />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Import your contacts' }))
    expect(onToggle).toHaveBeenCalledWith('import', true)
  })

  it('hideCompleted, then the celebration when everything is done', () => {
    const { unmount } = render(<OnboardingChecklist steps={steps()} hideCompleted />)
    expect(items()).toHaveLength(2)
    unmount()
    const done = steps().map((s) => ({ ...s, done: true }))
    const second = render(<OnboardingChecklist steps={done} />)
    expect(screen.getByText('You’re all set')).toBeTruthy()
    second.unmount()
    render(<OnboardingChecklist steps={done} celebration={<p>Party time</p>} />)
    expect(screen.getByText('Party time')).toBeTruthy()
  })

  it('collapsible and dismissible', () => {
    const onDismiss = vi.fn()
    render(
      <OnboardingChecklist
        steps={steps()}
        title="Get started"
        collapsible
        dismissible
        onDismiss={onDismiss}
      />,
    )
    const toggle = screen.getByRole('button', { name: 'Hide steps' })
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(toggle)
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Show steps' }).getAttribute('aria-expanded')).toBe(
      'false',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('compact shows only the next step', () => {
    const { container } = render(<OnboardingChecklist steps={steps()} variant="compact" />)
    expect(container.querySelector('[data-variant="compact"]')).toBeTruthy()
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
    const next = container.querySelector('[data-slot="onboarding-next"]')!
    expect(within(next as HTMLElement).getByText('Import your contacts')).toBeTruthy()
    expect(within(next as HTMLElement).getByRole('button', { name: 'Import' })).toBeTruthy()
  })
})
