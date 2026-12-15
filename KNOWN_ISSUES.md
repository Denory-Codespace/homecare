# Known Issues, Environmental Limitations & Risk Register

**Last Updated:** 2026-12-15  

---

## 1. Local Environment Gaps Identified (Phase 1 Inspection)

| Tool / Runtime | Status on Machine | Impact & Mitigation |
|---|---|---|
| **Node.js (`v22.23.2`), npm (`10.9.8`), Python (`3.13.15`), Git (`2.55.0`), OpenJDK (`17.0.20.1`), Dart (`3.5.3`)** | Installed & verified | Ready for TypeScript/NestJS/Next.js development and Android SDK tooling (`%LOCALAPPDATA%\Android\Sdk` present). |
| **Git Repository Initialization** | Not initialized yet | `.git` is absent; initialize Git once Phase 1 baseline is reviewed. |
| **Docker / Docker Compose** | **Deferred for MVP** | Bypassed via SQLite + local storage + in-memory/DB queues for zero-budget prototype; required later for PostgreSQL/Redis/MinIO parity. |
| **PostgreSQL (`psql`)** | **Deferred for MVP** | Currently using portable Prisma SQLite (`apps/api/prisma/dev.db`); switch `provider = "postgresql"` before staging/production. |
| **Flutter SDK** | **Missing** (only standalone Dart `3.5.3` at `C:\tools\dart-sdk` found) | Required before Phase 7 (`apps/mobile`). Install Flutter SDK and run `flutter doctor`. |
| **macOS / Xcode (iOS Builds)** | **Unavailable on Windows** | iOS compilation, signing, and Simulator testing cannot run on Windows; use macOS CI/CD (GitHub Actions `macos-latest` or Codemagic) in Phase 7/8. |
| **AWS CLI** | **Missing** | Needed later for Phase 9 AWS deployment/verification scripts. |

---

## 2. Technical & Regulatory Risks

| ID | Risk | Severity | Mitigation |
|---|---|---|---|
| **RISK-01** | **Unverified or expired clinician delivering care** | Critical | Hard backend query/booking gates (`verification_status = VERIFIED`), dual-stage approval, automated license expiry lock job. |
| **RISK-02** | **Admin / Finance staff viewing clinical PHI** | Critical | Strict API route separation (`/admin/*` vs `/clinical/*`), backend role + assignment guards, automated negative security tests. |
| **RISK-03** | **Emergency cases entering home-visit booking queue** | Critical | Mandatory pre-booking red-flag screening gate, non-emergency disclaimers, instant block + Kenyan emergency hotline display + incident log. |
| **RISK-04** | **Daraja M-Pesa callback spoofing / duplicate settlement** | High | Idempotency keys, callback authenticity checks, server-side STK Query verification, immutable `transactions` ledger. |
| **RISK-05** | **Kenya Data Protection Act (2019) / Digital Health Act (2023) non-compliance** | Critical | Formal DPIA, ODPC registration, DHA certification assessment, data residency legal review, and DPA contracts before live patient onboarding. |
| **RISK-06** | **Unreviewed clinical triage / protocol logic** | High | Require formal Medical Director / Clinical Supervisor sign-off on all 17 service protocols and red-flag rules prior to Phase 6 completion. |
