import { useRecordsTable, type RecordColumn } from '@/hooks/use-records-table'

interface Release {
  version: string
  name: string
  downloads: number
}

const releases: Release[] = [
  { version: '3.2.0', name: 'Faceted filters', downloads: 1840 },
  { version: '3.1.2', name: 'Date range fixes', downloads: 920 },
  { version: '3.1.0', name: 'Column picker', downloads: 2310 },
  { version: '3.0.0', name: 'Records table', downloads: 4120 },
  { version: '2.9.1', name: 'Inline edit', downloads: 760 },
  { version: '2.9.0', name: 'Upload queue', downloads: 1505 },
  { version: '2.8.0', name: 'Usage meter', downloads: 1190 },
]

const columns: RecordColumn<Release>[] = [
  { id: 'name', header: 'Name', value: (r) => r.name },
  { id: 'downloads', header: 'Downloads', value: (r) => r.downloads, type: 'number' },
]

const button =
  'rounded-md border px-2.5 py-1 text-sm hover:bg-muted disabled:pointer-events-none disabled:opacity-50'

/** Plain elements and prop getters only: the labels, aria-sort and paging come from the hook. */
export default function UseRecordsTableListDemo() {
  const list = useRecordsTable({ rows: releases, columns, pageSizes: [4], searchDelay: 0 })

  return (
    <div className="flex w-full max-w-md flex-col gap-3 text-sm">
      <input
        {...list.getSearchInputProps({ placeholder: 'Search releases…' })}
        className="bg-background h-8 rounded-md border px-2.5"
      />
      <div className="flex gap-2" role="group" aria-label="Sort">
        {columns.map((column) => (
          <button key={column.id} {...list.getSortButtonProps(column.id)} className={button}>
            {column.header}
            {list.getSort(column.id) === 'asc' && ' ↑'}
            {list.getSort(column.id) === 'desc' && ' ↓'}
          </button>
        ))}
      </div>
      <ul className="divide-y rounded-md border">
        {list.rows.map((release) => (
          <li key={release.version} className="flex items-center justify-between gap-3 px-3 py-2">
            <span>
              <span className="text-muted-foreground font-mono text-xs">{release.version}</span>{' '}
              {release.name}
            </span>
            <span className="tabular-nums">{release.downloads.toLocaleString('en-US')}</span>
          </li>
        ))}
        {list.total === 0 && (
          <li className="text-muted-foreground px-3 py-6 text-center">No releases</li>
        )}
      </ul>
      <div className="text-muted-foreground flex items-center justify-between">
        <span>{list.summary}</span>
        <span className="flex gap-2">
          <button {...list.getPreviousPageProps()} className={button}>
            Previous
          </button>
          <button {...list.getNextPageProps()} className={button}>
            Next
          </button>
        </span>
      </div>
    </div>
  )
}
