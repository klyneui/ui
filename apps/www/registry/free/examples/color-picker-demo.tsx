'use client'

import * as React from 'react'

import { ColorPicker } from '@/components/color-picker'

const brand = [
  '#1d6b4f',
  '#2f8f6a',
  '#c2362b',
  '#d98e04',
  '#2563eb',
  '#7c3aed',
  '#0f172a',
  '#f8fafc',
]

export default function ColorPickerDemo() {
  const [color, setColor] = React.useState('#1d6b4f')
  return <ColorPicker value={color} onValueChange={setColor} swatches={brand} />
}
