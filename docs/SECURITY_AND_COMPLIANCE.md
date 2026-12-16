# Security, Privacy & Regulatory Compliance Plan: HomeCare

**Document Status:** Phase 1 - Draft for Legal, Security & Clinical Review  
**Last Updated:** 2026-12-15  

> **Important Compliance Disclaimer:** Implementing technical security controls does **not** constitute legal compliance or regulatory certification. Production deployment for live patient care is prohibited until all statutory registrations, Data Protection Impact Assessments (DPIAs), clinical governance sign-offs, and independent security audits are formally completed.

---

## 1. Applicable Legal & Regulatory Framework (Kenya)

1. **Kenya Data Protection Act, 2019 (DPA 2019) & Regulations (2021):**
   - Health data is classified as **Sensitive Personal Data** (Section 2 & Part IV), carrying stricter processing conditions, explicit consent/medical purpose justification, and mandatory **Data Protection Impact Assessment (DPIA)** (Section 31) before large-scale sensitive health processing.
   - Registration with the **Office of the Data Protection Commissioner (ODPC)** as Data Controller / Data Processor.
   - **Data Residency & Cross-Border Transfers (Sections 48–50):** Sensitive personal data transferred outside Kenya requires proof of appropriate safeguards or explicit legal basis/ODPC approval.
2. **Kenya Digital Health Act, 2023 & Digital Health Regulations (2025):**
   - Governs digital health systems, interoperability, health data confidentiality, and **Digital Health Agency (DHA)** certification/registration requirements.
3. **Professional & Facility Licensing Statutes:**
   - Medical Practitioners and Dentists Act (KMPDC)
   - Nurses Act (Nursing Council of Kenya - NCK)
   - Clinical Officers Act (Clinical Officers Council - COC)
   - Physiotherapists Act (Physiotherapy Council of Kenya - PCK)
   - Kenya Medical Laboratory Technicians and Technologists Act (KMLTTB)
   - Pharmacy and Poisons Act (PPB) - relevant to electronic prescription standards and handling.

### Controller / Processor Mapping (To Be Confirmed by Legal Counsel)
| Entity | Expected Role | Responsibility |
|---|---|---|
| **HomeCare Operating Entity (Kenya Ltd - TBD)** | **Data Controller** | Determines purpose/means of platform health & operational data processing, consent collection, retention, and breach notification. |
| **Cloud Infrastructure & Comms Sub-processors (AWS, Africa's Talking, Google Maps, Sentry)** | **Data Processors** | Process data strictly under signed DPAs; clinical PHI must be excluded from third-party error/analytics payloads (e.g., Sentry scrubbing). |
| **Independent/Partner Healthcare Professionals & Labs** | **Joint Controllers or Authorized Clinical Users (TBD by contract)** | Accountable for accuracy and professional ethics of clinical documentation authored under their license. |

---

## 2. Technical Security Controls Architecture

| Control Domain | Implementation Standard |
|---|---|
| **Transport Security** | TLS 1.2 / 1.3 enforced everywhere; HSTS enabled; HTTPS redirects; secure WebSocket (`wss://`). |
| **Encryption at Rest** | RDS PostgreSQL AES-256 (KMS), S3 SSE-KMS private buckets, Redis encrypted at rest, encrypted EBS volumes, field-level encryption for National IDs / sensitive tokens. |
| **Authentication & MFA** | Keycloak OIDC with Argon2id/PBKDF2 password hashing, short-lived access tokens (5–15 min), refresh token rotation, account lockout/brute-force protection. **Mandatory MFA** for `DOCTOR`, `NURSE`, `PHYSIOTHERAPIST`, `LAB_PARTNER`, `CLINICAL_SUPERVISOR`, `OPERATIONS_ADMIN`, `FINANCE_ADMIN`, `SUPER_ADMIN`; optional MFA for Patients/Caregivers; Mobile Biometric local unlock backed by OS Keychain/Keystore. |
| **Authorization (RBAC + ABAC)** | Default-deny guards on all API routes; backend enforces relationship/consent/assignment checks (`patientId`, `bookingId`, `consentRecord`). Admins blocked from clinical routes. |
| **Input & Injection Defense** | Strict DTO validation (`class-validator`), Prisma parameterized queries (no raw string-concatenated SQL), React auto-escaping + strict Content-Security-Policy (CSP), SameSite cookies / CSRF tokens for cookie sessions. |
| **API & Payment Security** | Tiered rate limiting (`@nestjs/throttler` + Redis), `Idempotency-Key` enforcement, Daraja callback IP allowlist / cryptographic validation + mandatory server-side STK Query verification. |
| **Document & Upload Security** | Pre-signed S3 URLs (60–120s TTL), server-side MIME & magic-byte verification, file size limits, quarantine until malware scan (`CLAMAV`/scanner) passes, no SVG scripts. |
| **Audit Logging** | Append-only `audit_logs` capturing actor, role, IP, resource, outcome, timestamp, and reason for every login, failed auth, RBAC denial, clinical read/write/export, verification decision, refund, and role change. |
| **Secrets Management** | `.env` excluded from Git; production secrets stored in AWS Secrets Manager with rotation; zero hardcoded keys. |

---

## 3. Privacy-by-Design Measures

1. **Minimum Necessary Data in Notifications:** SMS/Push/Email never include diagnoses, symptoms, prescriptions, or full patient names alongside clinical terms.
2. **Location Privacy:** Exact patient street/GPS coordinates are withheld until booking is confirmed/assigned to the specific clinician and hidden once visit is archived/completed beyond operational retention needs.
3. **Caregiver Granular Consent:** Time-bound, revocable consent records distinguish `BOOKING_ONLY` vs `CLINICAL_READ` vs `FULL_PROXY`.
4. **PHI Redaction in Observability:** Structured logger (`pino`) and Sentry `beforeSend` hooks redact `password`, `token`, `authorization`, `nationalId`, `clinicalNotes`, `diagnoses`, `mpesaReceipt`, and `phone`.

---

## 4. Incident Response & Backup / DR Posture

- **Backups:** Automated daily encrypted RDS snapshots + continuous WAL archiving (Point-in-Time Recovery); quarterly restore drill documented and verified.
- **Breach Notification Readiness:** Under Kenya DPA 2019 (Section 43), personal data breaches must be notified to the ODPC without undue delay (**within 72 hours** of becoming aware) and affected data subjects notified where required.
- **Security Incident Runbook (Phase 8/9 Deliverable):** Containment (token revocation, account suspension), forensic log preservation, root-cause remediation, and regulatory reporting workflow.

---

## 5. Outstanding Regulatory & Legal Action Items (Pre-Launch Blockers)
1. Confirm exact Kenyan legal entity name, KMPDC/MOH facility vs. platform registration classification, and Data Protection Officer (DPO) appointment.
2. Complete formal **DPIA** and **ODPC Registration** as Data Controller.
3. Apply for **Digital Health Agency (DHA)** certification/compliance assessment under the Digital Health Act 2023 & 2025 Regulations.
4. Execute Data Processing Agreements (DPAs) with cloud, SMS, email, and mapping providers and verify cross-border transfer compliance.
5. Obtain legal review of Privacy Policy, Terms & Conditions, Patient Consent forms, and Provider Independent Contractor/Clinical Governance agreements.
6. Conduct independent penetration test and clinical safety hazard review prior to onboarding real patients.
