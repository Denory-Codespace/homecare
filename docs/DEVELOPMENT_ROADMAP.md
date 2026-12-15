# Development Roadmap & Milestone Plan: HomeCare

**Document Status:** Phase 1 — For Stakeholder Approval  
**Methodology:** Milestone-driven incremental delivery (10 Phases)  
**Last Updated:** 2026-12-15  

---

## Phase Overview & Exit Gates

| Phase | Milestone Name | Key Deliverables | Exit Gate / Verification |
|---|---|---|---|
| **Phase 1** | **Discovery & Architecture** *(Current)* | 9 architecture/spec docs + repo governance files + risk & question register | Stakeholder review & approval of architecture, repo layout, and open questions |
| **Phase 2** | **Design System & Frontend Foundation** | Monorepo workspace setup, Tailwind design tokens (`#123B65`, `#246BCE`, `#19A7A0`, `Inter`), reusable UI library, Public Website, Auth UI, Patient/Provider/Admin portal shells (clearly labeled synthetic demo data) | Component tests, WCAG contrast/keyboard checks, responsive layout audit |
| **Phase 3** | **Backend Core & Database** | Docker Compose dev stack (PG, Redis, Keycloak, MinIO, Mailpit), Prisma schema & migrations, Auth/RBAC/ABAC guards, Users, Patients/Dependants, Providers, Verification workflow, Service Catalogue, Booking Engine | Unit + integration tests for RBAC, verification gate, booking state machine & slot conflicts |
| **Phase 4** | **Web & Backend Integration** | Connect `apps/web` to `apps/api`, replace synthetic stubs, implement loading/error/empty states, confirmation modals, real-time WebSockets | Playwright E2E flows for registration, verification, and booking lifecycle |
| **Phase 5** | **Payments, Maps & Notifications** | Safaricom Daraja STK Push sandbox + callback verification + financial ledger + refunds + commissions; Google Maps geocoding/ETA; Email/SMS/FCM/In-App queues | Callback idempotency tests, simulated payment failure/expiry/refund tests |
| **Phase 6** | **Clinical Management & Safety** | Emergency red-flag screening gate, longitudinal medical record, vitals, consultations, versioned clinical notes/addenda, diagnoses, prescriptions, care plans, referrals, S3 private attachments, clinical incidents | Clinical governance review + strict non-clinical admin access denial tests |
| **Phase 7** | **Mobile Application (Flutter)** | `apps/mobile` Android & iOS patient app consuming `apps/api`, Material 3 theme, FCM push, Google Maps pin, biometric unlock, emergency guidance | Flutter unit/widget/integration tests + Android APK verification (iOS via macOS CI) |
| **Phase 8** | **QA, Security Hardening & Compliance Audit** | Full regression suite, OWASP ASVS / API security tests, privilege escalation & file upload tests, defect triage, independent pentest prep | Zero critical/high security or functional defects; all automated suites green |
| **Phase 9** | **Deployment & DevOps Readiness** | Production Dockerfiles, CI/CD pipelines, AWS IaC/deployment docs, Secrets Manager, RDS PITR backups, DR restore drill, Sentry & monitoring | Verified staging deployment + tested backup/restore & rollback drill |
| **Phase 10** | **Regulatory & Operational Readiness** | DPIA completion, ODPC & Digital Health Agency submissions, clinical protocol sign-off, pilot Nairobi rollout plan | Formal legal, clinical, and security go-live sign-off |

---

## Immediate Next Step (Upon Phase 1 Approval)
Proceed to **Phase 2: Design System & Frontend Foundation** (initializing the `package.json` npm workspace, `packages/shared-types`, and `apps/web` design system & portal layouts).
