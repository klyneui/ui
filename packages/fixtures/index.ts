import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = join(dirname(fileURLToPath(import.meta.url)), 'files')

export const fixtures = {
  /** UTF-8 BOM + Windows line endings + header variants ("First Name", "E-Mail") */
  bomCrlf: 'bom-crlf.csv',
  /** European export: `;` delimiter, decimal commas, accented names */
  semicolon: 'semicolon.csv',
  /** Quoted fields containing newlines and escaped quotes */
  quotedNewlines: 'quoted-newlines.csv',
  /** Missing required values, invalid email, mixed date formats, blank rows */
  messyContacts: 'messy-contacts.csv',
  /** Rows shorter and longer than the header */
  raggedRows: 'ragged-rows.csv',
  /** Two columns with the same header */
  duplicateHeaders: 'duplicate-headers.csv',
  /** Leading blank line, blank + whitespace-only lines between rows, a 3-line quoted field */
  lineNumbers: 'line-numbers.csv',
  /** Export: plain rows, CRLF, no trailing newline */
  exportBasic: 'export-basic.csv',
  /** Export: commas, quotes, a newline, edge spaces and a lone empty cell, all quoted */
  exportQuoting: 'export-quoting.csv',
  /** Export for European Excel: BOM, `;` delimiter, accents, a cell containing `;` */
  exportExcel: 'export-excel.csv',
  /** Export: cells that would run as spreadsheet formulas, neutralised with a leading ' */
  exportFormulas: 'export-formulas.csv',
  /** Export to .xlsx/PDF: XML specials (&, <, "), edge spaces, Bengali, emoji, a formula, a newline, a tab */
  exportXmlText: 'export-xml-text.csv',
  /** Cleanup: messy emails (case, mailto:, <>, domain typos, inner spaces) with expected values */
  cleanupEmails: 'cleanup-emails.csv',
  /** Cleanup: phones in national, international, 00 and extension forms, with a default country */
  cleanupPhones: 'cleanup-phones.csv',
  /** Cleanup: names in caps, hyphens, O', Mc, particles, mixed case, suffixes, roman numerals */
  cleanupNames: 'cleanup-names.csv',
  /** Cleanup: dates in ISO, D/M/Y, M/D/Y, ambiguous, month names, compact, Excel serial, impossible */
  cleanupDates: 'cleanup-dates.csv',
  /** Scheduler: touching, overlapping, zero-length, across-midnight and cross-resource events */
  schedulerEvents: 'scheduler-events.csv',
  /** Scheduler: recurrences across DST changes (London, New York), weekdays, intervals, month ends */
  schedulerDst: 'scheduler-dst.csv',
} as const

export type FixtureName = keyof typeof fixtures

export function fixturePath(name: FixtureName): string {
  return join(dir, fixtures[name])
}

export function readFixture(name: FixtureName): string {
  return readFileSync(fixturePath(name), 'utf8')
}
