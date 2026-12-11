'use client'

import * as React from 'react'

import { PhoneInput, type PhoneDetails } from '@/components/phone-input'

export default function PhoneInputDemo() {
  const [value, setValue] = React.useState('')
  const [details, setDetails] = React.useState<PhoneDetails | null>(null)
  return (
    <div className="grid w-full max-w-sm gap-2">
      <label htmlFor="demo-phone" className="text-sm font-medium">
        Phone
      </label>
      <PhoneInput
        id="demo-phone"
        defaultCountry="BD"
        preferredCountries={['BD', 'IN', 'GB', 'US']}
        value={value}
        onValueChange={(v, d) => {
          setValue(v)
          setDetails(d)
        }}
      />
      <p className="text-muted-foreground text-xs">
        {value ? (
          <>
            <code>{value}</code> · {details?.valid ? 'valid' : 'not valid yet'}
            {details?.type && ` · ${details.type.toLowerCase().replace('_', ' ')}`}
          </>
        ) : (
          'Saved as E.164, such as +8801712345678.'
        )}
      </p>
    </div>
  )
}
