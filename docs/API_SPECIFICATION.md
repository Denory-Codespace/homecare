# REST & WebSocket API Specification: HomeCare

**Document Status:** Phase 1 - Draft for Review  
**Base URL:** `/api/v1`  
**Interactive Docs (Dev/Staging):** Swagger/OpenAPI at `/api/docs` (disabled in production unless authenticated internal gateway)  
**Last Updated:** 2026-12-15  

---

## 1. API Design Conventions

- **Authentication:** `Authorization: Bearer <Keycloak_JWT>` on all protected routes.
- **Validation:** Global NestJS `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`).
- **Response Envelope:**
  - Success: `{ "data": ..., "meta": { "requestId": "...", "pagination"?: { ... } } }`
  - Error (RFC 7807 style): `{ "statusCode": 403, "errorCode": "CLINICAL_ACCESS_DENIED", "message": "...", "requestId": "..." }`
- **Idempotency:** Required `Idempotency-Key` header on booking submission and payment initiation endpoints.
- **Rate Limiting:** Tiered throttles per IP and per user ID (strictest on auth, OTP/password reset, and STK Push initiation).

---

## 2. Endpoint Inventory by Domain

### 2.1 Health & System
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/health/live` | Public | Liveness probe |
| `GET` | `/health/ready` | Internal | DB, Redis, S3 connectivity readiness |

### 2.2 Auth & Current Session (`/auth`, `/me`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/auth/register/patient` | Public | Patient/Caregiver registration (delegates user creation to Keycloak + local user record) |
| `POST` | `/auth/register/provider` | Public | Professional account creation in `UNVERIFIED` state |
| `GET` | `/me` | Authenticated | Current user, roles, verification status, consent summary |
| `PATCH` | `/me/preferences/notifications` | Authenticated | Update Email/SMS/Push notification channels |
| `POST` | `/me/deactivate` | Authenticated | Request account deactivation |

### 2.3 Patients, Dependants & Caregiver Consent (`/patients`, `/addresses`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/patients/profile` | `PATIENT`, `CAREGIVER` | List self + authorized dependants/patients |
| `POST` | `/patients/dependants` | `PATIENT`, `CAREGIVER` | Register a dependant with guardian attestation |
| `PATCH` | `/patients/:patientId` | Owner / Authorized Proxy | Update non-clinical profile & emergency contacts |
| `POST` | `/patients/:patientId/caregivers` | Owner | Invite/link caregiver with explicit `ConsentRecord` scope |
| `DELETE` | `/patients/:patientId/caregivers/:caregiverId` | Owner | Revoke caregiver access immediately |
| `GET` / `POST` / `PATCH` / `DELETE` | `/addresses` | Authenticated | Manage saved Nairobi/Kenya home addresses & coordinates |

### 2.4 Services & Public Discovery (`/services`, `/providers/discover`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/services` | Public | List active services, categories, indicative KES base pricing & prerequisites |
| `GET` | `/services/:id` | Public | Service detail & eligible professional cadres |
| `GET` | `/providers/discover` | Public / Patient | Search verified, active providers filtered by `serviceId`, `lat`, `lng`, `dateTime` (returns public profile, rating, distance band-never private provider home coordinates) |
| `GET` | `/providers/:id/availability` | Authenticated | View available appointment slots |

### 2.5 Professional Workspace & Verification (`/provider/*`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `PATCH` | `/provider/profile` | Provider roles | Update bio, photo, base location |
| `POST` | `/provider/qualifications` | Provider roles | Submit regulatory reg number & pre-signed certificate S3 key |
| `PUT` | `/provider/service-areas` | Provider roles | Configure county/sub-county/radius coverage |
| `PUT` | `/provider/availability` | Provider roles | Set weekly schedule & date-specific blocks |
| `GET` | `/provider/bookings` | Verified Provider | View assigned/requested bookings |
| `POST` | `/provider/bookings/:id/respond` | Verified Provider | Accept or reject assignment offer |
| `PATCH` | `/provider/bookings/:id/status` | Verified Provider | Transition `CONFIRMED` → `EN_ROUTE` → `ARRIVED` → `IN_PROGRESS` → `COMPLETED` |
| `GET` | `/provider/earnings` | Verified Provider | View commission breakdown and payout status |

### 2.6 Emergency Red-Flag Screening (`/emergency`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/emergency/guidance` | Public | Local Kenyan emergency numbers & disclaimer |
| `POST` | `/emergency/screen` | Authenticated | Evaluate red-flag responses prior to booking; logs escalation if positive & returns `blocked: true` |

### 2.7 Booking Engine (`/bookings`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/bookings/check-coverage` | Authenticated | Validate address falls in active service area & return eligible providers/ETAs |
| `POST` | `/bookings` | `PATIENT`, Consented `CAREGIVER` | Create booking (`Idempotency-Key` required; enforces red-flag pass & slot validation) |
| `GET` | `/bookings` | Scoped Role | List bookings for current patient, consented dependants, or assigned provider |
| `GET` | `/bookings/:id` | Scoped Role | Booking detail, timeline, payment summary |
| `POST` | `/bookings/:id/reschedule` | Patient / Coordinator | Request/apply reschedule subject to policy & slot conflict check |
| `POST` | `/bookings/:id/cancel` | Patient / Provider / Ops | Cancel booking and trigger policy-based refund assessment |
| `POST` | `/bookings/:id/review` | Patient / Caregiver | Submit 1–5 star rating & feedback after `COMPLETED` |

### 2.8 Payments & M-Pesa Daraja (`/payments`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/payments/mpesa/stk-push` | Payer (`PATIENT` / `CAREGIVER`) | Initiate Daraja STK Push (`Idempotency-Key` required) |
| `POST` | `/payments/mpesa/callback` | Safaricom Gateway (Verified) | Process asynchronous Daraja STK callback, validate authenticity & idempotency, update ledger |
| `GET` | `/payments/:id` | Payer / `FINANCE_ADMIN` | View payment status & receipt details |
| `POST` | `/payments/:id/verify` | Payer / `FINANCE_ADMIN` | Trigger server-side Daraja STK Query reconciliation |
| `POST` | `/payments/:id/refunds` | `FINANCE_ADMIN` | Initiate/approve policy-compliant refund |

### 2.9 Clinical Management Workspace (`/clinical/*`)
> **Strict Access Control:** Blocked for `OPERATIONS_ADMIN`, `FINANCE_ADMIN`, and unassigned providers. Every read/write generates an `audit_logs` record.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/clinical/patients/:patientId/record` | Assigned Provider / Patient / Consented Caregiver / Audited Supervisor | Fetch longitudinal medical record summary |
| `POST` | `/clinical/patients/:patientId/allergies` | Assigned Doctor/Nurse | Add allergy record |
| `POST` | `/clinical/patients/:patientId/conditions` | Assigned Doctor | Add medical condition |
| `POST` | `/clinical/patients/:patientId/vitals` | Assigned Doctor/Nurse/Physio | Record vital signs |
| `POST` | `/clinical/consultations/:bookingId/start` | Assigned Verified Provider | Open consultation session |
| `POST` | `/clinical/consultations/:id/notes` | Assigned Verified Provider | Append structured SOAP/nursing/physio note (or versioned addendum after lock) |
| `POST` | `/clinical/consultations/:id/diagnoses` | Assigned `DOCTOR` | Record ICD-10/clinical diagnosis |
| `POST` | `/clinical/consultations/:id/prescriptions` | Assigned Authorized Prescriber | Issue prescription + items |
| `POST` | `/clinical/consultations/:id/care-plans` | Assigned Doctor/Nurse/Physio | Create/update care plan |
| `POST` | `/clinical/consultations/:id/follow-ups` | Assigned Verified Provider | Recommend follow-up service/date |
| `POST` | `/clinical/consultations/:id/referrals` | Assigned Doctor/Nurse | Generate external facility/specialist referral |
| `POST` | `/clinical/attachments/upload-url` | Assigned Provider / Lab / Patient | Issue short-lived S3 pre-signed PUT URL |
| `GET` | `/clinical/attachments/:id/download-url` | Authorized Clinical Reader | Issue short-lived S3 pre-signed GET URL (only if `scan_status=CLEAN`) |
| `POST` | `/clinical/incidents` | Provider / Supervisor | Report clinical or safety incident |

### 2.10 Administration & Governance (`/admin/*`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/admin/dashboard/metrics` | Admin roles (scoped) | Operational & financial KPIs (no clinical PHI) |
| `GET` | `/admin/verifications/queue` | `PROVIDER_COORDINATOR`, `OPERATIONS_ADMIN`, `CLINICAL_SUPERVISOR` | Pending provider verification applications |
| `POST` | `/admin/verifications/:professionalId/decide` | `OPERATIONS_ADMIN` / `CLINICAL_SUPERVISOR` | Approve/reject stage & assign eligible services |
| `POST` / `PATCH` | `/admin/services` | `OPERATIONS_ADMIN`, `SUPER_ADMIN` | Configure services, pricing, protocols |
| `POST` | `/admin/bookings/:id/assign` | `PROVIDER_COORDINATOR`, `OPERATIONS_ADMIN` | Controlled manual provider assignment |
| `GET` | `/admin/finance/ledger` | `FINANCE_ADMIN` | M-Pesa reconciliation, payouts, refunds |
| `GET` | `/admin/audit-logs` | `SUPER_ADMIN` / Scoped Auditors | Query immutable audit events (read-only) |
| `PATCH` | `/admin/users/:id/roles` | `SUPER_ADMIN` | Assign/revoke roles (MFA required, audited) |

---

## 3. WebSocket Events (`/ws`)
- `booking.status_changed`: Notifies patient and assigned provider on status transitions.
- `payment.status_changed`: Pushes instant UI update once server-verified Daraja callback confirms M-Pesa payment.
- `notification.created`: Real-time in-app notification badge update.
