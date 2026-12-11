import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { TaskProgress } from '@/components/task-progress'

afterEach(cleanup)

const bar = (name = 'Progress') => screen.getByRole('progressbar', { name })

describe('TaskProgress running', () => {
  it('shows the count and the bar value', () => {
    render(<TaskProgress status="running" done={3200} total={5000} />)
    expect(screen.getByText('Processing 3,200 of 5,000 items…')).toBeTruthy()
    expect(bar().getAttribute('aria-valuenow')).toBe('64')
  })

  it('uses the given noun and verb, singular for one', () => {
    render(
      <TaskProgress
        status="running"
        done={1}
        total={1}
        noun={{ one: 'row', other: 'rows' }}
        verb={{ running: 'Saving', done: 'Saved' }}
      />,
    )
    expect(screen.getByText('Saving 1 of 1 row…')).toBeTruthy()
  })

  it('is indeterminate without a total', () => {
    render(<TaskProgress status="running" done={3200} />)
    expect(screen.getByText('Processing 3,200 items…')).toBeTruthy()
    expect(bar().getAttribute('data-state')).toBe('indeterminate')
    expect(bar().hasAttribute('aria-valuenow')).toBe(false)
  })

  it('clamps the bar', () => {
    const { rerender } = render(<TaskProgress status="running" done={6000} total={5000} />)
    expect(bar().getAttribute('aria-valuenow')).toBe('100')
    rerender(<TaskProgress status="running" done={-5} total={10} />)
    expect(bar().getAttribute('aria-valuenow')).toBe('0')
    rerender(<TaskProgress status="running" done={0} total={0} />)
    expect(bar().getAttribute('aria-valuenow')).toBe('0')
  })

  it('shows Cancel only with onCancel', () => {
    const onCancel = vi.fn()
    const { rerender } = render(
      <TaskProgress status="running" done={1} total={2} onCancel={onCancel} />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
    rerender(
      <TaskProgress status="running" done={1} total={2} onCancel={onCancel} cancelLabel="Stop" />,
    )
    expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy()
    rerender(<TaskProgress status="running" done={1} total={2} />)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('hides Cancel once finished', () => {
    render(<TaskProgress status="done" done={2} total={2} onCancel={() => {}} />)
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull()
  })

  it('names the bar with label', () => {
    render(<TaskProgress status="running" done={1} total={2} label="Saving rows" />)
    expect(bar('Saving rows')).toBeTruthy()
  })
})

describe('TaskProgress finished', () => {
  it('done', () => {
    render(<TaskProgress status="done" done={5000} total={5000} />)
    expect(screen.getByRole('heading', { name: 'Processed 5,000 items' })).toBeTruthy()
    expect(screen.queryByRole('progressbar')).toBeNull()
  })

  it('partial', () => {
    render(<TaskProgress status="partial" done={4812} total={5000} />)
    expect(screen.getByRole('heading', { name: 'Processed 4,812 of 5,000 items' })).toBeTruthy()
  })

  it('cancelled, with and without a total', () => {
    const { rerender } = render(<TaskProgress status="cancelled" done={3200} total={5000} />)
    expect(
      screen.getByRole('heading', { name: 'Cancelled after 3,200 of 5,000 items' }),
    ).toBeTruthy()
    rerender(<TaskProgress status="cancelled" done={3200} />)
    expect(screen.getByRole('heading', { name: 'Cancelled after 3,200 items' })).toBeTruthy()
  })

  it('failed, with the error', () => {
    render(<TaskProgress status="failed" done={0} total={5000} error="Network error" />)
    expect(screen.getByRole('heading', { name: "Couldn't finish" })).toBeTruthy()
    expect(screen.getByText('Network error')).toBeTruthy()
  })

  it('title replaces the headline', () => {
    render(<TaskProgress status="done" done={1} total={1} title="Export ready" />)
    expect(screen.getByRole('heading', { name: 'Export ready' })).toBeTruthy()
  })

  it('lists issues by count and drops empty ones, only when finished', () => {
    const issues = [
      { message: 'Duplicate SKU', count: 68 },
      { message: 'Email is invalid', count: 120 },
      { message: 'Gone', count: 0 },
    ]
    const { rerender } = render(
      <TaskProgress status="running" done={1} total={2} issues={issues} />,
    )
    expect(screen.queryByText(/Email is invalid/)).toBeNull()
    rerender(<TaskProgress status="partial" done={4812} total={5000} issues={issues} />)
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      '120 items: Email is invalid',
      '68 items: Duplicate SKU',
    ])
  })

  it('shows children and actions only when finished', () => {
    const { rerender } = render(
      <TaskProgress status="running" done={1} total={2} actions={<button>Retry</button>}>
        <p>Extra line</p>
      </TaskProgress>,
    )
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
    expect(screen.queryByText('Extra line')).toBeNull()
    rerender(
      <TaskProgress status="partial" done={1} total={2} actions={<button>Retry</button>}>
        <p>Extra line</p>
      </TaskProgress>,
    )
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy()
    expect(screen.getByText('Extra line')).toBeTruthy()
  })

  it('announces only status changes, through one region', () => {
    const { rerender } = render(<TaskProgress status="running" done={0} total={5000} />)
    const region = () => {
      const regions = screen.getAllByRole('status')
      expect(regions).toHaveLength(1)
      return regions[0]!.textContent
    }
    expect(region()).toBe('Processing started')
    rerender(<TaskProgress status="running" done={2500} total={5000} />)
    expect(region()).toBe('Processing started')
    rerender(<TaskProgress status="done" done={5000} total={5000} />)
    expect(region()).toBe('Processed 5,000 items')
    rerender(<TaskProgress status="running" done={0} total={5000} />)
    expect(region()).toBe('Processing started')
  })
})

describe('TaskProgress live region', () => {
  it('keeps the same element across status changes', () => {
    const { rerender } = render(<TaskProgress status="running" done={0} total={2} />)
    const before = screen.getByRole('status')
    rerender(<TaskProgress status="done" done={2} total={2} />)
    expect(screen.getByRole('status')).toBe(before)
  })
})

describe('TaskProgress review fixes', () => {
  it('moves focus to the headline when Cancel disappears', () => {
    const { rerender } = render(
      <TaskProgress status="running" done={1} total={2} onCancel={() => {}} />,
    )
    const cancel = screen.getByRole('button', { name: 'Cancel' })
    cancel.focus()
    rerender(<TaskProgress status="cancelled" done={1} total={2} onCancel={() => {}} />)
    expect(document.activeElement).toBe(screen.getByRole('heading'))
  })

  it('moves focus to Cancel when a focused action restarts the job', () => {
    const actions = <button>Run again</button>
    const { rerender } = render(
      <TaskProgress status="done" done={2} total={2} actions={actions} onCancel={() => {}} />,
    )
    screen.getByRole('button', { name: 'Run again' }).focus()
    rerender(
      <TaskProgress status="running" done={0} total={2} actions={actions} onCancel={() => {}} />,
    )
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }))
  })

  it('does not take focus from elsewhere on the page', () => {
    const outside = document.createElement('button')
    document.body.appendChild(outside)
    outside.focus()
    const { rerender } = render(<TaskProgress status="running" done={1} total={2} />)
    rerender(<TaskProgress status="done" done={2} total={2} />)
    expect(document.activeElement).toBe(outside)
    outside.remove()
  })

  it('renders the live region empty at first, so the start is announced as a change', () => {
    const html = renderToStaticMarkup(<TaskProgress status="running" done={0} total={2} />)
    expect(html).toMatch(/role="status"[^>]*><\/p>/)
  })

  it('says some items failed when partial has no total', () => {
    render(<TaskProgress status="partial" done={4812} />)
    expect(screen.getByRole('heading', { name: 'Processed 4,812 items, some failed' })).toBeTruthy()
  })
})

describe('TaskProgress minor fixes', () => {
  it('announces the error when failed', () => {
    render(<TaskProgress status="failed" done={0} total={5} error="Network error" />)
    expect(screen.getByRole('status').textContent).toBe("Couldn't finish. Network error")
  })

  it('announces the text of a non-string title', () => {
    render(
      <TaskProgress
        status="done"
        done={1}
        total={1}
        title={
          <>
            Export <b>ready</b>
          </>
        }
      />,
    )
    expect(screen.getByRole('status').textContent).toBe('Export ready')
  })

  it('marks the bar complete at 100%', () => {
    render(<TaskProgress status="running" done={5} total={5} />)
    expect(bar().getAttribute('data-state')).toBe('complete')
  })

  it('guards against NaN, negative and fractional counts', () => {
    const { rerender } = render(<TaskProgress status="running" done={Number.NaN} total={5000} />)
    expect(bar().getAttribute('aria-valuenow')).toBe('0')
    expect(screen.getByText('Processing 0 of 5,000 items…')).toBeTruthy()
    rerender(<TaskProgress status="running" done={-3} total={10} />)
    expect(screen.getByText('Processing 0 of 10 items…')).toBeTruthy()
    rerender(<TaskProgress status="done" done={1.6} />)
    expect(screen.getByRole('heading', { name: 'Processed 2 items' })).toBeTruthy()
  })

  it('handles issues with the same message', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(
      <TaskProgress
        status="partial"
        done={1}
        total={4}
        issues={[
          { message: 'Bad', count: 2 },
          { message: 'Bad', count: 1 },
        ]}
      />,
    )
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(spy.mock.calls.some((c) => String(c[0]).includes('same key'))).toBe(false)
    spy.mockRestore()
  })

  it('uses the given heading level', () => {
    render(<TaskProgress status="done" done={1} total={1} headingLevel={2} />)
    expect(screen.getByRole('heading', { level: 2 })).toBeTruthy()
  })

  it('gives the bar the count as its value text', () => {
    render(<TaskProgress status="running" done={3200} total={5000} />)
    expect(bar().getAttribute('aria-valuetext')).toBe('Processing 3,200 of 5,000 items…')
  })

  it('formats numbers with the given locale', () => {
    render(<TaskProgress status="done" done={5000} locale="de-DE" />)
    expect(screen.getByRole('heading', { name: 'Processed 5.000 items' })).toBeTruthy()
  })
})
