'use client'

import { PhoneInput } from '@/components/phone-input'

export default function PhoneInputOptionsDemo() {
  return (
    <div className="grid w-full max-w-sm gap-5">
      <div className="grid gap-1.5">
        <span className="text-sm font-medium">International, one field</span>
        <PhoneInput international />
      </div>
      <div className="grid gap-1.5">
        <span className="text-sm font-medium">EU countries only, no flags, small</span>
        <PhoneInput
          size="sm"
          defaultCountry="DE"
          countries={['AT', 'BE', 'DE', 'ES', 'FR', 'IE', 'IT', 'NL', 'PT']}
          showFlags={false}
        />
      </div>
      <div className="grid gap-1.5">
        <span className="text-sm font-medium">Checked while typing, French names</span>
        <PhoneInput defaultCountry="FR" validateOn="change" locale="fr" size="lg" />
      </div>
    </div>
  )
}
