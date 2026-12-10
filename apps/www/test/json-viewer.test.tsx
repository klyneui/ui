import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { formatJsonPath, JsonViewer } from '@/components/json-viewer'

afterEach(cleanup)

function stubClipboard() {
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  return writeText
}

const item = (name: RegExp | string) => screen.getByRole('treeitem', { name })

describe('JsonViewer', () => {
  it('shows counts for objects and arrays', () => {
    render(<JsonViewer data={{ a: [1, 2, 3], b: { x: 1, y: 2 } }} defaultExpandDepth={1} />)
    expect(item('a [3]')).toBeTruthy()
    expect(item('b {2}')).toBeTruthy()
  })

  it('expands to defaultExpandDepth', () => {
    render(<JsonViewer data={{ user: { address: { city: 'Dhaka' } } }} defaultExpandDepth={1} />)
    // Depth 1 opens the root only: its children are shown, collapsed.
    expect(
      screen.getByRole('tree').querySelector('[role="treeitem"]')!.getAttribute('aria-expanded'),
    ).toBe('true')
    expect(item('user {1}').getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('treeitem', { name: /address/ })).toBeNull()
  })

  it('expands nothing with depth 0 and more with depth 3', () => {
    const data = { user: { address: { city: 'Dhaka' } } }
    const { unmount } = render(<JsonViewer data={data} defaultExpandDepth={0} />)
    expect(screen.getAllByRole('treeitem')).toHaveLength(1)
    unmount()
    render(<JsonViewer data={data} defaultExpandDepth={3} />)
    expect(item('address {1}').getAttribute('aria-expanded')).toBe('true')
    expect(item('city: "Dhaka"')).toBeTruthy()
  })

  it('copy path uses dot and bracket notation', async () => {
    const writeText = stubClipboard()
    const data = { rows: [{}, {}, {}, { 'first name': 'Ada', '1x': true }] }
    render(<JsonViewer data={data} rootName="data" defaultExpandDepth={3} />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy path of first name' }))
    })
    expect(writeText).toHaveBeenLastCalledWith('data.rows[3]["first name"]')
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy path of 1x' }))
    })
    expect(writeText).toHaveBeenLastCalledWith('data.rows[3]["1x"]')
  })

  it('formatJsonPath handles roots, identifiers and odd keys', () => {
    expect(formatJsonPath(['rows', 3, 'email'])).toBe('rows[3].email')
    expect(formatJsonPath(['1x'])).toBe('["1x"]')
    expect(formatJsonPath([0, 'a-b'], 'data')).toBe('data[0]["a-b"]')
    expect(formatJsonPath(['$id', '_x'], 'r')).toBe('r.$id._x')
    expect(formatJsonPath(['say "hi"'])).toBe('["say \\"hi\\""]')
  })

  it('copy value copies JSON for objects, raw text for strings', async () => {
    const writeText = stubClipboard()
    render(<JsonViewer data={{ name: 'Zoë "Z"', tags: ['a', 'b'], n: 4 }} />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy value of name' }))
    })
    expect(writeText).toHaveBeenLastCalledWith('Zoë "Z"')
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy value of tags' }))
    })
    expect(writeText).toHaveBeenLastCalledWith('[\n  "a",\n  "b"\n]')
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy value of n' }))
    })
    expect(writeText).toHaveBeenLastCalledWith('4')
  })

  it('search shows matches and expands their ancestors', () => {
    const data = {
      rows: [
        { name: 'Ada', city: 'London' },
        { name: 'Zoë', city: 'Paris' },
      ],
      meta: { source: 'crm.csv' },
    }
    render(<JsonViewer data={data} defaultExpandDepth={1} />)
    expect(screen.queryByText('Zoë', { exact: false })).toBeNull()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search JSON' }), {
      target: { value: 'ZOË' },
    })
    const mark = screen.getByText('Zoë', { selector: 'mark' })
    expect(mark).toBeTruthy()
    expect(item('rows [2]').getAttribute('aria-expanded')).toBe('true')
    expect(item('1 {2}').getAttribute('aria-expanded')).toBe('true')
    // Non-matching siblings are hidden.
    expect(screen.queryByRole('treeitem', { name: /^0 / })).toBeNull()
    expect(screen.queryByRole('treeitem', { name: /^city/ })).toBeNull()
    expect(screen.queryByRole('treeitem', { name: /^meta/ })).toBeNull()
    expect(screen.getByRole('status').textContent).toBe('1 match')
  })

  it('search matches keys, and a matching container keeps its children', () => {
    render(<JsonViewer data={{ meta: { source: 'crm.csv', rows: 2 }, other: 1 }} />)
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'meta' } })
    expect(screen.getByText('meta', { selector: 'mark' })).toBeTruthy()
    expect(screen.queryByRole('treeitem', { name: /^other/ })).toBeNull()
    fireEvent.click(item('meta {2}').firstElementChild!)
    expect(item('source: "crm.csv"')).toBeTruthy()
    expect(item('rows: 2')).toBeTruthy()
  })

  it('clearing search restores the previous expansion', () => {
    const data = { a: { deep: 'x' }, b: { deep: 'needle' } }
    render(<JsonViewer data={data} defaultExpandDepth={1} />)
    fireEvent.click(item('a {1}').firstElementChild!)
    expect(item('a {1}').getAttribute('aria-expanded')).toBe('true')
    const box = screen.getByRole('searchbox')
    fireEvent.change(box, { target: { value: 'needle' } })
    expect(item('b {1}').getAttribute('aria-expanded')).toBe('true')
    fireEvent.change(box, { target: { value: '' } })
    expect(item('a {1}').getAttribute('aria-expanded')).toBe('true')
    expect(item('b {1}').getAttribute('aria-expanded')).toBe('false')
  })

  it('says when nothing matches', () => {
    render(<JsonViewer data={{ a: 1 }} />)
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz' } })
    expect(screen.getByRole('status').textContent).toBe('No matches')
  })

  it('hides the search box when search is false', () => {
    render(<JsonViewer data={{ a: 1 }} search={false} />)
    expect(screen.queryByRole('searchbox')).toBeNull()
  })

  it('circular reference renders [Circular]', () => {
    const a: Record<string, unknown> = { name: 'a' }
    a.self = a
    const shared = { id: 1 }
    render(<JsonViewer data={{ a, left: shared, right: shared }} defaultExpandDepth={10} />)
    expect(item('self: [Circular]')).toBeTruthy()
    // The same object in two branches is not circular.
    expect(screen.getAllByRole('treeitem', { name: 'id: 1' })).toHaveLength(2)
  })

  it('copying a circular value does not throw', async () => {
    const writeText = stubClipboard()
    const a: Record<string, unknown> = { n: 1 }
    a.self = a
    render(<JsonViewer data={{ a }} />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy value of a' }))
    })
    expect(writeText).toHaveBeenLastCalledWith('{\n  "n": 1,\n  "self": "[Circular]"\n}')
  })

  it('large arrays page by 100', () => {
    const data = Array.from({ length: 250 }, (_, i) => i)
    render(<JsonViewer data={data} />)
    const root = screen.getAllByRole('treeitem')[0]!
    const group = () => within(root).getByRole('group')
    expect(within(group()).getAllByRole('treeitem')).toHaveLength(100)
    fireEvent.click(screen.getByRole('button', { name: 'Show 100 more' }))
    expect(within(group()).getAllByRole('treeitem')).toHaveLength(200)
    fireEvent.click(screen.getByRole('button', { name: 'Show 50 more' }))
    expect(within(group()).getAllByRole('treeitem')).toHaveLength(250)
    expect(screen.queryByRole('button', { name: /^Show \d+ more$/ })).toBeNull()
  })

  it('arrow keys move and expand', () => {
    render(<JsonViewer data={{ a: { x: 1 }, b: 2 }} defaultExpandDepth={1} />)
    const tree = screen.getByRole('tree')
    const root = screen.getAllByRole('treeitem')[0]!
    expect(root.tabIndex).toBe(0)
    act(() => root.focus())
    fireEvent.keyDown(root, { key: 'ArrowDown' })
    const a = item('a {1}')
    expect(document.activeElement).toBe(a)
    expect(a.tabIndex).toBe(0)
    expect(root.tabIndex).toBe(-1)
    fireEvent.keyDown(a, { key: 'ArrowRight' })
    expect(a.getAttribute('aria-expanded')).toBe('true')
    fireEvent.keyDown(a, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(item('x: 1'))
    fireEvent.keyDown(item('x: 1'), { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(a)
    fireEvent.keyDown(a, { key: 'ArrowLeft' })
    expect(a.getAttribute('aria-expanded')).toBe('false')
    fireEvent.keyDown(a, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(item('b: 2'))
    fireEvent.keyDown(item('b: 2'), { key: 'ArrowUp' })
    expect(document.activeElement).toBe(a)
    fireEvent.keyDown(a, { key: 'End' })
    expect(document.activeElement).toBe(item('b: 2'))
    fireEvent.keyDown(item('b: 2'), { key: 'Home' })
    expect(document.activeElement).toBe(root)
    fireEvent.keyDown(root, { key: 'Enter' })
    expect(root.getAttribute('aria-expanded')).toBe('false')
    expect(tree.querySelectorAll('[role="treeitem"]')).toHaveLength(1)
  })

  it('keeps one tabbable item when the active one is hidden', () => {
    render(<JsonViewer data={{ a: { x: 1 } }} defaultExpandDepth={2} />)
    const x = item('x: 1')
    act(() => x.focus())
    fireEvent.click(item('a {1}').firstElementChild!)
    const tabbable = screen.getAllByRole('treeitem').filter((el) => el.tabIndex === 0)
    expect(tabbable).toHaveLength(1)
  })

  it('renders primitives at the root', () => {
    render(<JsonViewer data="hello" rootName="greeting" />)
    expect(item('greeting: "hello"')).toBeTruthy()
  })

  it('copy value copies leaves as displayed', async () => {
    const writeText = stubClipboard()
    const when = new Date('2024-05-01T00:00:00.000Z')
    render(<JsonViewer data={{ nan: NaN, inf: Infinity, big: 10n, when }} />)
    const cases: [string, string][] = [
      ['nan', 'NaN'],
      ['inf', 'Infinity'],
      ['big', '10'],
      ['when', '2024-05-01T00:00:00.000Z'],
    ]
    for (const [name, text] of cases) {
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: `Copy value of ${name}` }))
      })
      expect(writeText).toHaveBeenLastCalledWith(text)
    }
  })

  it('Space does not scroll the page on a leaf row', () => {
    render(<JsonViewer data={{ n: 1 }} />)
    expect(fireEvent.keyDown(item('n: 1'), { key: ' ' })).toBe(false)
  })
})
