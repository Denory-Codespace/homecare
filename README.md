# HomeCare - Healthcare at Your Doorstep

An integrated, commercial-grade digital home healthcare delivery and clinical coordination platform designed for Kenya (launching in Nairobi County, architected for multi-county and regional African expansion).

> **Project Phase:** Phase 1 - Discovery, Architecture & Documentation (Pending Stakeholder Review)  
> **Important Notice:** No application code has been written yet. Production clinical use is prohibited until all regulatory approvals (ODPC/DPA 2019, Digital Health Act 2023 / DHA certification), clinical protocol sign-offs, and independent security reviews are completed.

---

## Quick Local Start (Zero-Budget MVP)

1. **Install dependencies & initialize database:**
   ```powershell
   npm install
   npm --workspace=@homecare/shared-types run build
   npm --workspace=@homecare/api run prisma:generate
   npm --workspace=@homecare/api run prisma:push
   npm --workspace=@homecare/api run prisma:seed
   ```
2. **Start Backend & Web App (two terminals):**
   ```powershell
   npm run dev:api   # http://localhost:4000/api/v1 (Swagger: http://localhost:4000/api/docs)
   npm run dev:web   # http://localhost:3000
   ```
3. **Synthetic Demo Accounts** (password: `HomeCareDemo!2026`):
   - Patient: `amara.patient@homecare.test`
   - Doctor: `dr.wanjiku@homecare.test`
   - Nurse: `nurse.omondi@homecare.test`
   - Operations Admin: `ops.admin@homecare.test`
   - Finance Admin: `finance.admin@homecare.test`
   - Clinical Supervisor: `clinical.supervisor@homecare.test`

---

## Documentation Index

| Document | Purpose |
|---|---|
| [PRD.md](docs/PRD.md) | Product vision, personas, ecosystem scope, initial 17 services, non-functional requirements |
| [BUSINESS_REQUIREMENTS.md](docs/BUSINESS_REQUIREMENTS.md) | Commercial objectives, business rules, RBAC permissions matrix, open stakeholder questions |
| [SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) | Modular monolith architecture, repo structure, security & cloud deployment topology |
| [DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) | Normalized PostgreSQL/Prisma ERD, table definitions, constraints, retention policy |
| [API_SPECIFICATION.md](docs/API_SPECIFICATION.md) | Versioned REST & WebSocket API specification across all domains |
| [USER_WORKFLOWS.md](docs/USER_WORKFLOWS.md) | Booking state machine, payment state machine, onboarding & clinical workflows |
| [SECURITY_AND_COMPLIANCE.md](docs/SECURITY_AND_COMPLIANCE.md) | Kenya DPA 2019, Digital Health Act 2023, technical controls, DPIA & pre-launch blockers |
| [DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) | 10-phase milestone-driven delivery roadmap and exit gates |
| [TESTING_STRATEGY.md](docs/TESTING_STRATEGY.md) | Unit, integration, E2E, mobile, and security test matrix |

### Governance & Status Tracking
- [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) - Current milestone & module completion matrix
- [TECHNICAL_DECISIONS.md](TECHNICAL_DECISIONS.md) - Architecture Decision Records (ADRs)
- [KNOWN_ISSUES.md](KNOWN_ISSUES.md) - Active environmental limitations, risks, and open defects
- [CHANGELOG.md](CHANGELOG.md) - Milestone release history
- [.env.example](.env.example) - Required environment variable contract (no secrets)

---

## Planned Technology Stack
- **Web (`apps/web`):** Next.js, React, TypeScript (strict), Tailwind CSS
- **Mobile (`apps/mobile`):** Flutter (Dart, Material 3) for Android & iOS
- **Backend (`apps/api`):** NestJS (TypeScript strict), Modular Monolith, Swagger/OpenAPI, Socket.IO
- **Database & Cache:** PostgreSQL 16 + Prisma ORM, Redis (BullMQ)
- **Identity:** Keycloak (OIDC, RBAC, MFA)
- **Payments & Maps:** Safaricom Daraja API (M-Pesa STK Push), Google Maps Platform
- **Storage & Comms:** Private S3-compatible storage (MinIO local / AWS S3 SSE-KMS), Email, SMS (Africa's Talking), Firebase Cloud Messaging (FCM)
