# Build with Codex — DevRecall evidence pack

## Project

**DevRecall — Every project has its own setup. Never forget it again.**

DevRecall is a local-first project memory workspace for developers who maintain multiple codebases. It stores project setup, design decisions, documentation, and development history in a project-scoped model.

## Lifecycle stages

### 1. Understand

The source brief described context loss when switching between client projects: SDK versions, build tools, package IDs, integrations, brand rules, release steps, and decisions get scattered. The app treats those as distinct project records and keeps recall scoped to the selected project.

### 2. Plan

The MVP prioritizes a working project vault, environment manager, project comparison, documentation, project-scoped recall, recovery briefing, and portable export. Local browser persistence keeps the app runnable without paid services. Supabase and server-side OpenAI are documented as future integrations rather than simulated as already connected.

### 3. Build

Implemented with Next.js App Router, React, TypeScript, and a custom dark workspace UI. The data model includes projects, configuration maps, design values, documents, and development logs. The app includes fictional sample data and desktop/mobile layouts.

### 4. Test

Run `npm test` and `npm run build`. Manual smoke-check checklist:

- Create and edit a project; reload and confirm it persists.
- Edit a configuration value and copy it.
- Change a Design DNA colour and confirm the preview changes.
- Add documentation and a development log.
- Compare two projects; confirm missing values are labelled.
- Ask Recall a question and confirm its answer is based only on the selected project.
- Export Markdown and JSON; import a JSON backup and review the merge preview.
- Check the layout at mobile and desktop widths.

### 5. Review

Review focus: user-entered values remain the source of truth; unknown values are shown as missing; comparison does not infer incompatibility; demo recall is explicitly labelled; project context is selected before recall; import filters secret-looking configuration keys; and sample project names/data are fictional.

### 6. Document

Setup and capability documentation is in `README.md`. Contribution and safety guidance is in `AGENTS.md`. This file records the lifecycle evidence and outstanding release requirements.

### 7. Ship

Runnable local release: `npm install && npm run dev`, then open `http://localhost:3000`. A public GitHub repository and hosted URL have not been created by this workspace build. Before public submission, choose a repository, add a license, push the source and commit history, and deploy to a host such as Vercel.

### 8. Automate

No scheduled task or GitHub Action is configured yet. A useful next automation is a GitHub Actions workflow that installs dependencies, runs `npm test`, and runs `npm run build` on pull requests and pushes.

## Capabilities in this build

- Project create, edit, search, favorite, archive, delete, and workspace navigation.
- Environment values and completeness indicator.
- Design DNA values and HEX swatch preview.
- Markdown-friendly documentation and development history.
- Configuration comparison with same, different, and missing states.
- Selected-project-only demo recall with saved source attribution.
- Resume briefing generation and Markdown/JSON export/import.
- Browser persistence and fictional sample workspace.

## Models and services used

- **Model:** OpenAI model/API calls are not configured; demo recall uses local matching logic.
- **Database/auth:** Supabase is not configured; data is stored in browser localStorage.
- **Build stack:** Next.js, React, TypeScript, and Lucide icons.

## Public submission checklist

- [ ] Create a new public GitHub repository and push source plus commit history.
- [ ] Include `AGENTS.md`, tests, and a license.
- [ ] Add CI for tests and production build.
- [ ] Deploy and record a public project URL, or publish a runnable release.
- [ ] Confirm the repository contains no confidential employer code, customer data, or credentials.
- [ ] Replace or retain clearly fictional sample data.
