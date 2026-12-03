# Web module

Read the [verified system architecture](../docs/ARCHITECTURE.md) before changing Web routing, authentication or integrations.

- Next.js App Router uses `src/app/[[...slug]]/page.tsx` to render the client-side `ParkingApp`. Follow its pathname/router conventions and shared styles in `globals.css`.
- Keep local form and screen state in React. Preserve resource loading/error/retry behavior in `src/lib/useResource.ts` and the current navigation for USER and ADMIN.
- `src/lib/api.ts` calls relative `/api/v1` with the session cookie and the server-provided CSRF header for mutations. The initial identity check is `GET /me`. Backend role and ownership checks are authoritative.
- Reuse role-aware navigation ideas, status labels, date/money formatting, resource states and transport semantics for Desktop. Extract Next-independent units only when needed. Do not copy Next Link or next/navigation into Electron.
- Preserve keyboard access, labels, clear status text, responsive behavior and loading/empty/error states. Verify affected pages and run typecheck/build and relevant Playwright cases for behavioral edits.
