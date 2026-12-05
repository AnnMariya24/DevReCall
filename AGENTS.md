# DevRecall contribution guide

## Product direction
DevRecall is the project context and control plane for software teams. The web app is the hosted workspace for project metadata, setup knowledge, documentation, decisions, and development history. The planned `dev` CLI links a local working folder to a DevRecall project, inspects supported project files, and syncs reviewed metadata. Git remains the source of truth for source code and code history; DevRecall complements Git and does not silently publish source code.

## Delivery roadmap
Implement the product in small, reviewable stages. Keep this roadmap current as stages land.

1. **Define the metadata contract and CLI workflow.** Documented in `docs/SERVICE_CONTRACT.md` with the proposed API, identity, facts/provenance, sync semantics, and conflict policy. Continue to keep the local CLI's `init`, `scan`, `add`, and `status` behavior aligned; unknown values stay empty and scans preview changes before applying them.
2. **Build a local CLI prototype.** Detect a limited set of project types and platforms from known files, show evidence and a confirmation preview, and save a local DevRecall link. Do not upload source files or secrets.
3. **Add authenticated service storage.** Partial foundation implemented: Supabase migration/RLS plus authenticated profile/project reads, project creation, and current-fact listing. Still required: configure a Supabase project, live database isolation tests, revision-safe fact writes and preview/apply, idempotency, and CLI pairing before remote sync. See `docs/adr/0001-postgres-and-managed-oidc.md` for the storage/auth decision.
4. **Connect the web workspace.** Put browser storage behind a data-access boundary and make the UI work with persistent service records while retaining a clearly labeled local demo mode.
5. **Add Git-aware context.** Start with explicit, read-only branch/status/commit summaries. Consider write actions only with clear previews and confirmation.
6. **Expand detectors and collaboration.** Add ecosystems, organizations, membership, permissions, and audit history as the data contract matures.

Do not claim later roadmap stages exist until they are implemented and verified. Keep each stage independently useful and document deferred capabilities.

## Commands
- `npm install` installs dependencies.
- `npm run dev` starts the local development server at http://localhost:3000.
- `npm run build` checks and builds the production app.
- `npm test` runs the Node test suite.
- `npm run cli -- <command>` runs the local CLI during development (once available).

## Product and safety rules
- Never put API credentials, passwords, signing passwords, private keys, tokens, or real customer data in source, demo records, logs, AI context, or exports.
- Never upload source code as part of metadata scanning or publishing. Read only explicitly supported project metadata files.
- Never mix context from different projects in project-aware recall or synchronization.
- A CLI scan must show detected values and evidence, distinguish unknown from verified, and preview changes before writing or syncing them.
- Do not overwrite manually entered values or remove values on a scan without an explicit user choice. Leave unknown values empty.
- Avoid reading `.env` contents, signing material, credential stores, and secret files. Strip or reject secret-looking configuration keys at every import/API boundary.
- The demo assistant must clearly identify itself and must not claim to be an AI response.
- Keep browser storage behind the application data model so a persistent service can replace it without changing UI behavior.
- Every visible control must have a working action and a useful empty, loading, or success state.
- Keep the CLI local-first until authentication, authorization, and a persistent API are implemented. Never embed service credentials in the CLI.
- Git actions that modify a repository must be explicit and confirmed; never commit, push, or publish code silently.

## Change workflow
- Preserve existing behavior while making focused changes.
- Use TypeScript types for persisted project records and validate changes with `npm test` and `npm run build` when available.
- Add tests for metadata detectors, secret filtering, scan previews, merge behavior, and project isolation.
- Keep demo data fictional and conspicuously labelled as sample data.
- Update README and the roadmap when a user-facing capability or stage changes.
