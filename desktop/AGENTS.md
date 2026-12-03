# Desktop module

Read the [verified system architecture](../docs/ARCHITECTURE.md) for the current Electron boundary and shared backend integration plan.

- Use Electron, React, TypeScript and Electron Vite. Main owns window lifecycle, trusted backend access if needed, and OS integration. Preload exposes a narrow typed API with contextBridge. Renderer owns UI, routes and state. Keep the application renderer local in packaged builds.
- Require `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. Validate IPC input and sender, allowlist channels and trusted navigation. Never expose raw ipcRenderer, disable webSecurity, bypass certificate errors, store plaintext passwords or hardcode secrets. Harden the template before integration.
- Reuse the shared Spring Boot API and its session/CSRF contract. Verify a safe approach for packaged Electron origins; do not wrap the Web site as the product or connect directly to PostgreSQL.
- Planned tools: React Router (HashRouter for packaged local HTML where appropriate), Axios for transport, TanStack Query for server state, Zustand for shared client state, Lucide React for icons and Recharts for charts. Introduce each only when needed. Electron Builder is configured in the scaffold.
- Maintain keyboard navigation, focus, accessible states and status text. Distinguish unknown, stale and offline data. Poll without overlaps or endless retries. Use UI UX Pro Max and Taste as design references when available and appropriate for an operational application.
- Reuse the semantic CSS tokens and shared controls described in the [Desktop design system](docs/DESIGN_SYSTEM.md). Keep illustrative data in the development showcase, and preserve browser accessibility and theme contrast in new screens.
- Run typecheck/build, inspect the actual Windows window and verify packaging on Windows for release changes. See [status](../docs/PROJECT_STATUS.md) and [roadmap](../docs/DEVELOPMENT_PLAN.md).
