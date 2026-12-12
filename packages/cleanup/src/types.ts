/** What every normaliser returns. */
export interface CleanResult {
  /** The cleaned value, or the original when it couldn't be understood. */
  value: string
  /** True when `value` differs from the input. */
  changed: boolean
  /** False when the value couldn't be read as this kind (it is then left as it was). */
  valid: boolean
  /** A short, human explanation of a fix or a guess, when there is one. */
  reason?: string
}

export type CleanupKind = 'email' | 'phone' | 'name' | 'date' | 'text'
