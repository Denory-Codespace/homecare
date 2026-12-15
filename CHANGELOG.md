# Changelog

All notable changes to the HomeCare platform will be documented in this file.

## [0.2.0] - 2026-12-15 (Zero-Budget Web MVP)
### Added
- `docs/FREE_FIRST_STRATEGY.md` and ADR-006 recording SQLite, built-in JWT auth, OpenStreetMap/Leaflet, simulated M-Pesa/SMS/Email, and local synthetic document storage.
- `packages/shared-types`: shared user roles, verification statuses, booking/payment state machines, Kenyan emergency constants, and red-flag symptoms.
- `apps/api`: NestJS modular monolith with Prisma + SQLite (`dev.db`), Swagger (`/api/docs`), salted `scrypt` password hashing, RBAC/ABAC guards, clinical PHI isolation, 17 seeded Kenyan healthcare services, synthetic demo accounts, booking engine, simulated M-Pesa STK Push & commission ledger, and Jest unit/E2E tests.
- `apps/web`: Next.js + Tailwind CSS + Lucide + Leaflet/OpenStreetMap web application with public website, quick-demo auth switcher, Patient/Caregiver portal, Healthcare Professional & Clinical Consultation workspace, and Admin governance dashboard.

## [0.1.0] - 2026-12-15 (Phase 1: Discovery & Architecture)
### Added
- Inspected local development environment and documented missing toolchains (`docker`, `flutter`, `psql`, `aws`).
- Created full Phase 1 architecture and specification suite under `docs/`:
  - `PRD.md`, `BUSINESS_REQUIREMENTS.md`, `SYSTEM_ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_SPECIFICATION.md`, `USER_WORKFLOWS.md`, `SECURITY_AND_COMPLIANCE.md`, `DEVELOPMENT_ROADMAP.md`, `TESTING_STRATEGY.md`.
- Added root governance and baseline configuration files: `README.md`, `IMPLEMENTATION_STATUS.md`, `TECHNICAL_DECISIONS.md`, `KNOWN_ISSUES.md`, `.env.example`, and updated `.gitignore`.
