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

## Local `dev` CLI prototype

The first CLI prototype is local-only. From a project directory, run `npm run cli -- scan` to preview supported metadata, `npm run cli -- init` to create a `.devrecall/project.json` local link after confirmation, `npm run cli -- add` to save a manually entered non-secret fact, or `npm run cli -- status` to view the link. It currently detects basic Flutter, React Native, React, Next.js, and Node.js project identity, with limited Flutter Android/iOS identifiers. It reads manifests and platform project files only; it does not upload source code, connect to an API, authenticate, or run Git commands. Detected values are evidence from files, not a guarantee that the project builds.

To try the CLI from this repository:

```bash
npm run cli -- --help
npm run cli -- scan
```

The staged product roadmap and safety requirements are in [`AGENTS.md`](AGENTS.md).

## Proposed hosted service contract

The version 1 project/fact API, CLI browser-pairing flow, revision and conflict policy, validation requirements, and open deployment decisions are documented in [`docs/SERVICE_CONTRACT.md`](docs/SERVICE_CONTRACT.md). The database and authentication recommendation is recorded in [`docs/adr/0001-postgres-and-managed-oidc.md`](docs/adr/0001-postgres-and-managed-oidc.md). The service foundation is partial; see its current implementation status below.

### Service foundation status

The API foundation has `GET /api/v1/me`, project list/create/read routes, and current-fact listing routes. It reads the Supabase URL and Publishable key from `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or compatible server aliases), plus a Supabase user access token in the request's Bearer header. Apply migrations `0001_project_service.sql` and `0002_require_totp_aal2.sql` to a Supabase project with Auth enabled before using it. Database row-level security scopes records to project membership and requires an AAL2 token. CLI login, fact writes/sync, conflict preview/apply, remote dashboard data integration, and live-database isolation tests remain future work.

Supabase browser/server SSR helpers and session-refresh middleware are present. Copy `.env.example` to `.env.local` and fill in the Supabase Project URL and Publishable key. `.env.local` is gitignored. The web dashboard still uses local storage rather than the API; remote data integration remains future work.

The app includes email/password sign-in and sign-up, TOTP authenticator enrollment with QR/manual setup key, a TOTP challenge page, and sign-out. Middleware redirects signed-out users to `/login`, users without a verified TOTP factor to `/mfa/setup`, and password-only sessions to `/mfa/verify`. Configure Supabase Auth URL Configuration with Site URL `http://localhost:3000` and allow both `http://localhost:3000/auth/callback` and `http://localhost:3001/auth/callback` for local email-confirmation redirects; enable TOTP enrollment and verification in Auth MFA settings. Apply both migrations in order (if `0001` was already applied, apply only `0002`). Dashboard data remains account-namespaced in local storage until remote data integration is complete; Settings includes a control to clear browser localStorage.

## Sample data

The included Emirates Concrete ERP, FreshCart Mobile, and SwiftDelivery projects are fictional presentation data. Some SwiftDelivery values are explicitly marked as samples. Replace them with verified project details for real use.

## Challenge evidence pack

See [`docs/CHALLENGE_EVIDENCE.md`](docs/CHALLENGE_EVIDENCE.md) for the eight-stage lifecycle record, capability list, model disclosure, release checklist, and submission notes.

## License

No license has been selected yet. Add one before accepting external contributions or presenting the source as open source.
