# System Architecture: HomeCare

**Document Status:** Phase 1 - Draft for Review  
**Version:** 0.1.0  
**Last Updated:** 2026-12-15  

---

## 1. Architectural Philosophy

HomeCare follows a **Modular Monolith** backend architecture paired with unified web portals and a shared-API Flutter mobile application.

Why a Modular Monolith initially?
- **Strong transactional consistency:** Bookings, provider slot locks, M-Pesa payment reconciliation, and clinical record versioning require ACID PostgreSQL transactions.
- **Strict domain isolation without distributed overhead:** Modules communicate through explicit internal service interfaces and an internal domain event bus, avoiding premature microservice latency, duplicated auth, and distributed transaction bugs.
- **Clear extraction seam:** If scale later requires isolating Notifications, Payments, or Clinical Records, each NestJS module already owns its domain logic and boundaries.

---

## 2. High-Level Ecosystem Diagram

```mermaid
flowchart TB
    subgraph Clients
        WebPublic["Public Website & Patient/Caregiver Web\n(Next.js + Tailwind, apps/web)"]
        WebProvider["Provider & Clinical Workspace\n(Next.js, apps/web)"]
        WebAdmin["Admin Dashboard\n(Next.js, apps/web)"]
        Mobile["Patient Mobile App\n(Flutter Android & iOS, apps/mobile)"]
    end

    subgraph Edge["Edge & Security"]
        WAF["WAF / TLS 1.3 Termination / Rate Limiting"]
    end

    subgraph Backend["NestJS Modular Monolith API (apps/api)"]
        Auth["Auth & Identity Module\n(Keycloak OIDC/JWT + RBAC/ABAC)"]
        Users["Users & Profiles Module"]
        Providers["Providers & Verification Module"]
        Catalog["Services & Clinical Protocols Module"]
        Booking["Booking & Scheduling Engine"]
        Matching["Location & Provider Matching Module"]
        Payments["Payments & Ledger Module"]
        Clinical["Clinical Records & Safety Module"]
        Notify["Notification Orchestrator Module"]
        AdminOps["Admin, Support & Reporting Module"]
        Audit["Immutable Audit & Security Event Module"]
        Realtime["WebSocket Gateway (Socket.IO)"]
    end

    subgraph Data["Persistence & Storage"]
        PG[("PostgreSQL 16 + PostGIS/Indexes\n(Prisma ORM)")]
        Redis[("Redis\n(Cache, Rate Limits, BullMQ Queues)")]
        S3[("AWS S3 Private Buckets\n(SSE-KMS, Signed URLs)")]
    end

    subgraph External["External Integrations"]
        KC["Keycloak Identity Server\n(MFA, OIDC, Token Lifecycle)"]
        Daraja["Safaricom Daraja API\n(M-Pesa STK Push & Callbacks)"]
        GMaps["Google Maps Platform\n(Geocoding, Places, Distance Matrix)"]
        Comms["Email (SES/SMTP) + SMS (Africa's Talking) + FCM"]
        Sentry["Sentry + Structured Logs"]
    end

    WebPublic & WebProvider & WebAdmin & Mobile --> WAF --> Backend
    Backend --> PG
    Backend --> Redis
    Backend --> S3
    Auth --> KC
    Payments --> Daraja
    Matching --> GMaps
    Notify --> Comms
    Backend --> Sentry
```

---

## 3. Proposed Repository Structure

```text
HomeCare/
├── .github/
│   └── workflows/               # CI/CD: lint, typecheck, unit/integration/e2e tests, mobile build
├── docs/                        # Phase 1 & living technical documentation
│   ├── PRD.md
│   ├── BUSINESS_REQUIREMENTS.md
│   ├── SYSTEM_ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── API_SPECIFICATION.md
│   ├── USER_WORKFLOWS.md
│   ├── SECURITY_AND_COMPLIANCE.md
│   ├── DEVELOPMENT_ROADMAP.md
│   └── TESTING_STRATEGY.md
├── apps/
│   ├── api/                     # NestJS Modular Monolith Backend (TypeScript strict)
│   │   ├── prisma/              # schema.prisma, migrations/, seed.ts (synthetic data only)
│   │   ├── src/
│   │   │   ├── common/          # Guards, interceptors, filters, encryption, audit decorators
│   │   │   ├── config/          # Validated env config schemas (Zod/Joi)
│   │   │   └── modules/
│   │   │       ├── auth/
│   │   │       ├── users/
│   │   │       ├── patients/
│   │   │       ├── providers/
│   │   │       ├── verification/
│   │   │       ├── services/
│   │   │       ├── locations/
│   │   │       ├── bookings/
│   │   │       ├── payments/
│   │   │       ├── clinical/
│   │   │       ├── emergency/
│   │   │       ├── notifications/
│   │   │       ├── support/
│   │   │       ├── admin/
│   │   │       ├── audit/
│   │   │       └── realtime/
│   │   └── test/                # Unit, integration, security, and API e2e specs
│   ├── web/                     # Next.js (App Router) + React + TypeScript + Tailwind CSS
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── (public)/    # Home, About, How It Works, Services, Find Pro, FAQ, Legal, Auth
│   │   │   │   ├── (patient)/   # /patient/* portal
│   │   │   │   ├── (provider)/  # /provider/* portal
│   │   │   │   ├── (clinical)/  # /clinical/* workspace
│   │   │   │   └── (admin)/     # /admin/* dashboard
│   │   │   ├── components/      # Accessible design system UI primitives & domain widgets
│   │   │   ├── lib/             # Typed API client, auth session helpers, formatters
│   │   │   └── styles/          # Design tokens & Tailwind config
│   │   └── e2e/                 # Playwright end-to-end tests
│   └── mobile/                  # Flutter (Dart, Material 3) Android & iOS Patient App
│       ├── lib/
│       │   ├── core/            # Theme, API client, secure storage, biometric lock, push setup
│       │   ├── features/        # auth, home, services, booking, records, payments, emergency
│       │   └── shared/          # Reusable Material 3 widgets
│       └── test/                # Unit, widget, and integration tests
├── packages/
│   └── shared-types/            # Shared TS DTO contracts, enums, status machines, validation schemas
├── infra/
│   ├── docker/                  # Dockerfiles (api, web, keycloak config)
│   ├── docker-compose.yml       # Local dev stack: postgres, redis, keycloak, minio (S3), mailpit
│   └── aws/                     # Deployment templates/docs (ECS/RDS/S3/ALB/Secrets Manager)
├── README.md
├── CHANGELOG.md
├── IMPLEMENTATION_STATUS.md
├── TECHNICAL_DECISIONS.md
├── KNOWN_ISSUES.md
├── .env.example
├── .gitignore
└── package.json                 # npm workspaces root scripts
```

---

## 4. Backend Module Responsibilities & Boundaries

| Module | Core Responsibilities | Strict Boundaries |
|---|---|---|
| `auth` | OIDC token validation (Keycloak), session revocation, MFA enforcement checks, RBAC/ABAC policy decorators | Never stores plaintext passwords; defers credential hashing to Keycloak |
| `users` | Account metadata, roles, deactivation, consent records | Does not store clinical notes |
| `patients` | Patient demographics, dependants, caregiver links & consent scopes, saved addresses | Clinical content delegated to `clinical` |
| `providers` & `verification` | Professional profiles, license uploads, service areas, availability slots, dual-stage verification workflow | Unverified providers filtered out at query & booking layers |
| `services` | Configurable 17+ services, categories, pricing rules, protocol mappings, eligible role rules | Editable only by authorized admins |
| `locations` | Google Maps proxy (keeps API keys server-side), distance/ETA calculation, Nairobi zone coverage checks | Masks exact patient address until assignment/confirmed rules |
| `bookings` | State machine validation, slot conflict locks (PostgreSQL transactions), assignment timeouts, rescheduling | Delegates emergency check to `emergency` & payment to `payments` |
| `payments` | Daraja STK Push, callback validation, idempotency, financial ledger, refunds, commissions | Only server-verified callbacks update payment state |
| `clinical` | Longitudinal medical record, vitals, consultations, versioned notes/addenda, Dx, Rx, care plans, labs, attachments | Enforces strict assignment/consent/clinical-supervisor ABAC; blocks silent edits |
| `emergency` | Clinically approved red-flag checklist evaluation, booking blocker, escalation log, ops alerting | Never diagnoses or dispatches EMS |
| `notifications` | Async job queues (BullMQ/Redis) for Email, SMS, FCM, and In-App persistence; user preferences | Strips sensitive clinical details from external messages |
| `audit` | Append-only audit logs for auth, RBAC denials, clinical views/writes, financial actions, admin config changes | Append-only API; no update/delete endpoints exposed |

---

## 5. Cross-Cutting Technical Patterns

1. **Authorization Defense-in-Depth:** Every controller endpoint enforces:
   - `JwtAuthGuard` (validates Keycloak RS256/JWKS signature & active user status)
   - `RolesGuard` (checks coarse role permissions)
   - `ResourcePolicyGuard` / domain service checks (verifies ownership, active caregiver consent, active provider booking assignment, or audited clinical supervisor scope).
2. **Real-Time Updates:** NestJS WebSocket gateway (authenticated via JWT handshake) emits scoped booking status updates (`EN_ROUTE`, `ARRIVED`, `CONFIRMED`), payment status confirmations, and in-app notifications.
3. **Private Document Storage:** Credential certificates, clinical attachments, and lab PDFs are uploaded via short-lived pre-signed S3 URLs to private encrypted buckets (MinIO locally, AWS S3 with SSE-KMS in cloud). No public bucket URLs are ever generated. Files are validated for MIME type, max size, and queued for malware scanning before clinical/admin viewing.
4. **Background Jobs & Reliability:** Redis + BullMQ handle asynchronous notification delivery, booking acceptance timeout sweeps, expired payment polling (Daraja STK Query), and license-expiry reminders.
5. **Observability:** Structured JSON logs (`pino`) with correlation IDs and strict PII/PHI redaction middleware, Prometheus/OpenTelemetry metrics hooks, and Sentry error tracking (configured to scrub health/auth payloads).

---

## 6. Deployment Topology (Local → Cloud)

- **Local Development:** `docker-compose.yml` running PostgreSQL 16, Redis 7, Keycloak, MinIO (S3-compatible), and Mailpit (email catcher), with `apps/api` and `apps/web` running locally or containerized.
- **Staging & Production (AWS-Ready):**
  - **Compute:** ECS Fargate (or EKS if required later) behind Application Load Balancer with AWS WAF & ACM TLS 1.3.
  - **Database:** Amazon RDS PostgreSQL (Multi-AZ in production, encrypted via KMS, automated snapshots + point-in-time recovery).
  - **Cache/Queue:** Amazon ElastiCache (Redis) with transit & at-rest encryption.
  - **Storage:** Amazon S3 private buckets with SSE-KMS, versioning, and strict IAM bucket policies.
  - **Secrets:** AWS Secrets Manager / Parameter Store (Daraja keys, DB credentials, signing secrets).
  - **Region Note:** Evaluate AWS `af-south-1` (Cape Town) vs. Kenya local cloud/data-residency compliance under the Kenya Data Protection Act 2019 & Digital Health Act 2023 prior to production launch.
