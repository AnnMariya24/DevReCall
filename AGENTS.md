# DevRecall contribution guide

## Project purpose
DevRecall is a browser-first project memory workspace for developers. Its demo mode stores fictional or user-entered project data in localStorage so the core experience works without external services.

## Commands
- `npm install` installs dependencies.
- `npm run dev` starts the local development server at http://localhost:3000.
- `npm run build` checks and builds the production app.
- `npm test` runs the Node test suite.

## Safety and product rules
- Never put API credentials, passwords, signing passwords, private keys, or real customer data in source, demo records, logs, AI context, or exports.
- Never mix context from different projects in project-aware recall.
- The demo assistant must clearly identify itself and must not claim to be an AI response.
- Do not claim unknown values are verified or incompatible. Leave unsaved values empty.
- Validate imported JSON and strip secret-looking configuration keys before saving it.
- Keep browser storage behind the application data model so a persistent service can replace it without changing UI behavior.
- Every visible control should have a working action and a useful empty, loading, or success state.

## Change workflow
- Preserve existing behavior while making focused changes.
- Use TypeScript types for persisted project records and validate changes with `npm test` and `npm run build` when available.
- Keep demo data fictional and conspicuously labelled as sample data.
