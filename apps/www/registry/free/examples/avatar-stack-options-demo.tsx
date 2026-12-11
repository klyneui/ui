import { AvatarStack } from '@/components/avatar-stack'

const team = [
  { name: 'Ada Lovelace' },
  { name: 'Grace Hopper' },
  { name: 'Alan Turing' },
  { name: 'Katherine Johnson' },
  { name: 'Margaret Hamilton' },
  { name: 'Dennis Ritchie' },
]

export default function AvatarStackOptionsDemo() {
  return (
    <div className="grid w-full max-w-md gap-4 text-sm">
      <Row label='size="lg" spacing="tight"'>
        <AvatarStack people={team} size="lg" spacing="tight" />
      </Row>
      <Row label='spacing="loose"'>
        <AvatarStack people={team} spacing="loose" />
      </Row>
      <Row label='shape="square"'>
        <AvatarStack people={team} shape="square" />
      </Row>
      <Row label='stackOrder="last"'>
        <AvatarStack people={team} stackOrder="last" />
      </Row>
      <Row label="renderOverflow">
        <AvatarStack
          people={team}
          max={2}
          renderOverflow={(rest) => <span className="px-1">{rest.length}+</span>}
        />
      </Row>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid items-center gap-1 sm:grid-cols-[12rem_1fr]">
      <span className="text-muted-foreground font-mono text-xs">{label}</span>
      <div>{children}</div>
    </div>
  )
}
