import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { AvatarStack } from '@/components/avatar-stack'

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never
})
afterEach(cleanup)

const people = [
  { name: 'Ada Lovelace' },
  { name: 'Grace Hopper' },
  { name: 'Alan Turing' },
  { name: 'Katherine Johnson' },
  { name: 'Margaret Hamilton' },
]

describe('AvatarStack', () => {
  it('shows max avatars, a +n chip and a name for the group', () => {
    const { container } = render(<AvatarStack people={people} max={3} />)
    expect(container.querySelectorAll('[data-slot="avatar"]')).toHaveLength(3)
    expect(screen.getByText('+2')).toBeTruthy()
    expect(
      screen.getByRole('group', { name: 'Ada Lovelace, Grace Hopper, Alan Turing and 2 others' }),
    ).toBeTruthy()
    expect(screen.getByText('AL')).toBeTruthy()
  })

  it('no chip when everyone fits', () => {
    render(<AvatarStack people={people.slice(0, 2)} max={3} />)
    expect(screen.queryByText(/^\+/)).toBeNull()
    expect(screen.getByRole('group', { name: 'Ada Lovelace and Grace Hopper' })).toBeTruthy()
  })

  it('overflow="popover" lists the hidden people', () => {
    render(<AvatarStack people={people} max={2} overflow="popover" />)
    fireEvent.click(screen.getByRole('button', { name: 'Show 3 more' }))
    const list = screen.getByRole('list', { name: 'More people' })
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['ATAlan Turing', 'KJKatherine Johnson', 'MHMargaret Hamilton'])
  })

  it('onOverflowClick and renderOverflow', () => {
    const onOverflowClick = vi.fn()
    const { unmount } = render(
      <AvatarStack people={people} max={2} onOverflowClick={onOverflowClick} />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Show 3 more' }))
    expect(onOverflowClick).toHaveBeenCalledWith(people.slice(2))
    unmount()
    render(
      <AvatarStack people={people} max={2} renderOverflow={(rest) => <b>{rest.length} more</b>} />,
    )
    expect(screen.getByText('3 more')).toBeTruthy()
  })

  it('size, spacing, shape and labels', () => {
    const { container } = render(
      <AvatarStack
        people={people}
        max={1}
        size="lg"
        spacing="loose"
        shape="square"
        labels={{ others: (n) => `et ${n} autres`, and: 'et' }}
      />,
    )
    const root = container.querySelector('[data-slot="avatar-stack"]')!
    expect(root.getAttribute('data-size')).toBe('lg')
    expect(root.getAttribute('data-spacing')).toBe('loose')
    expect(root.getAttribute('data-shape')).toBe('square')
    expect(screen.getByRole('group', { name: 'Ada Lovelace et 4 autres' })).toBeTruthy()
  })
})
