'use client'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

export interface UnsavedChangesDialogProps {
  open: boolean
  /** Close the dialog and keep editing. Also called on Escape. */
  onStay: () => void
  /** Discard the changes and carry on with the navigation. */
  onLeave: () => void
  title?: string
  description?: string
}

export function UnsavedChangesDialog({
  open,
  onStay,
  onLeave,
  title = 'Leave without saving?',
  description = 'You have unsaved changes. If you leave now, they will be lost.',
}: UnsavedChangesDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onStay()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Stay</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={(event) => {
              // The parent decides when to close; Radix would report it as Stay.
              event.preventDefault()
              onLeave()
            }}
          >
            Leave
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
