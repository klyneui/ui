import { Shortcut, ShortcutDialog } from '@/components/shortcut-dialog'
import { Button } from '@/components/ui/button'

const examples = [
  { keys: 'mod+k', label: 'Combination' },
  { keys: 'mod+shift+p', label: 'Several modifiers' },
  { keys: 'g i', label: 'Sequence' },
  { keys: ['j', 'arrowdown'], label: 'Alternatives' },
  { keys: 'alt+enter', label: 'Named keys' },
]

export default function ShortcutDialogOptionsDemo() {
  return (
    <div className="grid w-full max-w-md gap-6">
      <ul className="grid gap-2 text-sm">
        {examples.map((example) => (
          <li key={example.label} className="flex items-center justify-between gap-4">
            <span>{example.label}</span>
            <span className="flex items-center gap-3">
              <Shortcut keys={example.keys} platform="mac" />
              <Shortcut keys={example.keys} platform="other" />
            </span>
          </li>
        ))}
      </ul>
      <ShortcutDialog
        hotkey={false}
        columns={1}
        search={false}
        title="Grid shortcuts"
        description="These work while a cell is focused."
        shortcuts={[
          { keys: 'enter', description: 'Edit cell' },
          { keys: 'escape', description: 'Cancel editing' },
          { keys: 'tab', description: 'Next cell' },
          { keys: 'shift+tab', description: 'Previous cell' },
        ]}
        trigger={<Button variant="outline">One column, no search</Button>}
      />
    </div>
  )
}
