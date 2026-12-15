# Technical Decisions (ADR Log): HomeCare

This file records major architectural and technical decisions made across the project lifecycle.

---

## ADR-001: NestJS Modular Monolith over Microservices
- **Date:** 2026-12-15
- **Status:** Proposed (Phase 1)
- **Context:** HomeCare requires strong transactional integrity across provider slot locking, booking transitions, M-Pesa payment reconciliation, and versioned clinical records.
- **Decision:** Build `apps/api` as a strict modular monolith in NestJS with domain-isolated modules and a shared PostgreSQL database accessed via Prisma ORM.
- **Consequences:** Faster development, ACID transactions, simplified local dev and deployment, lower operational risk. Domain services communicate through defined module interfaces so heavy modules (e.g., Notifications) can be extracted later if scale demands it.

## ADR-002: Monorepo Workspace Layout with npm Workspaces
- **Date:** 2026-12-15
- **Status:** Proposed (Phase 1)
- **Context:** Node.js `v22.23.2` and `npm 10.9.8` are installed natively on the workstation without requiring global `pnpm` or `yarn`.
- **Decision:** Use npm workspaces (`apps/api`, `apps/web`, `packages/shared-types`) at the repository root, alongside `apps/mobile` (Flutter) and `infra/`.
- **Consequences:** Zero extra package-manager installation friction for TypeScript apps while sharing strict DTO enums and state-machine constants via `packages/shared-types`.

## ADR-003: Keycloak (OIDC) + Backend RBAC/ABAC Policy Enforcement
- **Date:** 2026-12-15
- **Status:** Proposed (Phase 1)
- **Context:** Platform handles Sensitive Personal Data (health records) across 11 distinct user roles, requiring MFA for clinicians/admins and strict least-privilege separation between operational/finance admins and clinical records.
- **Decision:** Delegate credential storage, password resets, and MFA to Keycloak via OIDC/JWT, while enforcing fine-grained RBAC and resource-level ABAC (consent, active booking assignment, audited supervisor access) inside NestJS guards and services.
- **Consequences:** Avoids storing passwords in application tables and supports future enterprise SSO, while keeping clinical authorization logic tightly coupled to domain state in PostgreSQL.

## ADR-004: Append-Only / Versioned Clinical Documentation
- **Date:** 2026-12-15
- **Status:** Proposed (Phase 1)
- **Context:** Medico-legal accountability requires that finalized clinical records are never silently altered.
- **Decision:** Lock `clinical_notes` and `diagnoses` once a consultation is finalized; subsequent corrections create linked addendum rows (`supersedes_note_id`, `version_number`, `amendment_reason`) and generate immutable `audit_logs`.
- **Consequences:** Preserves complete medico-legal provenance for clinical audits and regulatory inspections.

## ADR-005: Safaricom Daraja Server-Side Verification & Financial Ledger
- **Date:** 2026-12-15
- **Status:** Proposed (Phase 1)
- **Context:** Client-reported M-Pesa completion is untrusted and susceptible to spoofing or callback duplication.
- **Decision:** Enforce `Idempotency-Key` on payment initiation, store `payments` + `transactions` ledger rows, validate Daraja callbacks server-side, and support STK Query reconciliation before transitioning bookings to `CONFIRMED`.
- **Consequences:** Prevents double-charging and unverified booking confirmations.

## ADR-006: Zero-Budget Prototype Revisions (Free-First MVP Stack)
- **Date:** 2026-12-15
- **Status:** Accepted (MVP Phase)
- **Context:** Initial pitch-ready MVP has a zero-budget constraint and local Windows environment lacks Docker/PostgreSQL.
- **Decision:**
  1. Use Prisma ORM with SQLite (`apps/api/prisma/dev.db`) using portable column types (`String`, `Int`, `Float`, `Boolean`, `DateTime`) so PostgreSQL migration remains straightforward.
  2. Replace Keycloak server dependency with built-in NestJS JWT authentication, strong salted `scrypt` password hashing, and database-backed RBAC/ABAC guards.
  3. Use OpenStreetMap + Leaflet for interactive Nairobi map selection instead of paid Google Maps APIs.
  4. Implement `PaymentGateway`, `NotificationDispatcher`, and `StorageProvider` abstractions with clearly labeled simulated/local adapters.
- **Consequences:** Enables immediate local execution and full end-to-end demo without paid accounts or Docker, while preserving clean upgrade seams.
