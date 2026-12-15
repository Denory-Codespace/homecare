# User Workflows & State Machines: HomeCare

**Document Status:** Phase 1 — Draft for Review  
**Last Updated:** 2026-12-15  

---

## 1. Booking Lifecycle State Machine

All transitions are validated exclusively on the backend (`BookingsService` + `BookingStatusHistory` audit write in the same DB transaction).

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> REQUESTED : Submit (after Red-Flag Pass)
    REQUESTED --> PENDING_ACCEPTANCE : Offer sent to selected provider
    REQUESTED --> ASSIGNED : Coordinator assigns provider
    PENDING_ACCEPTANCE --> ACCEPTED : Provider accepts
    PENDING_ACCEPTANCE --> REJECTED : Provider rejects
    PENDING_ACCEPTANCE --> REQUESTED : Offer timeout -> Re-route
    REJECTED --> REQUESTED : Patient selects new provider / Coordinator intervenes
    ASSIGNED --> CONFIRMED : Payment verified (or policy waives pre-pay)
    ACCEPTED --> PAYMENT_PENDING : Payment required
    ACCEPTED --> CONFIRMED : Post-pay policy active
    PAYMENT_PENDING --> CONFIRMED : Verified M-Pesa callback SUCCESSFUL
    PAYMENT_PENDING --> CANCELLED : Payment expired / abandoned
    CONFIRMED --> EN_ROUTE : Provider starts travel
    EN_ROUTE --> ARRIVED : Provider checks in at address
    ARRIVED --> IN_PROGRESS : Consultation begins
    IN_PROGRESS --> COMPLETED : Consultation finalized
    CONFIRMED --> RESCHEDULED : Policy-compliant reschedule
    RESCHEDULED --> PENDING_ACCEPTANCE : New slot offer
    DRAFT --> CANCELLED
    REQUESTED --> CANCELLED
    PENDING_ACCEPTANCE --> CANCELLED
    ACCEPTED --> CANCELLED
    CONFIRMED --> CANCELLED
    CANCELLED --> REFUNDED : Finance/Policy refund processed
    COMPLETED --> [*]
    REFUNDED --> [*]
```

---

## 2. End-to-End Core Workflows

### Workflow A: Patient / Caregiver Home Visit Booking (20-Step Lifecycle)
1. **Authentication:** Patient or consented Caregiver logs in (OIDC/JWT; mobile biometric unlock if configured).
2. **Service Selection:** Selects one of the 17+ active services (e.g., *Nursing Home Visit* or *Doctor Home Visit*).
3. **Subject Selection:** Chooses Self or an authorized Dependant (caregiver consent verified server-side).
4. **Emergency Safety Gate:** Completes mandatory Red-Flag Symptom Screening + acknowledges non-emergency disclaimer.
   - *Branch:* If any red flag is triggered → booking blocked, Kenyan emergency guidance displayed immediately, `ClinicalIncident` / escalation logged.
5. **Visit Details & Location:** Enters clinical reason/notes and selects saved address or pins Nairobi location via Google Maps.
6. **Coverage & Slot Discovery:** Backend checks Nairobi county/sub-county service coverage, filters verified & service-eligible providers, checks travel-time estimates and non-overlapping slots.
7. **Provider Selection / Assignment Choice:** Patient picks a suitable provider or requests Coordinator Assignment.
8. **Slot Selection & Submission:** Selects preferred time slot; backend creates booking (`REQUESTED` / `PENDING_ACCEPTANCE`) with `Idempotency-Key`.
9. **Provider Decision:** Provider receives push/SMS/in-app notification and accepts or rejects within configurable SLA timeout.
10. **Confirmation & Payment Policy:** Upon acceptance, backend triggers `PAYMENT_PENDING` (default `PAY_ON_ACCEPTANCE`) and sends M-Pesa STK Push prompt.
11. **M-Pesa Verification:** Patient enters M-Pesa PIN on phone → Daraja sends callback → backend validates & marks payment `SUCCESSFUL` and booking `CONFIRMED`.
12. **Pre-Visit & Arrival:** Provider receives exact masked-until-confirmed visit address; updates status `EN_ROUTE` → `ARRIVED` → `IN_PROGRESS` (live WebSocket + notification updates to patient).
13. **Clinical Documentation:** Provider documents vitals, SOAP/nursing notes, diagnosis (if authorized), care plan, prescriptions, and follow-up recommendations in Clinical Workspace.
14. **Completion & Settlement:** Provider marks visit `COMPLETED`; backend generates `CommissionRecord` and opens post-visit review & follow-up booking prompt for patient.

### Workflow B: Healthcare Professional Onboarding & Dual-Stage Verification
1. Clinician registers via Provider Portal (`UNVERIFIED`), selects cadre (`DOCTOR`, `NURSE`, `PHYSIOTHERAPIST`, `LAB_PARTNER`).
2. Uploads national ID, regulatory registration number (KMPDC/NCK/PCK/KMLTTB), annual practicing license, academic certificates, and indemnity proof via pre-signed S3 upload.
3. Configures Nairobi service areas and weekly availability (draft—invisible to patients).
4. **Stage 1 (`OPS_CHECK`):** Provider Coordinator / Operations Admin validates document completeness and legibility.
5. **Stage 2 (`CLINICAL_CHECK`):** Clinical Supervisor verifies regulatory standing, clinical competence, and explicitly approves **eligible service codes** (`provider_service_eligibility`).
6. Status transitions to `VERIFIED` → Provider unlocked for patient discovery & booking acceptance.

### Workflow C: M-Pesa Payment State Machine & Reconciliation
```mermaid
stateDiagram-v2
    [*] --> INITIATED : Create Payment + Idempotency Key
    INITIATED --> PENDING : Daraja STK Push Accepted (CheckoutRequestID)
    INITIATED --> FAILED : Daraja Sync Rejection
    PENDING --> SUCCESSFUL : Verified Callback ResultCode=0
    PENDING --> FAILED : Verified Callback ResultCode!=0
    PENDING --> EXPIRED : Timeout + STK Query Confirms Unpaid
    SUCCESSFUL --> REFUNDED : Finance Approved Refund Posted
    SUCCESSFUL --> REVERSED : Gateway Reversal Received
```
- **Invariant:** UI "I have paid" polls `/payments/:id` or triggers server-side `/payments/:id/verify` (Daraja STK Query). Client UI alone can **never** mark a payment `SUCCESSFUL`.

### Workflow D: Clinical Amendment & Audit Flow
1. During an active visit (`IN_PROGRESS`), clinician writes draft notes/vitals.
2. When consultation is `FINALIZED`, `clinical_notes` and `diagnoses` become `is_locked = true`.
3. If a correction is needed later, the clinician creates a linked **Addendum** (`supersedes_note_id`, `version_number + 1`, mandatory `amendment_reason`), preserving the full original entry intact.
4. Every clinical read, export, or addendum writes an immutable `audit_logs` entry.
