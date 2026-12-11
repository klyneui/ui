import { HighlightText } from '@/components/highlight-text'

const note =
  'Customer asked to move the invoice to net 60 days. Payment was late twice this year, so finance wants to keep net 30 until the unpaid balance is cleared.'

export default function HighlightTextOptionsDemo() {
  return (
    <div className="grid w-full max-w-lg gap-4 text-sm">
      <Row label='variant="mark"'>
        <HighlightText text="Paid, unpaid and part-paid invoices" query="paid" />
      </Row>
      <Row label='variant="underline"'>
        <HighlightText
          text="Paid, unpaid and part-paid invoices"
          query="paid"
          variant="underline"
        />
      </Row>
      <Row label='variant="bold"'>
        <HighlightText text="Paid, unpaid and part-paid invoices" query="paid" variant="bold" />
      </Row>
      <Row label='match="word-start"'>
        <HighlightText text="Paid, unpaid and part-paid invoices" query="pa" match="word-start" />
      </Row>
      <Row label='match="exact-word"'>
        <HighlightText text="Paid, unpaid and part-paid invoices" query="paid" match="exact-word" />
      </Row>
      <Row label="snippet={24}">
        <HighlightText text={note} query="unpaid balance" snippet={24} />
      </Row>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[10rem_1fr]">
      <span className="text-muted-foreground font-mono text-xs">{label}</span>
      <div>{children}</div>
    </div>
  )
}
