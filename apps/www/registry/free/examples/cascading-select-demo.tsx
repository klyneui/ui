'use client'

import * as React from 'react'

import { CascadingSelect, type CascadeOption } from '@/components/cascading-select'

const places: CascadeOption[] = [
  {
    value: 'bd',
    label: 'Bangladesh',
    children: [
      {
        value: 'dhaka',
        label: 'Dhaka',
        children: [
          { value: 'gulshan', label: 'Gulshan' },
          { value: 'banani', label: 'Banani' },
          { value: 'dhanmondi', label: 'Dhanmondi' },
        ],
      },
      {
        value: 'ctg',
        label: 'Chattogram',
        children: [
          { value: 'agrabad', label: 'Agrabad' },
          { value: 'patenga', label: 'Patenga' },
        ],
      },
    ],
  },
  {
    value: 'de',
    label: 'Germany',
    children: [
      {
        value: 'be',
        label: 'Berlin',
        children: [
          { value: 'mitte', label: 'Mitte' },
          { value: 'kreuzberg', label: 'Kreuzberg' },
        ],
      },
      {
        value: 'by',
        label: 'Bavaria',
        children: [
          { value: 'munich', label: 'Munich' },
          { value: 'nuremberg', label: 'Nuremberg' },
        ],
      },
    ],
  },
]

export default function CascadingSelectDemo() {
  const [value, setValue] = React.useState<string[]>(['bd', 'dhaka'])
  return (
    <div className="grid gap-3">
      <CascadingSelect
        options={places}
        value={value}
        onValueChange={setValue}
        levels={[
          { label: 'Country', placeholder: 'Choose a country' },
          { label: 'Region', placeholder: 'Choose a region' },
          { label: 'Area', placeholder: 'Choose an area' },
        ]}
        clearable
      />
      <p className="text-muted-foreground text-sm">
        Value: <code>{JSON.stringify(value)}</code>
      </p>
    </div>
  )
}
