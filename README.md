# DevRecall

**Every project has its own setup. Never forget it again.**

DevRecall is a developer project memory workspace for environment setup, design tokens, documentation, development history, comparison, recovery briefs, and project-scoped recall.

## Run locally

Requirements: Node.js 20.9 or newer and npm.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The sample workspace is loaded on first visit. Project data persists in the current browser using localStorage. Use **Settings → Restore sample workspace** to reload the fictional sample projects.

```bash
npm test
npm run build
npm start
```

## What works

- Project creation, editing, searching, favorites, archive, and delete.
- Project-specific Flutter, Android, iOS, and integration configuration with completeness tracking and copy actions.
- Design DNA with editable HEX colours and a live swatch preview.
- Markdown-friendly project documentation and chronological development logs.
- Side-by-side configuration comparison, with missing values called out.
- Project recovery briefings, copyable and downloadable as Markdown.
- Project and workspace JSON export, Markdown export, and validated JSON import/merge preview.
- Project-scoped demo recall that searches saved fields and documents. It does not claim to call an AI model.
- Keyboard global search (`Ctrl+K` / `⌘K`) and responsive navigation.

## Storage and integrations

The current runnable MVP is local-first. It does not require Supabase or OpenAI credentials. Each project is kept in browser localStorage. Clearing browser storage removes the local workspace, so use **Settings → Download workspace JSON** for a backup.

Supabase authentication/database and a server-side OpenAI Responses API route are not configured in this starter. Do not enter passwords, signing credentials, API keys, or private keys into project notes or configuration.

## Sample data

The included Emirates Concrete ERP, FreshCart Mobile, and SwiftDelivery projects are fictional presentation data. Some SwiftDelivery values are explicitly marked as samples. Replace them with verified project details for real use.

## Challenge evidence pack

See [`docs/CHALLENGE_EVIDENCE.md`](docs/CHALLENGE_EVIDENCE.md) for the eight-stage lifecycle record, capability list, model disclosure, release checklist, and submission notes.

## License

No license has been selected yet. Add one before accepting external contributions or presenting the source as open source.
