'use client'

import { SignaturePad } from '@/components/signature-pad'

export default function SignaturePadOptionsDemo() {
  return (
    <div className="grid w-full max-w-2xl gap-6 md:grid-cols-2">
      <div className="grid gap-1.5">
        <span className="text-sm font-medium">Muted, thick blue pen</span>
        <SignaturePad variant="muted" penColor="#2563eb" penWidth={4} height={140} />
      </div>
      <div className="grid gap-1.5">
        <span className="text-sm font-medium">Underline, no controls</span>
        <SignaturePad
          variant="underline"
          guideline={false}
          showControls={false}
          placeholder="Initials"
          height={100}
        />
      </div>
      <div className="grid gap-1.5 md:col-span-2">
        <span className="text-sm font-medium">Read-only, from saved strokes</span>
        <SignaturePad
          disabled
          height={110}
          showControls={false}
          defaultStrokes={[
            {
              width: 2,
              points: [
                { x: 40, y: 70 },
                { x: 60, y: 40 },
                { x: 75, y: 75 },
                { x: 95, y: 45 },
                { x: 120, y: 72 },
                { x: 150, y: 50 },
                { x: 190, y: 66 },
              ],
            },
          ]}
        />
      </div>
    </div>
  )
}
