'use client'

import { useEffect } from 'react'

/**
 * Asks the browser to confirm before the tab is closed, reloaded or navigated away
 * while `dirty` is true. In-app navigation is not covered: pair it with your
 * router's blocker and `UnsavedChangesDialog`.
 */
export function useUnsavedChanges(dirty: boolean): void {
  useEffect(() => {
    if (!dirty) return

    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      // Older browsers only show the prompt when returnValue is set.
      event.returnValue = ''
    }

    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])
}
