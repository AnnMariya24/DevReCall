# ADR 0001: PostgreSQL and managed OIDC authentication

- **Status:** Proposed
- **Date:** 2026-12-05
- **Decision owners:** DevRecall maintainers

## Context

DevRecall needs durable project context shared by its web app and a CLI. Projects contain structured facts, documents, notes, memberships, and ordered revisions. The service must isolate projects by authorization, support atomic conflict-aware updates, and retain revision history. The CLI must authenticate without embedding a client secret or storing credentials in its project link file.

The current app is a localStorage demo and has no account service or server database. Provider-specific choices therefore remain reversible until a deployment environment and budget are selected.

## Decision

Use **PostgreSQL** as the canonical application database and a **managed OIDC-compatible identity provider** for authentication. Keep application authorization, membership, validation, revision creation, and conflict rules in DevRecall's server-side service layer. Do not make the browser or CLI a trusted database client.

For an early hosted MVP, evaluate **Supabase Auth + managed PostgreSQL** as the default candidate because it bundles managed Postgres, authentication, migrations, and row-level security in one service. Use the server-side API for business writes; use RLS as defense in depth. Keep provider auth subjects in an adapter/profile table and avoid coupling the product contract to Supabase-specific user IDs or SDK types.

The CLI uses browser-based pairing with PKCE/one-time codes and scoped, revocable CLI sessions. It does not use a provider service key, embedded OAuth client secret, or a browser cookie copied from the web app.

## Rationale

- Project, membership, fact, and revision relationships are relational and benefit from foreign keys, constraints, transactions, and mature backup tooling.
- Postgres transactions make applying a selected sync batch and writing its revisions atomically straightforward.
- Unique constraints can enforce one current fact per project/key and prevent duplicate membership or idempotency records.
- Managed authentication avoids building password storage, account recovery, MFA, and provider security operations in the application.
- A provider-neutral application contract keeps a future move to another Postgres host or OIDC provider possible.
- Server-side authorization remains authoritative, while database row-level controls provide an additional containment layer.

## Alternatives considered

### SQLite/local files only

Excellent for a single-user offline tool, but does not solve multi-device hosted sync, account access, or shared project authorization. Retain local mode for development/offline behavior, not as the hosted source of truth.

### Document database

Flexible records, but project memberships, unique fact identity, atomic batch application, and ordered revision queries fit relational constraints more directly. Reconsider only if workload evidence shows a meaningful advantage.

### Self-managed authentication

Rejected for the initial product because password handling, account recovery, MFA, abuse mitigation, and security operations would distract from core project sync and increase risk.

### Direct browser/CLI access to the database provider

Rejected as the sole authorization boundary. It couples clients to provider details and makes validated preview/apply semantics, secret filtering, auditing, and atomic conflict handling harder to centralize. Provider RLS can still be used as defense in depth for server access.

### Supabase-specific application model

Rejected. Supabase is a deployment candidate, not part of the public resource contract. Keep auth, persistence, and API interfaces behind adapters so a move is possible without changing CLI semantics.

## Consequences

### Positive

- Strong relational integrity and transactional sync behavior.
- Managed identity reduces credential-handling responsibility.
- Clear server-side boundary for authorization, secret filtering, idempotency, and revisioning.
- Local demo can continue to function without credentials while the hosted mode matures.

### Costs and risks

- Managed database/auth introduces ongoing cost, provider dependency, and operational configuration.
- A service API and migration process must be built and maintained.
- RLS policies are security-critical and require automated cross-project authorization tests.
- CLI pairing, refresh-token rotation, revocation, and secure OS credential storage add platform-specific work.
- Data residency, retention, deletion, backup, and incident-response policies must be decided before real customer use.

## Revisit when

Revisit this decision before launch if hosting constraints require another region/provider, pricing becomes unsuitable, organizations require a specific identity system, or deployment policy forbids the selected managed service. Reassess storage only with measured query/scale constraints, not preemptively.

## Implementation guardrails

1. No production data until authorization, project-isolation tests, backups, restore tests, and deletion/export behavior exist.
2. All writes pass through server validation and produce a revision in the same transaction.
3. Keep provider credentials server-only; use no service key in browser bundles or the CLI.
4. Apply secret rejection at input boundaries and avoid request-body logging.
5. Continue local demo mode with fictional, labeled data.
