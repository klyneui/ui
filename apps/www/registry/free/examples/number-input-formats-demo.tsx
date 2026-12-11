import * as React from 'react'

import { NumberInput } from '@/components/number-input'

export default function NumberInputFormatsDemo() {
  const [price, setPrice] = React.useState<number | null>(1249.5)
  const [discount, setDiscount] = React.useState<number | null>(0.15)
  const [weight, setWeight] = React.useState<number | null>(2.4)
  const [euro, setEuro] = React.useState<number | null>(1234.56)

  return (
    <div className="grid w-full max-w-xl gap-4 text-sm sm:grid-cols-2">
      <Field label="Price (USD, stacked)">
        <NumberInput
          aria-label="Price"
          value={price}
          onValueChange={setPrice}
          min={0}
          step={0.5}
          stepper="stacked"
          locale="en-US"
          format={{ style: 'currency', currency: 'USD' }}
        />
      </Field>
      <Field label="Discount (percent)">
        <NumberInput
          aria-label="Discount"
          value={discount}
          onValueChange={setDiscount}
          min={0}
          max={1}
          step={0.01}
          largeStep={0.1}
          locale="en-US"
          format={{ style: 'percent' }}
        />
      </Field>
      <Field label="Weight (unit, small, no buttons)">
        <NumberInput
          aria-label="Weight"
          value={weight}
          onValueChange={setWeight}
          min={0}
          step={0.1}
          size="sm"
          stepper="none"
          format={{ style: 'unit', unit: 'kilogram', maximumFractionDigits: 1 }}
          locale="en-US"
        />
      </Field>
      <Field label="Betrag (de-DE, with an adornment)">
        <NumberInput
          aria-label="Betrag"
          value={euro}
          onValueChange={setEuro}
          stepper="stacked"
          locale="de-DE"
          format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
          end="€"
        />
      </Field>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-muted-foreground text-xs">{label}</span>
      {children}
    </div>
  )
}
