import { UploadQueue } from '@/components/upload-queue'
import { useUploadQueue, type UploadContext } from '@/hooks/use-upload-queue'

/** Pretend upload: advances on a timer, stops when cancelled, fails names containing "fail". */
function fakeUpload(file: File, { signal, onProgress }: UploadContext) {
  return new Promise<void>((resolve, reject) => {
    let progress = 0
    const timer = setInterval(() => {
      progress += 0.05 + Math.random() * 0.1
      if (file.name.toLowerCase().includes('fail') && progress > 0.6) {
        clearInterval(timer)
        reject(new Error('The server refused this file'))
        return
      }
      onProgress(progress)
      if (progress >= 1) {
        clearInterval(timer)
        resolve()
      }
    }, 300)
    signal.addEventListener('abort', () => {
      clearInterval(timer)
      reject(signal.reason)
    })
  })
}

export default function UploadQueueDemo() {
  const queue = useUploadQueue({ upload: fakeUpload, concurrency: 2 })

  return (
    <div className="w-full max-w-lg space-y-2">
      <UploadQueue queue={queue} maxSize={50 * 1024 * 1024} />
      <p className="text-muted-foreground text-xs">
        Nothing is sent anywhere: uploads are simulated, and files with &ldquo;fail&rdquo; in the
        name fail on purpose so you can try Retry.
      </p>
    </div>
  )
}
