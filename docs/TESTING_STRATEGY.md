# Testing & Quality Assurance Strategy: HomeCare

**Document Status:** Phase 1 — Draft for Review  
**Last Updated:** 2026-12-15  

---

## 1. Core Testing Rules
1. **Zero Real PHI in Dev/Test:** All automated and manual testing uses strictly synthetic fixtures (`@homecare.test`, synthetic Nairobi coordinates, synthetic Kenyan phone numbers).
2. **Test-Driven Critical Invariants:** Authorization boundaries, booking state transitions, payment idempotency, clinical record immutability, and emergency red-flag blocking must have automated test coverage before any milestone is marked complete.
3. **No False Positives:** Mocked external gateways (Daraja, Google Maps, Africa's Talking, FCM) must be clearly documented as sandbox/mocked runs; end-to-end sandbox integration tests run separately in staging.

---

## 2. Testing Pyramid & Tooling

| Layer | Target App | Tooling | Mandatory Coverage Focus |
|---|---|---|---|
| **Unit Tests** | `apps/api`, `packages/shared-types` | Jest / Vitest | Booking state machine, slot conflict math, commission calculation, red-flag screening rules, refund policy math |
| **Integration Tests** | `apps/api` | Jest + Supertest + Test PostgreSQL/Docker | Prisma queries & transactions, Keycloak JWT verification mock/test realm, RBAC/ABAC guards, Daraja callback idempotency |
| **Security & Access-Control Tests** | `apps/api` | Supertest security suite | Cross-patient IDOR attempts, `OPERATIONS_ADMIN`/`FINANCE_ADMIN` denied on `/clinical/*`, unverified provider blocked from booking/clinical routes, tampered clinical notes rejected, invalid MIME upload rejected |
| **Web Component & Form Tests** | `apps/web` | Vitest + React Testing Library | Accessible form validation, error/empty/loading states, emergency red-flag UI blocker |
| **Web E2E Tests** | `apps/web` | Playwright | Full patient booking, provider verification & acceptance, consultation note creation, M-Pesa sandbox flow, refund workflow |
| **Mobile Tests** | `apps/mobile` | `flutter test`, `integration_test` | Auth & biometric lock state, booking flow, emergency guidance modal, notification deep links, Android compatibility (iOS built/tested on macOS CI) |

---

## 3. Mandatory End-to-End Business Workflow Test Matrix
Every release candidate (Phase 8+) must pass automated + exploratory checks across all 12 workflows:
1. Patient & Dependant registration + caregiver consent grant/revocation.
2. Provider registration + credential upload.
3. Dual-stage Provider Verification (`OPS_CHECK` + `CLINICAL_CHECK`) + unverified negative test.
4. Patient booking + Nairobi coverage check + emergency red-flag block test.
5. Provider acceptance / rejection / timeout reassignment.
6. Appointment progression (`CONFIRMED` → `EN_ROUTE` → `ARRIVED` → `IN_PROGRESS` → `COMPLETED`).
7. M-Pesa STK Push initiation + signed/verified callback confirmation + duplicate callback idempotency.
8. Clinical documentation (vitals, SOAP note, lock + addendum, diagnosis, prescription, private S3 attachment).
9. Follow-up recommendation & conversion to next booking.
10. Cancellation under varying notice windows.
11. Finance-approved refund + ledger & commission adjustment.
12. Operational & Financial admin reporting (verifying zero PHI leakage).
