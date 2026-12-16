# Product Requirements Document (PRD): HomeCare

**Document Status:** Phase 1 - Draft for Stakeholder Review  
**Version:** 0.1.0  
**Last Updated:** 2026-12-15  
**Target Launch Market:** Nairobi, Kenya (extensible to additional Kenyan counties and East/Sub-Saharan Africa)  

---

## 1. Product Vision & Overview

- **Product Name:** HomeCare  
- **Tagline:** *Healthcare at Your Doorstep.*  
- **Vision:** Make safe, coordinated, accountable medical and nursing care accessible at home for patients and families across Kenya, starting in Nairobi.  
- **Positioning:** HomeCare is a digital healthcare delivery and clinical coordination platform-**not** a casual gig-booking marketplace and **not** an emergency ambulance dispatch service.

### 1.1 Problem Statement
Patients and families in Nairobi and urban Kenya face significant friction when accessing non-emergency healthcare:
1. Long outpatient waiting times and travel/traffic burdens in Nairobi.
2. Mobility limitations among elderly, post-operative, disabled, or chronically ill patients.
3. Fragmented continuity of care between home caregivers, visiting clinicians, and follow-up clinics.
4. Difficulty verifying whether an independent home-visit clinician holds valid regulatory licensure.
5. Lack of structured, attributable home-visit clinical records, vital-sign trends, and coordinated care plans.

### 1.2 Target Users & Personas
| Persona | Role(s) | Primary Needs |
|---|---|---|
| **Patient** | `PATIENT` | Discover verified clinicians, book home visits for self, pay via M-Pesa, view records & prescriptions, request follow-ups. |
| **Family Caregiver** | `CAREGIVER` | Manage care for elderly parents or dependants with explicit consent, track visit status, coordinate follow-ups. |
| **Doctor / Clinical Officer** | `DOCTOR` | Review assigned visits, document consultations, vitals, diagnoses, prescriptions, and referrals; manage availability & earnings. |
| **Registered Nurse** | `NURSE` | Perform nursing visits, wound care, vitals/glucose/BP monitoring, medication adherence, post-op care, care plan execution. |
| **Physiotherapist** | `PHYSIOTHERAPIST` | Deliver home physiotherapy and rehabilitation sessions, track functional care plans. |
| **Laboratory Partner** | `LAB_PARTNER` | Receive sample collection/lab orders, upload verified laboratory reports within authorized scope. |
| **Provider Coordinator** | `PROVIDER_COORDINATOR` | Manage provider onboarding, operational assignment overrides, coverage gaps. |
| **Clinical Supervisor** | `CLINICAL_SUPERVISOR` | Review clinical quality, incidents, protocol adherence, and credential clinical scope. |
| **Operations Admin** | `OPERATIONS_ADMIN` | Oversee bookings, support tickets, service catalogue, and provider operations without automatic clinical record access. |
| **Finance Admin** | `FINANCE_ADMIN` | Reconcile M-Pesa transactions, manage refunds, commissions, and payouts without clinical record access. |
| **Super Administrator** | `SUPER_ADMIN` | System configuration and role governance; all privileged actions strictly logged in immutable audit trails. |

---

## 2. Ecosystem & Product Scope

HomeCare consists of five interconnected surfaces backed by a single modular-monolith backend API:

1. **Public Website & Patient/Caregiver Web Application (`apps/web`)**
   - Public marketing, service discovery, verified professional directory (public-safe profile fields only), FAQ, emergency disclaimer, registration/login, privacy policy, and terms.
   - Patient & Caregiver portal: dashboard, profile, dependants, service finder, visit booking, appointments, longitudinal medical records, prescriptions, follow-ups, M-Pesa payments, notifications, support, and settings.
2. **Patient Mobile Application (`apps/mobile` - Flutter Android & iOS)**
   - Feature-equivalent patient & caregiver core workflows consuming the same REST/WebSocket backend APIs.
   - Mobile-native enhancements: Firebase Cloud Messaging (FCM) push notifications, GPS/map address pinning, saved addresses, appointment reminders, offline-resilient cached appointment summaries (non-sensitive or encrypted), biometric unlock (app lock / session re-auth where device supports), and one-tap emergency guidance modal.
3. **Healthcare Professional Portal (`apps/web` role-scoped workspace `/provider/*`)**
   - Registration & credential submission (KMPDC, NCK, PPB, physiotherapy/allied council license numbers & certificates), verification status tracker, specializations, service-area polygons/zones, availability calendar, booking queue (accept/reject), active visit status transitions, assigned patient summaries, consultation workspace, vital signs, care plans, prescriptions, follow-up recommendations, earnings & commission statements, performance metrics.
4. **Administrative Dashboard (`apps/web` role-scoped workspace `/admin/*`)**
   - Operational KPIs, user & role management, provider verification queue, service catalogue configuration, booking & manual assignment console, M-Pesa transaction & reconciliation ledger, refund approvals, commission rules, support tickets, immutable audit logs, security monitoring, system configuration, operational & financial reports.
   - **Strict Privacy Boundary:** Admin roles do **not** receive automatic access to clinical notes, diagnoses, prescriptions, or lab results.
5. **Clinical Management Workspace (`apps/web` role-scoped workspace `/clinical/*`)**
   - Dedicated clinical interface for authorized treating professionals and `CLINICAL_SUPERVISOR` roles: longitudinal patient profiles, allergies, conditions, medication history, vital trends, versioned consultation notes, diagnoses, treatment/care plans, prescriptions, lab reports, clinical attachments, follow-ups, referrals, and clinical incident reporting.

---

## 3. Initial Service Catalogue (Configurable)

All 17 initial services must be configurable in the Admin Dashboard with name, description, category, eligible professional roles/credentials, estimated duration, base price (KES), surcharges (e.g., distance/after-hours/consumables), geographic coverage, booking prerequisites, clinical protocol reference, and active status:

1. Doctor home visits (`DOCTOR`)
2. General medical consultations (`DOCTOR`)
3. Nursing home visits (`NURSE`)
4. Elderly care (`NURSE`, `PHYSIOTHERAPIST` as applicable)
5. Chronic disease monitoring (`DOCTOR`, `NURSE`)
6. Blood pressure monitoring (`DOCTOR`, `NURSE`)
7. Blood glucose monitoring (`DOCTOR`, `NURSE`)
8. Wound dressing and wound care (`NURSE`, `DOCTOR`)
9. Post-operative home care (`DOCTOR`, `NURSE`, `PHYSIOTHERAPIST` per protocol)
10. Physiotherapy (`PHYSIOTHERAPIST`)
11. Rehabilitation support (`PHYSIOTHERAPIST`, `NURSE` per protocol)
12. Maternal and child healthcare (`DOCTOR`, `NURSE` with midwifery/MCH scope)
13. Palliative care (`DOCTOR`, `NURSE` with palliative protocol)
14. Laboratory sample collection (`NURSE`, `LAB_PARTNER` phlebotomy scope)
15. Specialist consultations (`DOCTOR` with verified specialist qualification)
16. Medication adherence support (`NURSE`, `DOCTOR`)
17. Post-hospital discharge follow-up (`DOCTOR`, `NURSE`, `PHYSIOTHERAPIST` per discharge plan)

> **Eligibility Invariant:** Service eligibility is strictly gated by verified license, active credential status, approved scope of practice, and clinical protocol mapping-never by provider self-selection alone.

---

## 4. Core Functional Requirements Summary

### 4.1 Booking & Appointment Engine
- 20-step lifecycle from service selection and address coverage verification through provider acceptance/assignment, payment policy enforcement, real-time visit status progression (`DRAFT` → `REQUESTED` → `PENDING_ACCEPTANCE` → `ACCEPTED` → `ASSIGNED` → `CONFIRMED` → `EN_ROUTE` → `ARRIVED` → `IN_PROGRESS` → `COMPLETED`, plus `CANCELLED`, `REJECTED`, `RESCHEDULED`, `PAYMENT_PENDING`, `REFUNDED`), clinical documentation, reconciliation, and feedback/follow-up.
- Server-enforced state machine transitions, double-booking conflict detection, slot buffer validation, assignment timeouts, and coordinator intervention.

### 4.2 Provider Matching & Location Services
- Google Maps Platform integration (Places Autocomplete, Geocoding, Distance Matrix/Routes, interactive map pin).
- Discovery ranked/filtered by verification status, service eligibility, availability, service-area coverage, distance, and travel-time estimate.
- **No blind proximity auto-assignment:** Patient selects an eligible provider or requests coordinator/admin-assisted assignment.
- Precise home coordinates and street addresses are hidden from unverified/unassigned providers and masked in non-essential logs.

### 4.3 Payments & M-Pesa Integration (Safaricom Daraja)
- STK Push (Lipa na M-Pesa Online), server-side callback verification, STK Query fallback verification, idempotent payment intents, full double-entry style financial ledger (`payments`, `transactions`, `refunds`, `commissions`).
- Payment state machine (`INITIATED`, `PENDING`, `SUCCESSFUL`, `FAILED`, `EXPIRED`, `REFUNDED`, `REVERSED`).
- Architecture abstracted via a `PaymentGateway` interface to support card/mobile-wallet adapters later without rewriting booking logic.

### 4.4 Longitudinal Medical Records & Clinical Safety
- Structured records: demographics, emergency contacts, allergies, active/past conditions, medications, 7 vital signs (BP, HR, temperature, respiratory rate, SpO2, weight, blood glucose), consultations, diagnoses, care plans, prescriptions, lab results, attachments, follow-ups, referrals.
- **Immutability & Versioning:** Finalized clinical records cannot be silently overwritten; corrections append a signed addendum/revision with author, timestamp, and reason.
- **Emergency Safety Gate:** Prominent emergency disclaimers, red-flag symptom screening before booking submission, blocking emergency presentations from entering normal home-visit queues, immediate display of Kenyan emergency guidance/hotlines, and incident/escalation logging.

### 4.5 Notifications
- Unified notification service dispatching via Email, SMS (Kenya-capable gateway e.g., Africa's Talking), Firebase Push (FCM), and In-App WebSockets/inbox.
- **Privacy Rule:** SMS, email subjects, and push payloads must never leak diagnoses, medications, or sensitive health details-use neutral prompts linking into authenticated views.

---

## 5. Non-Functional Requirements

| Category | Target / Requirement |
|---|---|
| **Security & Privacy** | Alignment with Kenya Data Protection Act (2019), Digital Health Act (2023), 2025 Digital Health Regulations; TLS 1.2+/HTTPS, AES-256 encryption at rest, RBAC + ABAC ownership/assignment checks, MFA for privileged/clinical roles, immutable audit trail. |
| **Availability** | 99.5%+ target uptime for API and booking engine in production; zero-downtime DB migrations; automated daily encrypted backups. |
| **Performance** | P95 API read latency < 300 ms under standard Nairobi launch load; paginated lists; indexed geospatial & booking queries. |
| **Accessibility & UX** | WCAG 2.1 AA contrast and keyboard/screen-reader accessibility; clear typography (`Inter`); large touch targets and plain-language guidance for older adults and caregivers. |
| **Maintainability** | TypeScript strict mode across backend and web; modular monolith in NestJS; Prisma migrations; automated unit, integration, E2E, and security tests. |
| **Future AI Readiness** | Event-driven hooks and clean data boundaries for future non-diagnostic admin AI (triage routing assistance, scheduling, document classification), gated by privacy/clinical approval and explicit human-in-the-loop review. |

---

## 6. Out of Scope for Initial Launch (Unless Explicitly Approved)
1. Emergency ambulance / EMS dispatch.
2. Autonomous AI diagnosis, automated prescribing, or unreviewed clinical triage.
3. Direct e-pharmacy fulfillment / drug delivery logistics (Phase 1 records and exports prescriptions; pharmacy partner integration is future scope).
4. Insurance/SHA real-time claims adjudication (future payment adapter).
5. Microservices decomposition (explicitly avoided in favor of a NestJS modular monolith).
