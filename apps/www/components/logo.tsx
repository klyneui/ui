import { cn } from '@/lib/utils'

/**
 * The Verde UI mark. Brand greens are fixed (darker in light mode, brighter in dark mode), so it
 * does not use theme tokens. Decorative: pair it with the visible "Verde UI" name.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 207 207"
      aria-hidden
      focusable="false"
      className={cn('size-5 shrink-0 fill-[#1D6B4F] dark:fill-[#4AD492]', className)}
    >
      <path d="M96.3415 205.788C88.3332 206.545 71.6056 206.05 62.9377 206.052L0.166657 205.987C-0.106779 186.799 0.200855 167.089 0.135915 147.861C0.0949006 135.949 -0.3563 119.532 0.652001 107.912C3.51284 74.9285 19.1056 47.4196 44.2106 26.2788L44.3029 65.2802L44.2961 162.098C83.9889 161.536 123.817 162.256 163.519 161.982C169.01 161.945 174.498 162.053 179.99 161.894C179.145 163.02 178.132 164.241 177.214 165.32C156.691 189.001 127.599 203.559 96.3415 205.788Z" />
      <path d="M199.698 126.608L79.6889 126.561C79.1489 86.8292 79.8017 46.3434 79.6171 6.50527C83.1035 5.41152 86.6103 4.38613 90.1377 3.4291C103.064 0.315329 112.073 0.00427186 125.074 0.0316167C125.664 26.2334 125.125 54.8203 125.123 81.2203L206.23 81.1694C206.563 98.4681 205.037 110.287 199.698 126.608Z" />
      <path d="M206.347 45.6304C192.066 46.0563 174.894 45.7945 160.536 45.6553L160.539 15.3605C160.532 11.4674 160.267 3.47625 160.665 0.000171481L206.183 0.09589C206.336 15.2751 206.39 30.4522 206.347 45.6304Z" />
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
