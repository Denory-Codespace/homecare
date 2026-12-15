# Free-First Zero-Budget MVP Strategy

**Effective Date:** 2026-12-15  
**Goal:** Deliver a pitch-ready, end-to-end functional HomeCare web MVP at **zero software/API/hosting cost**, keeping clean architectural abstractions for future production/paid upgrades.

| Domain | Prototype (Zero-Budget) Choice | Upgrade Path (Production) |
|---|---|---|
| **Database** | Prisma ORM + **SQLite** (local file DB, zero Docker/Postgres install) | Switch `provider = "postgresql"` + run `prisma migrate` |
| **Authentication** | NestJS **JWT** (short-lived access + refresh tokens) + `scrypt`/`bcrypt` password hashing + RBAC/ABAC guards | Add Keycloak OIDC / MFA adapter behind `AuthService` |
| **Maps & Discovery** | **OpenStreetMap + Leaflet** + Haversine Nairobi zone distance calculation | Swap in Google Maps Geocoding/Distance Matrix |
| **Payments** | `PaymentGateway` interface + **Simulated M-Pesa STK Push** (`SIMULATED` clearly labeled) | Plug in `DarajaSandboxGateway` / Production Daraja |
| **Notifications** | Persistent **In-App** notifications + **Simulated** SMS/Email console/DB log (`SIMULATED` flag) | Plug in Africa's Talking, SMTP/SES, and FCM |
| **File Storage** | **Local filesystem** (`./uploads/synthetic-docs`) behind `StorageService` | Swap in AWS S3 / MinIO private bucket + signed URLs |
| **UI Stack** | Next.js (App Router) + React + TypeScript + Tailwind CSS + shadcn-style primitives + **Lucide Icons** | Same stack (deployable to Vercel/Docker/AWS) |
| **Mobile** | Deferred until Web MVP is fully functional | `apps/mobile` Flutter app consuming same `/api/v1` APIs |
