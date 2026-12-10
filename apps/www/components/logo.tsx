import { cn } from '@/lib/utils'

/**
 * The Verde UI mark. Brand greens are fixed (darker in light mode, brighter in dark mode), so it
 * does not use theme tokens. Decorative: pair it with the visible "Verde UI" name.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden
      focusable="false"
      className={cn('size-5 shrink-0 fill-[#1D6B4F] dark:fill-[#4AD492]', className)}
    >
      <path d="M0 0A50 50 0 0 1 49.81 45.6H50.19A50 50 0 0 1 100 0V50A50 50 0 0 1 50 100A50 50 0 0 1 0 50Z" />
    </svg>
  )
}

/** Mark plus name, for the site header. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 font-semibold', className)}>
      <LogoMark />
      Verde UI
    </span>
  )
}
