import { ValueDiff } from '@/components/value-diff'

const before = 'Ships within 3 business days from the London warehouse.'
const after = 'Ships within 2 business days from the Leeds warehouse.'

export default function ValueDiffModesDemo() {
  return (
    <div className="grid w-full max-w-lg gap-4 text-sm">
      <Row label="value">
        <ValueDiff before="Pending" after="Shipped" mode="value" />
      </Row>
      <Row label="words">
        <ValueDiff before={before} after={after} mode="words" />
      </Row>
      <Row label="chars">
        <ValueDiff
          before="ada.lovelace@exmaple.com"
          after="ada.lovelace@example.com"
          mode="chars"
        />
      </Row>
      <Row label="stacked">
        <ValueDiff before={before} after={after} mode="words" layout="stacked" />
      </Row>
      <Row label="separator">
        <ValueDiff before="EUR" after="USD" separator="→" />
      </Row>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[6rem_1fr]">
      <span className="text-muted-foreground font-mono text-xs">{label}</span>
      <div>{children}</div>
    </div>
  )
}
