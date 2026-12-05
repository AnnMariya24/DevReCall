# DevRecall service contract (v1 proposal)

Status: contract proposal with a partial Supabase-backed API foundation. Full fact preview/apply, CLI pairing, and remote sync are not implemented yet.

## 1. Product boundary

DevRecall stores project context: project identity, structured metadata facts, documentation, decisions, and development notes. Git remains the authority for source code and commit history. The CLI may read supported project metadata files locally, but ordinary sync sends only user-approved, validated context. It never uploads source files, `.env` values, signing material, credential files, or a repository archive.

The same project can be accessed by its owner and explicitly authorized members. Every API query is scoped to an authenticated principal and a project membership. A project ID is an identifier, not an authorization token.

## 2. Contract conventions

- Base path: `/api/v1`.
- JSON uses UTF-8, camelCase fields, ISO-8601 UTC timestamps, and opaque UUID identifiers.
- All writes require authentication, authorization, schema validation, secret-key filtering, and size limits.
- Unknown or unobserved values are absent or `null`; they are never filled with guesses.
- API errors use `{ "error": { "code": "...", "message": "...", "requestId": "..." } }`.
- Clients must tolerate unknown additive response fields. Breaking changes require a new API version.
- Mutating requests accept `Idempotency-Key`; repeated use of a key with the same actor and route returns the original result.
- API responses and logs must not echo secret-looking values. Request bodies containing rejected secret fields must not be logged.

## 3. Core data model

### User

Identity is owned by the authentication provider. DevRecall stores a stable provider subject (`authSubject`), display profile fields needed by the product, and timestamps. Passwords and provider credentials are never stored in the application database.

### Project

```json
{
  "id": "uuid",
  "name": "Store Mobile",
  "description": null,
  "framework": "Flutter",
  "platforms": ["android", "ios"],
  "createdBy": "user-uuid",
  "createdAt": "2026-12-05T00:00:00Z",
  "updatedAt": "2026-12-05T00:00:00Z",
  "revision": 12
}
```

Project names are user supplied and may be renamed. `framework` and `platforms` may be unknown/empty. A project is not identified by name or local path; it has a stable server UUID.

### Project membership

`project_memberships(project_id, user_id, role, created_at)` with roles `owner`, `editor`, and `viewer`. V1 can expose only personal projects in the UI, but the authorization model is membership-based from the start. The project creator is the initial owner. Membership changes are an explicit later feature; no public-by-default projects.

### Fact

```json
{
  "id": "uuid",
  "projectId": "uuid",
  "key": "applicationId",
  "value": "com.example.store",
  "valueType": "string",
  "source": {
    "kind": "detector",
    "tool": "dev-cli",
    "toolVersion": "0.1.0",
    "file": "android/app/build.gradle"
  },
  "state": "current",
  "observedAt": "2026-12-05T00:00:00Z",
  "updatedBy": "user-uuid",
  "revision": 3,
  "createdAt": "2026-12-05T00:00:00Z",
  "updatedAt": "2026-12-05T00:00:00Z"
}
```

`source.kind` is `manual`, `detector`, or `import`. Detector evidence is a repository-relative path and detector identity/version, never a copied source excerpt. `state` is `current` or `archived`; deletion is explicit and revisioned. A fact value is a string in v1; `valueType` reserves a path to typed values later. Stable keys are lowercase namespaced identifiers (e.g. `android.applicationId`, `ios.bundleIdentifier`, `runtime.flutterVersion`), not display labels. `observedAt` is distinct from server `updatedAt`.

### Document and development note

Documents and notes are separate project-scoped records with an ID, title, body, tags, source (`manual` or `cli`), author, timestamps, and revision. Bodies are size-limited Markdown/plain text and secret-scanned. There is no arbitrary attachment or source-code upload in v1.

### Revision

Every accepted create/update/archive operation creates an append-only revision with entity type/ID, project ID, monotonically increasing entity revision, actor, source client, timestamp, operation, and before/after values subject to retention and redaction policy. Revision history is for recovery and conflict review, not a guarantee that credentials should ever be accepted. Secret checks run before persistence.

### Local link file

The local `.devrecall/project.json` should eventually use:

```json
{
  "schemaVersion": 1,
  "instance": "https://app.devrecall.example",
  "projectId": "server-project-uuid",
  "linkedAt": "2026-12-05T00:00:00Z"
}
```

It contains no access or refresh token. Ignore `.devrecall/auth.json` and any local credential cache in Git. Current prototype IDs beginning `local-` are not server project IDs and must not be treated as remotely linkable without an explicit migration/link flow.

## 4. HTTP API endpoints

All project routes enforce membership and role checks on the server. No endpoint accepts a filesystem path or source file.

| Method and route | Purpose | Access |
| --- | --- | --- |
| `GET /api/v1/me` | Current DevRecall profile and effective auth subject | Authenticated |
| `GET /api/v1/projects?cursor=&limit=` | List projects visible to the caller | Member |
| `POST /api/v1/projects` | Create a project; creator becomes owner | Authenticated |
| `GET /api/v1/projects/{projectId}` | Read project summary and current revision | Member |
| `PATCH /api/v1/projects/{projectId}` | Update name/description; requires `If-Match` project revision | Editor/owner |
| `GET /api/v1/projects/{projectId}/facts?cursor=&limit=` | List current facts, cursor paginated | Member |
| `POST /api/v1/projects/{projectId}/facts:preview` | Validate proposed fact batch and return a non-mutating diff | Editor/owner |
| `POST /api/v1/projects/{projectId}/facts:apply` | Apply explicitly approved preview with base revisions and idempotency key | Editor/owner |
| `PATCH /api/v1/projects/{projectId}/facts/{factId}` | Edit one fact; requires `If-Match` fact revision | Editor/owner |
| `DELETE /api/v1/projects/{projectId}/facts/{factId}` | Archive fact, not hard-delete; requires `If-Match` | Editor/owner |
| `GET /api/v1/projects/{projectId}/revisions?cursor=&limit=` | Read revision history, cursor paginated | Member |
| `GET /api/v1/projects/{projectId}/revisions/{revisionId}` | Read one revision/diff | Member |
| `POST /api/v1/cli/link-codes` | Create short-lived, one-use CLI pairing code for a selected project | Authenticated user |
| `POST /api/v1/cli/token` | Exchange pairing code for a scoped CLI session | One-use code; rate limited |
| `POST /api/v1/cli/sessions:revoke` | Revoke current CLI session | Authenticated session |

Documents/notes get analogous project-scoped `GET/POST/PATCH/DELETE` endpoints after fact sync is stable. Team/membership endpoints, Git endpoints, webhooks, file uploads, and repository hosting are out of v1.

### Implemented API subset

The current code implements `GET /me`, `GET/POST /projects`, `GET /projects/{projectId}`, and `GET /projects/{projectId}/facts`. These routes require a Supabase user access token as `Authorization: Bearer …`, verify it via Supabase Auth, and query PostgREST with the same caller token so PostgreSQL row-level security filters each project. Project creation uses the transactional `create_project_with_owner` database function. Fact writes, project edits, the preview/apply endpoints, idempotency handling, and CLI pairing remain pending. The API fails with `503 SERVICE_NOT_CONFIGURED` until `SUPABASE_URL` and `SUPABASE_ANON_KEY` are configured on the server.

### Preview/apply payloads

Preview request:

```json
{
  "clientMutationId": "uuid",
  "baseProjectRevision": 12,
  "facts": [
    {
      "key": "android.applicationId",
      "value": "com.example.store",
      "source": { "kind": "detector", "tool": "dev-cli", "toolVersion": "0.1.0", "file": "android/app/build.gradle" },
      "observedAt": "2026-12-05T00:00:00Z",
      "baseFactRevision": 3
    }
  ]
}
```

Response items have `action: add | update | unchanged | conflict | rejected`, existing/proposed summaries, reason, and a short-lived `previewId`. Rejected items never echo the submitted value. Apply submits `previewId`, selected fact keys/actions, and expected project/fact revisions. The server revalidates the preview, authorization, revisions, and safety policy inside one transaction; preview is not a reservation.

## 5. Authentication and CLI pairing

1. The user signs into the web app through a managed OIDC-compatible provider using authorization code flow with PKCE. The app uses secure, HTTP-only, same-site cookies for its browser session. Provider admin/service credentials stay server-side.
2. `dev login` opens the system browser to a DevRecall pairing page. If no browser is available, it prints a short-lived URL/code for manual entry; it never asks users to paste a long-lived provider token.
3. The user authenticates in the browser, selects/creates a project, and explicitly approves pairing. The service creates a cryptographically random, one-use code with a short expiry (target 5 minutes), bound to user, project, requested scopes, and CLI client.
4. The CLI exchanges the code over TLS. The code is atomically consumed. The server returns a short-lived access token and rotating refresh credential scoped to the approved account/project permissions. Refresh-token reuse revokes the session family.
5. Tokens are stored in the OS credential manager (Windows Credential Manager, macOS Keychain, Linux Secret Service). If unavailable, CLI explains the risk and requires an explicit opt-in to a user-only local credential file with restrictive permissions. Tokens never go into `.devrecall/project.json`, command arguments, shell history, or logs.
6. `dev logout` revokes the session and clears local tokens. Users can list/revoke CLI sessions from account settings.
7. Every request validates token expiry, audience, scopes, user status, project membership, role, and resource project ID. Short-lived access token target: 10 minutes; refreshable CLI session target: 30 days with rotation and revocation. Final durations are deployment configuration.

Web sessions and CLI sessions are separate clients. Browser cookies are not copied into the CLI. The CLI has no embedded client secret. Pairing codes are never sufficient after one use or expiry.

## 6. Conflict and merge policy

- **Preview before apply:** `dev publish`/`dev sync` first fetches remote revisions and posts a scan batch to `facts:preview`. CLI displays add/update/unchanged/conflict/rejected rows, provenance, and safe value differences. Nothing mutates until the user confirms selected changes.
- **Add:** a missing remote fact can be added after confirmation.
- **Unchanged:** same canonical key and value produces no new fact revision; observation metadata can advance only under an explicit policy.
- **Manual versus detected:** manual facts are protected from automatic replacement by detected facts. A differing scan is a conflict; user may keep the manual value, accept the detected value (which records it as the new revision), or save it as a separate candidate only if the schema later supports multiple candidates.
- **Same field edited on web and CLI:** optimistic concurrency uses fact `revision`/`If-Match`. If the supplied base revision is stale and the current value differs from both base and proposed values, return `409 FACT_CONFLICT` with safe current/proposed summaries and revision IDs. Never silently last-write-wins.
- **Deletion/missing scan:** absence from a scan means “not observed,” not delete. Only explicit archive action from an authorized user can retire a fact; it is revisioned and recoverable.
- **Project revision moved:** if the project advanced since preview, apply returns `409 PREVIEW_STALE`; client reloads and builds a new preview. Apply is atomic for selected changes; one conflict prevents partial mutation unless the user explicitly selects a conflict-free subset in a refreshed preview.
- **Retries:** idempotency keys make network retries safe. Server rechecks authorization and safety on apply even if preview was accepted moments earlier.
- **Canonicalization:** key normalization is deterministic and documented; values are compared as exact strings after Unicode normalization and trimming only where the field definition explicitly allows it. No fuzzy “equivalent” guesses.

## 7. Validation, privacy, and operational requirements

- Allowlist fact keys/value sizes and provenance fields; validate repository-relative evidence paths (no absolute paths, traversal, or source excerpts).
- Reject secret-looking keys and scan values for common credential patterns at CLI and server boundaries. Do not claim scanning catches every secret; never intentionally collect secret files.
- Enforce per-request/body limits, pagination bounds, rate limits on auth/pairing and writes, CSRF protection for cookie-authenticated mutations, and CORS allowlists.
- Use parameterized queries and row-level/transactional authorization. Add automated cross-project access tests for every route.
- Use TLS, encrypted managed database backups, tested restore procedures, security event logging without request bodies, account/project deletion and export flows, and a documented retention policy before general availability.
- Do not log tokens, codes, fact values that fail safety checks, note/document bodies, or customer source material.

## 8. Initial PostgreSQL shape

Suggested tables: `profiles`, `projects`, `project_memberships`, `project_facts`, `project_documents`, `project_notes`, `entity_revisions`, `cli_pairing_codes`, `cli_sessions`, `idempotency_records`. Foreign keys include `project_id`; unique membership `(project_id,user_id)`; unique current fact `(project_id,key)`; indexes for caller-visible project listing and project/revision chronology. Mutations and revision creation occur in one database transaction. Keep provider-specific auth IDs behind `profiles.auth_subject`.

## 9. Open decisions before implementation

1. Select hosting region, data residency, and deployment target.
2. Confirm Supabase vs separately hosted PostgreSQL plus an OIDC provider based on team skills, pricing, and operational needs.
3. Decide whether v1 includes only individual accounts or an invite-based private beta; membership tables support either.
4. Set retention, account deletion, backup retention, and support access policies.
5. Publish the CLI package name and supported Node versions; the current prototype uses Node's built-in TypeScript stripping and is not yet a distributable CLI.
