/**
 * The Verde UI product line, in build order (see docs/catalogue.md). Shared by the header's
 * Products menu and the product ledger on the home page.
 */
export type Product = {
  name: string
  description: string
  /** Set once the product is live; products without a page are shown as coming soon. */
  url?: string
  free: string
  pro: string
}

export const products: Product[] = [
  {
    name: 'CSV Importer',
    description: 'Upload, column matching, validation and review for spreadsheet files.',
    url: '/csv-importer',
    free: 'Parsing, column mapper, validation, dropzone',
    pro: 'Excel, 100k+ rows, fix-errors grid, duplicates',
  },
  {
    name: 'Data Export',
    description: 'Let users download the rows they see, in the format they need.',
    free: 'CSV export, export button',
    pro: 'Excel and PDF, export dialog, presets',
  },
  {
    name: 'Resource Scheduler',
    description: 'Book people, rooms and equipment on a timeline.',
    free: 'Read-only timeline',
    pro: 'Drag-and-drop board, availability, booking flow',
  },
  {
    name: 'Bulk Edit',
    description: 'Change hundreds of records at once, with a preview and undo.',
    free: 'Selection state and bar',
    pro: 'Edit panel, change preview, audit log',
  },
  {
    name: 'Data Cleanup',
    description: 'Tidy phone numbers, emails, names and dates before they reach your database.',
    free: 'Normalisers for phone, email, name, date',
    pro: 'Duplicate finder, normalise panel',
  },
]
