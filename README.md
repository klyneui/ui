# Klyne UI

**The hard components, done right.** Production-ready shadcn components for data-heavy apps —
installed with the shadcn CLI, owned by you.

📚 Docs & live demo: https://example.com

## CSV Importer

Everything you need to let people import a spreadsheet into your app: parse the file, match its
columns to your fields, validate every row, and show what will be imported.

Add the registry to your `components.json`:

```json
{
  "registries": {
    "@klyneui": "https://example.com/r/{name}.json"
  }
}
```

Then add what you need:

```bash
npx shadcn@latest add @klyneui/use-csv-import @klyneui/file-dropzone @klyneui/column-mapper @klyneui/validation-preview
```

| Item                             | What it is                                                                                                              |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `@klyneui/importer-core`         | Framework-free engine: CSV parsing, column auto-mapping, validation, clean/rejected CSV export                          |
| `@klyneui/use-csv-import`        | Headless React hook: file → parse → auto-map → validate, with row editing and removal                                   |
| `@klyneui/file-dropzone`         | Drag-and-drop target and file picker with type and size checks. Keyboard accessible                                     |
| `@klyneui/column-mapper`         | Table UI to confirm or fix which file column feeds each field                                                           |
| `@klyneui/validation-preview`    | Every row as it will be imported, invalid cells marked with their errors                                                |
| `@klyneui/copy-button`           | Icon button that copies text to the clipboard, with success and failure states announced to screen readers              |
| `@klyneui/status-dot`            | Coloured status indicator with a text label: online, offline, syncing, failed, warning                                  |
| `@klyneui/expandable-text`       | Clamps long text to N lines and shows a Show more button only when it overflows                                         |
| `@klyneui/stepper`               | Step indicator for multi-step flows, with done, current and upcoming states                                             |
| `@klyneui/key-value-list`        | Label and value pairs with optional copy buttons, side by side or stacked                                               |
| `@klyneui/usage-meter`           | A used-of-limit meter with warning and over-limit states                                                                |
| `@klyneui/error-cell`            | Table cell content that shows a value and its validation errors in a tooltip                                            |
| `@klyneui/inline-edit`           | Click-to-edit text with save, cancel, validation and async save errors                                                  |
| `@klyneui/tags-input`            | Type or paste values as removable chips; splits pasted lists, with validation and a limit                               |
| `@klyneui/json-viewer`           | Collapsible, searchable JSON tree with counts, keyboard navigation, and copy value or path on every row                 |
| `@klyneui/unsaved-changes-guard` | Warns before leaving a page with unsaved edits: a beforeunload hook and a confirm dialog for any router                 |
| `@klyneui/upload-queue`          | Several files at once with per-file progress, retry, cancel and remove. A headless hook plus a multi-file dropzone view |

- ⚡ Handles real-world files: BOM, `;` and tab delimiters, quoted newlines, ragged rows,
  duplicate headers
- 🧭 Auto-maps columns (`E-Mail` → `email`, `Mobile` → `phone`)
- ✅ Validates with any [Standard Schema](https://standardschema.dev) library: zod, valibot, arktype
- 📄 Exports `clean.csv` and `rejected.csv` (failed rows with their errors, ready to fix and re-upload)
- 🧩 Copy-and-own: the code lands in your project, no runtime dependency on us

## Klyne UI Pro

The free components cover the import flow. **[Klyne UI Pro](https://example.com/pricing)** adds:

- **Import wizard**: upload → match columns → review → import, in one block
- **Excel files** (`.xlsx`) alongside CSV
- **Large files**: 100k+ rows read in a Web Worker, so the page never freezes
- **Fix-errors grid**: fix invalid cells in place, jump between errors, remove rows
- **Duplicates**: find rows that are the same record and merge them, with undo
- **Saving rows**: send rows to your backend in batches, with progress, retry and clear error
  messages. Ready-made for Next.js Server Actions, Prisma, Drizzle and Supabase

One-time licence, installed with the same shadcn CLI.

## Development

```bash
bun install
bun run dev        # docs + demo on http://localhost:3000
bun run test
```

> This repository is a read-only mirror of Klyne UI's free packages. Issues and PRs are welcome —
> accepted PRs are merged through the main repo and synced back here.

MIT © Klyne UI
