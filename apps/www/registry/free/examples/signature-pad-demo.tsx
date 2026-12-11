'use client'

import * as React from 'react'

import { Button } from '@/components/ui/button'
import { SignaturePad, type SignaturePadHandle } from '@/components/signature-pad'

export default function SignaturePadDemo() {
  const pad = React.useRef<SignaturePadHandle>(null)
  const [empty, setEmpty] = React.useState(true)
  const [saved, setSaved] = React.useState<string | null>(null)

  return (
    <div className="grid w-full max-w-md gap-3">
      <SignaturePad ref={pad} allowTyped onChange={({ isEmpty }) => setEmpty(isEmpty)} />
      <div className="flex items-center gap-3">
        <Button
          size="sm"
          disabled={empty}
          onClick={() =>
            setSaved(`data:image/svg+xml;utf8,${encodeURIComponent(pad.current!.toSVG())}`)
          }
        >
          Sign and accept
        </Button>
        {saved && (
          <img src={saved} alt="Saved signature" className="bg-background h-10 rounded border" />
        )}
      </div>
    </div>
  )
}
