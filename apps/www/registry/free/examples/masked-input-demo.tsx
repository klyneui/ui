import * as React from 'react'

import { MaskedInput, masks, type MaskResult } from '@/components/masked-input'

export default function MaskedInputDemo() {
  const [card, setCard] = React.useState<MaskResult>()
  return (
    <form className="grid w-full max-w-sm gap-4" onSubmit={(event) => event.preventDefault()}>
      <Field id="mi-card" label="Card number">
        <MaskedInput
          id="mi-card"
          mask={masks.card}
          onValueChange={(_, details) => setCard(details)}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="mi-exp" label="Expiry">
          <MaskedInput id="mi-exp" mask={masks.expiry} placeholder="MM/YY" />
        </Field>
        <Field id="mi-cvc" label="CVC">
          <MaskedInput id="mi-cvc" mask={masks.cvc} placeholder="123" />
        </Field>
      </div>
      <Field id="mi-phone" label="Phone">
        <MaskedInput id="mi-phone" mask={masks.phoneUS} defaultValue="5550142" />
      </Field>
      <p className="text-muted-foreground font-mono text-xs">
        raw: {card?.raw || '—'} · complete: {String(card?.complete ?? false)}
      </p>
    </form>
  )
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
    </div>
  )
}
