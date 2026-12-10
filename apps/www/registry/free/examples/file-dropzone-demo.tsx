import * as React from 'react'

import { FileDropzone } from '@/components/file-dropzone'

export default function FileDropzoneDemo() {
  const [message, setMessage] = React.useState<{ text: string; error: boolean } | null>(null)

  return (
    <div className="w-full max-w-md space-y-3">
      <FileDropzone
        maxSize={20 * 1024 * 1024}
        onFile={(file) => setMessage({ text: `Picked ${file.name}`, error: false })}
        onReject={(text) => setMessage({ text, error: true })}
      />
      <p
        role="status"
        className={message?.error ? 'text-destructive text-sm' : 'text-muted-foreground text-sm'}
      >
        {message?.text ?? 'No file yet.'}
      </p>
    </div>
  )
}
