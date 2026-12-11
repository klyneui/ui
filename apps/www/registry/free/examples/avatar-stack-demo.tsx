import { AvatarStack } from '@/components/avatar-stack'

const team = [
  { name: 'Ada Lovelace' },
  { name: 'Grace Hopper' },
  { name: 'Alan Turing' },
  { name: 'Katherine Johnson' },
  { name: 'Margaret Hamilton' },
  { name: 'Dennis Ritchie' },
  { name: 'Barbara Liskov' },
]

export default function AvatarStackDemo() {
  return (
    <div className="flex flex-col items-center gap-6">
      <AvatarStack people={team} />
      <div className="flex items-center gap-3 text-sm">
        <AvatarStack people={team} max={3} size="sm" overflow="popover" />
        <span className="text-muted-foreground">7 people are viewing this import</span>
      </div>
    </div>
  )
}
