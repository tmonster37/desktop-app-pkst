# Backend module

Read the [verified system architecture](../docs/ARCHITECTURE.md) for runtime boundaries, API ownership and data flows.

- Spring Boot modules under `vn.parking` include auth, users, cards, parking, devices, payments and audit. Controllers accept record DTOs and delegate to services. Persistence uses the JPA EntityManager via `common/Store`; list projections and filters live in `QueryService`. Entities live in `model`.
- Keep domain rules in services and preserve transaction/locking boundaries, idempotency and constraints. Validate RFID and device identity before attendance decisions. Keep OPEN/CLOSED/VOIDED transitions, capacity and stale state rules server-side.
- REST operations use `/api/v1` with Spring Security sessions and CSRF for human clients, ADMIN for admin routes and ownership checks in services. Device headers and signed webhook verification are separate contracts.
- Keep JSON error codes and response shapes compatible. Follow `Problem` and `Errors`; do not expose persistence objects or internal data in responses. Update contract docs if an approved API change requires it.
- Do not edit applied Flyway migrations. Use a new version for approved changes and preserve PostgreSQL checks and indexes; verify entity mappings against migration.
- Use Maven with Java 21. Run targeted or full backend suites as appropriate. Include authorization, idempotency and data-integrity checks when touched and verify Web and firmware compatibility.
