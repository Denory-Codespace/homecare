# Business Requirements Document (BRD): HomeCare

**Document Status:** Phase 1 - Draft for Stakeholder Review  
**Version:** 0.1.0  
**Last Updated:** 2026-12-15  

---

## 1. Business Objectives & Commercial Model

HomeCare operates as a regulated digital healthcare marketplace and home-care operations platform in Kenya.

### 1.1 Commercial Objectives (Phase 1 Launch - Nairobi)
1. Enable patients and caregivers in Nairobi County to book verified home healthcare visits end-to-end online or via mobile app.
2. Enforce 100% professional credential verification prior to clinical service delivery.
3. Monetize via configurable platform commissions per completed service (plus optional convenience/booking fees if approved by management).
4. Provide transparent M-Pesa payment collection, reconciliation, refund handling, and provider payout tracking.
5. Establish auditable clinical documentation and operational governance ready for Digital Health Agency (DHA) and Office of the Data Protection Commissioner (ODPC) scrutiny.

### 1.2 Success Metrics (KPIs to Track in Admin Analytics)
- Verified active providers by cadre and Nairobi sub-county.
- Booking request-to-confirmation conversion rate and median provider acceptance time.
- On-time visit arrival rate and appointment completion rate.
- Cancellation and refund rates (segmented by patient vs. provider vs. admin).
- Gross Merchandise Value (GMV), platform commission revenue, and reconciliation discrepancy rate (target: 0 unreconciled settled M-Pesa callbacks).
- Patient satisfaction rating (post-visit reviews) and repeat/follow-up care rate.

---

## 2. Detailed Business Rules & Functional Requirements

### BR-01: Geographic Scope & Launch Coverage
- **Initial Market:** Nairobi City County (e.g., Westlands, Kilimani, Karen, Lang'ata, Kileleshwa, Lavington, CBD, Parklands, South B/C, Kasarani, Embakasi, Ruaraka, Dagoretti, Kibra, Makadara, Starehe, Kamukunji).
- **Data Model Requirement:** Locations, service areas, and pricing rules must be parameterized by `country_code` (default `KE`), `county`, `sub_county`, and geofenced polygon/radius so expansion to Mombasa, Kisumu, Nakuru, Eldoret, or cross-border markets requires configuration rather than schema rewrites.

### BR-02: Professional Onboarding & Verification Gate
- Any Doctor, Nurse, Physiotherapist, or Laboratory Partner registering on the platform starts in `UNVERIFIED` / `PENDING_VERIFICATION` state.
- **Hard Gate:** Unverified or suspended professionals:
  - Cannot appear in patient search results.
  - Cannot accept or be assigned bookings.
  - Cannot create clinical documentation or access patient medical records.
- Verification requires:
  1. Valid national ID / passport verification.
  2. Active regulatory registration number and practice license upload (e.g., KMPDC for doctors/clinical officers if applicable, Nursing Council of Kenya [NCK] for nurses, Physiotherapy Council of Kenya [PCK] for physiotherapists, KMLTTB for lab partners).
  3. Academic/qualification certificates and indemnity/good-standing proof (per clinical governance decision).
  4. Dual-step approval: Operations check + Clinical Supervisor sign-off on **eligible service scope**.
  5. Ongoing license expiry tracking with automatic suspension warning/lock on expiration.

### BR-03: Patient, Dependant & Caregiver Authority
- A Patient owns their own longitudinal health profile (`is_self`).
- A Patient or Caregiver may register **Dependants** (children, elderly parents, incapacitated relatives).
- **Consent & Authority Rule:**
  - A Caregiver can view medical records or book visits for a Patient/Dependant **only** when an active `ConsentRecord` / `CaregiverRelationship` grants that specific scope (`BOOKING_ONLY`, `CLINICAL_READ`, `FULL_CARE_PROXY`) and has not been revoked or expired.
  - Minor dependants require guardian attestation; adult patients must grant or explicitly authorize proxy access unless legally documented incapacity applies.

### BR-04: Configurable Service Catalogue & Scope Matching
- Services are defined by Operations/Clinical leadership in the Admin Portal.
- Every service maps to one or more `EligibleProfessionalType` rules and an approved `ClinicalProtocol` version.
- Base pricing is stored in minor currency units (`KES` cents or integer KES-stored cleanly as integer minor units / decimal(12,2)) with configurable:
  - Base fee
  - Distance/zone surcharge rule (optional)
  - After-hours/weekend surcharge (optional)
  - Consumables/lab add-on fee (optional)

### BR-05: Booking Policy, Timeouts & Cancellation/Refund Rules
- **Conflict Prevention:** A provider cannot have overlapping `CONFIRMED`, `EN_ROUTE`, `ARRIVED`, or `IN_PROGRESS` bookings (including configurable travel buffer between visits).
- **Acceptance Timeout:** Pending requests expire automatically after a configurable SLA (e.g., 30 minutes for urgent-same-day slots, 4 hours for scheduled slots-*exact values require stakeholder sign-off*), triggering patient notification and offering reassignment/coordinator escalation.
- **Payment Timing Policy:** Configurable per service or globally (`PAY_ON_ACCEPTANCE_BEFORE_CONFIRMATION` recommended as default to prevent unpaid dispatches; alternative `PAY_UPON_BOOKING_PREAUTH` or `PAY_POST_CONSULTATION` supported via policy config).
- **Cancellation & Refund Matrix:** Policy-driven fee retention based on hours before scheduled start and cancelling party (Patient vs. Provider vs. Admin). Provider-initiated cancellations after confirmation trigger zero patient penalty (100% refund) and reliability scoring impact.

### BR-06: Financial Integrity & Commission Ledger
- Every M-Pesa STK Push creates a unique idempotency key and `Payment` record before calling Safaricom Daraja.
- Only verified server-side Daraja callbacks (or authenticated Daraja STK Query reconciliation responses) may transition a payment to `SUCCESSFUL`.
- Upon completion/settlement, a `CommissionRecord` calculates:
  - Gross patient payment
  - Platform commission (% or flat fee per service tier)
  - Applicable withholding/tax metadata (configurable per Kenyan tax rules)
  - Net provider payable balance

### BR-07: Emergency & Clinical Safety Boundaries
- Prior to booking submission, patients must acknowledge a non-emergency disclaimer and complete a clinically approved **Red-Flag Screening** checklist (e.g., severe chest pain, acute breathing difficulty, uncontrolled bleeding, loss of consciousness, stroke signs, obstetric emergency).
- If any red flag is triggered:
  - Booking submission is **blocked**.
  - An `EmergencyEscalationEvent` is logged (anonymized/minimal clinical safety log + patient reference).
  - Clear local emergency guidance (999 / 112 / St John / Red Cross / nearest emergency department advice) is displayed immediately.
  - Operations/Clinical Supervisor alert is raised if configured for in-progress visit escalations.

### BR-08: Role Separation & Least Privilege
- `OPERATIONS_ADMIN` and `FINANCE_ADMIN` can perform their operational/financial duties **without** read access to patient clinical notes, diagnoses, allergies, lab reports, or prescriptions.
- Break-glass or clinical audit access by a `CLINICAL_SUPERVISOR` requires a documented reason, specific target patient/incident scope, and generates a high-priority immutable audit event.

---

## 3. Roles & Permissions Matrix (Summary)

| Capability Area | Patient | Caregiver (Consented) | Doctor | Nurse | Physio | Lab Partner | Provider Coord | Clinical Supervisor | Ops Admin | Finance Admin | Super Admin |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Own Profile & Dependants | R/W | R/W (scoped) | - | - | - | - | - | - | R (meta) | - | R (meta) |
| Browse Services & Verified Providers | R | R | R | R | R | R | R | R | R/W | R | R/W |
| Create/Manage Bookings | R/W (own) | R/W (scoped) | R/Accept/Status | R/Accept/Status | R/Accept/Status | R (lab) | R/W (assign) | R | R/W (ops) | R (billing) | R/W |
| Provider Verification Approval | - | - | Submit own | Submit own | Submit own | Submit own | Review | Clinical Sign-off | Ops Sign-off | - | Audit/Config |
| Clinical Records (Notes/Vitals/CarePlan) | R (own) | R (if clinical consent) | R/W (assigned) | R/W (assigned) | R/W (assigned) | R/W (lab results) | - | R (oversight, audited) | **NO** | **NO** | **NO (audited break-glass only if policy allows)** |
| Prescriptions & Diagnoses | R (own) | R (if clinical consent) | R/W (within license) | R (administer/view; no Dx/Rx unless licensed) | R (view relevant) | - | - | R (oversight) | **NO** | **NO** | **NO** |
| Payments, Refunds & Commissions | Pay/View own | Pay/View scoped | View own earnings | View own earnings | View own earnings | View own earnings | - | - | View status | R/W (Refund/Reconcile) | R (audited) |
| Audit Logs & Security Config | - | - | - | - | - | - | - | R (clinical audit) | R (ops audit) | R (fin audit) | R/View (cannot delete/alter) |

---

## 4. Open Business & Clinical Questions Requiring Stakeholder Clarification

Before locking Phase 3–6 business logic, the product, clinical, and legal stakeholders must confirm:

1. **Legal Entity & Regulatory Licensing:** What is the exact registered Kenyan legal entity acting as Data Controller? Is HomeCare operating purely as a digital health facilitator/intermediary or as a licensed home-based healthcare provider/facility under KMPDC/MOH?
2. **Professional Cadres & Kenyan Scope of Practice:**
   - Will Clinical Officers (`Clinical Officers Council`) be included alongside Medical Doctors (`KMPDC`) under the `DOCTOR` / `CLINICAL_OFFICER` role?
   - Under Kenyan law, what exact prescribing authority applies to Advanced Practice Nurses / Midwives vs. Doctors?
3. **Payment Timing & Cancellation Fees:**
   - Should STK Push trigger immediately upon booking request (held/authorized), upon provider acceptance (`PAY_ON_ACCEPTANCE`), or post-visit?
   - What exact cancellation windows (e.g., >12h, 2–12h, <2h) and fee percentages apply?
4. **Provider Payout & Tax Model:**
   - What commission percentage applies per service category?
   - Are providers paid per-visit, weekly batch, or via M-Pesa B2C automatic disbursement? Are Withholding Tax (e.g., 5% professional fees in Kenya) or VAT deductions required in platform ledgers?
5. **Pricing & Travel Surcharges:**
   - Flat pricing across Nairobi zones or dynamic per-km surcharge above a base radius?
6. **Lab Partner Workflow:**
   - Does a Nurse collect the sample and hand off to a partner lab (`LAB_PARTNER`), or do lab phlebotomists conduct standalone visits?
7. **Clinical Protocols & Red-Flag Checklist:**
   - Which licensed Medical Director / Clinical Governance Board will review and formally sign off on the red-flag triage rules, vital sign alert thresholds, and 17 service clinical protocols?
8. **Data Residency & Hosting:**
   - Does the ODPC / Digital Health Act 2023 compliance posture mandate Kenyan-resident cloud hosting (or specific regional data residency exceptions/Standard Contractual Clauses if using AWS `af-south-1` Cape Town / `eu-west-1` Ireland)?
9. **Identity Provider Selection:**
   - Confirm preference between self-hosted **Keycloak** (in Docker/AWS ECS) vs. managed **AWS Cognito / Auth0** (note: Keycloak aligns directly with the default stack and avoids external vendor PII transfer concerns, at the cost of ops maintenance).
