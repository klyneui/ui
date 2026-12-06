# Klyne UI

**The hard components, done right.** Production-ready shadcn components for data-heavy apps —
installed with the shadcn CLI, owned by you.

## CSV Importer

```bash
npx shadcn@latest add @klyneui/column-mapper
```

- ⚡ Handles real-world files: BOM, `;` delimiters, quoted newlines, ragged rows, duplicate headers
- 🧭 Auto-maps columns (`E-Mail` → `email`, `Mobile` → `phone`)
- ✅ Validates with any [Standard Schema](https://standardschema.dev) library — zod, valibot, arktype
- 🧩 Copy-and-own: installs into your codebase via the shadcn CLI

📚 Docs & live demo: https://example.com

Need the full import wizard, Excel support, fix-errors grid and backend adapters? See **[Klyne UI Pro](https://example.com/pricing)**.

## Development

```bash
bun install
bun run dev        # docs + demo on http://localhost:3000
bun run test
```

> This repository is a read-only mirror of Klyne UI's free packages. Issues and PRs are welcome —
> accepted PRs are merged through the main repo and synced back here.

MIT © Klyne UI
