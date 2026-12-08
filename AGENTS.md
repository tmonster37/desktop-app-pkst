# MAIN Smart Parking — Agent instructions

Communicate with the user in Vietnamese. Use English code identifiers and English in AGENTS.md files.

## System and ownership

- `frontend/`: Next.js, React and TypeScript website. `desktop/`: independent Windows Electron, React, TypeScript and Electron Vite client.
- `backend/`: Spring Boot/Java 21 owns authentication, authorization, parking admission, session state and payments. PostgreSQL is accessed through the backend and migrated with Flyway.
- `firmware/`: ESP32 handles RFID, sensors and gate actuation over the existing REST/JSON protocol. `infra/`, Compose and `scripts/` run the system. `docs/` holds the knowledge base.
- Treat unknown/stale occupancy as unknown. A scan decision is not proof of physical gate motion. A pending order is not payment. Preserve ownership checks and contract compatibility across clients.
- Web uses the shared API. Desktop will use the same API when its client is implemented. Desktop has no direct database or ESP32 access. See the [verified architecture](docs/ARCHITECTURE.md).

## Session workflow

1. Read this file, the applicable module AGENTS.md and the root README.
2. Read [status](docs/PROJECT_STATUS.md), [roadmap](docs/DEVELOPMENT_PLAN.md) and [architecture](docs/ARCHITECTURE.md).
3. Check Git status and recent commits. Inspect the actual implementation and affected contracts.
4. Identify the approved task, outline the smallest viable change and implement it.
5. Run relevant tests, lint and builds. Review the diff, then update PROJECT_STATUS with the actual results, changed files, open issues and next task.

## Engineering rules

- Follow module conventions and reuse compatible code. Keep changes focused. Preserve user edits, current Web behavior and existing clients.
- Backend API, database schema and firmware changes require explicit scope and an integration review. Never fabricate APIs, data, test status or hardware behavior.
- Keep secrets out of Git, docs and logs. Use example files with placeholders and the approved local configuration. Keep authorization server-side.
- Work on a topic branch. `origin` is the user's repository and `upstream` is the source repository. Target the intended development branch for reviews. Do not force push or merge into main without approval.
- Update affected contracts or knowledge docs along with behavior changes. Link to the source and distinguish existing behavior from proposals. Record material decisions in DECISIONS.

Done means reviewed scope, verified user-facing behavior or documentation, evidence of relevant checks, and an honest handoff with any pending items.
