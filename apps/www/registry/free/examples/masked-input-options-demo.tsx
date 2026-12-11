import { MaskedInput, masks } from '@/components/masked-input'

export default function MaskedInputOptionsDemo() {
  return (
    <div className="grid w-full max-w-sm gap-4">
      <Field id="mio-iban" label="IBAN" hint="Length follows the country code">
        <MaskedInput id="mio-iban" mask={masks.iban} defaultValue="GB82WEST" showMask="focus" />
      </Field>
      <Field id="mio-post" label="UK postcode">
        <MaskedInput id="mio-post" mask={masks.postcodeUK} defaultValue="sw1a1aa" />
      </Field>
      <Field id="mio-date" label="Date" hint='showMask="always"'>
        <MaskedInput id="mio-date" mask={masks.date} showMask="always" placeholderChar="•" />
      </Field>
      <Field id="mio-ref" label="Order reference" hint="Custom mask, upper case">
        <MaskedInput id="mio-ref" mask="aaa-9999-**" transform="upper" />
      </Field>
    </div>
  )
}

function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string
  label: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && <span className="text-muted-foreground text-xs">{hint}</span>}
    </div>
  )
}
