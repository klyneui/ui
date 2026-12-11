'use client'

import { ColorPicker } from '@/components/color-picker'

export default function ColorPickerOptionsDemo() {
  return (
    <div className="flex flex-wrap items-start justify-center gap-6">
      <ColorPicker inline alpha format="rgb" defaultValue="rgba(37, 99, 235, 0.8)" />
      <div className="grid gap-4">
        <div className="flex items-center gap-2">
          <ColorPicker variant="swatch" size="sm" defaultValue="#c2362b" />
          <ColorPicker variant="swatch" defaultValue="#d98e04" />
          <ColorPicker variant="swatch" size="lg" defaultValue="#7c3aed" />
        </div>
        <ColorPicker placeholder="No colour" formats={['hsl']} format="hsl" />
        <ColorPicker
          inline
          showPicker={false}
          showInputs={false}
          defaultValue="#2f8f6a"
          swatches={['#1d6b4f', '#2f8f6a', '#c2362b', '#d98e04', '#2563eb', '#7c3aed']}
          className="w-auto"
        />
      </div>
    </div>
  )
}
