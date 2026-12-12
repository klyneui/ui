const pad = (n: number) => String(n).padStart(2, '0')

export interface FileNameOptions {
  /** The date to add, or `false` for none. Default: today. */
  date?: Date | false
  /** Default `csv`. */
  extension?: string
}

/** A safe, dated file name: `exportFileName('Contacts')` → `contacts-2026-12-12.csv`. */
export function exportFileName(base: string, options: FileNameOptions = {}): string {
  const { date = new Date(), extension = 'csv' } = options
  const slug =
    base
      .normalize('NFKD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'export'
  const stamp = date
    ? `-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
    : ''
  return `${slug}${stamp}.${extension}`
}

export const CSV_MIME = 'text/csv;charset=utf-8'

/** Saves text or a Blob as a file in the browser, through a temporary link. */
export function downloadFile(content: string | Blob, fileName: string, type = CSV_MIME): void {
  const blob = typeof content === 'string' ? new Blob([content], { type }) : content
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.style.display = 'none'
  document.body.append(link)
  link.click()
  link.remove()
  // Revoke after the click has been handled, or some browsers cancel the download.
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
