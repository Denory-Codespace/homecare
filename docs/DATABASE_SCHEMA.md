# Database Schema & Entity Relationship Design: HomeCare

**Document Status:** Phase 1 - Draft for Review  
**Database Engine:** PostgreSQL 16+  
**ORM & Migrations:** Prisma ORM (`apps/api/prisma/schema.prisma`)  
**Last Updated:** 2026-12-15  

---

## 1. Design Principles

1. **Normalization & Referential Integrity:** Strict foreign keys, explicit join tables, and domain-specific tables (no generic catch-all JSON bags for core entities).
2. **Monetary Precision:** Financial fields stored as `Decimal(12, 2)` with explicit ISO currency code (`KES`).
3. **Timestamps & Soft Deletion:** All mutable tables include `created_at`, `updated_at`. User/patient/service entities use `deleted_at` soft-deletion where clinically/legally permitted; **clinical records and financial/audit ledgers are never hard-deleted**.
4. **Immutable Clinical & Financial History:**
   - `clinical_notes`, `diagnoses`, `prescriptions`, `audit_logs`, and `transactions` are append-only/versioned (`parent_record_id`, `version_number`, `amendment_reason`).
5. **Data Retention & PII Separation:** Core identity (`users`) separated from clinical health profile (`medical_records`) to support least-privilege admin operations and future pseudonymized analytics.

---

## 2. Entity Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : assigned_to
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : included_in

    USERS ||--o| PATIENTS : profile
    USERS ||--o| CAREGIVERS : profile
    USERS ||--o| HEALTHCARE_PROFESSIONALS : profile

    PATIENTS ||--o{ PATIENT_DEPENDANTS : has
    CAREGIVERS ||--o{ CAREGIVER_PATIENT_LINKS : cares_for
    PATIENTS ||--o{ CAREGIVER_PATIENT_LINKS : linked_to
    USERS ||--o{ CONSENT_RECORDS : grants

    PATIENTS ||--o{ ADDRESSES : owns
    HEALTHCARE_PROFESSIONALS ||--o{ PROFESSIONAL_QUALIFICATIONS : holds
    HEALTHCARE_PROFESSIONALS ||--o{ PROFESSIONAL_VERIFICATIONS : undergoes
    HEALTHCARE_PROFESSIONALS ||--o{ PROVIDER_SERVICE_ELIGIBILITY : qualified_for
    HEALTHCARE_PROFESSIONALS ||--o{ SERVICE_AREAS : covers
    HEALTHCARE_PROFESSIONALS ||--o{ PROVIDER_AVAILABILITY : defines

    SERVICE_CATEGORIES ||--o{ HEALTHCARE_SERVICES : groups
    HEALTHCARE_SERVICES ||--o{ PROVIDER_SERVICE_ELIGIBILITY : permits
    HEALTHCARE_SERVICES ||--o{ BOOKINGS : requested_for

    PATIENTS ||--o{ BOOKINGS : receives_care
    ADDRESSES ||--o{ BOOKINGS : visit_location
    HEALTHCARE_PROFESSIONALS ||--o{ BOOKINGS : assigned_provider
    BOOKINGS ||--o{ BOOKING_STATUS_HISTORY : tracks
    BOOKINGS ||--o{ ASSIGNMENTS : assignment_attempts
    BOOKINGS ||--o{ REVIEWS : rated_by

    BOOKINGS ||--o{ PAYMENTS : billed_via
    PAYMENTS ||--o{ TRANSACTIONS : gateway_events
    PAYMENTS ||--o{ REFUNDS : refunded_via
    BOOKINGS ||--o| COMMISSION_RECORDS : settles

    PATIENTS ||--|| MEDICAL_RECORDS : longitudinal_chart
    MEDICAL_RECORDS ||--o{ ALLERGIES : records
    MEDICAL_RECORDS ||--o{ MEDICAL_CONDITIONS : records
    MEDICAL_RECORDS ||--o{ MEDICATIONS : records
    MEDICAL_RECORDS ||--o{ VITAL_SIGNS : measures
    MEDICAL_RECORDS ||--o{ CLINICAL_ATTACHMENTS : stores

    BOOKINGS ||--o| CONSULTATIONS : produces
    CONSULTATIONS ||--o{ CLINICAL_NOTES : documents
    CONSULTATIONS ||--o{ DIAGNOSES : records
    CONSULTATIONS ||--o{ PRESCRIPTIONS : issues
    CONSULTATIONS ||--o{ CARE_PLANS : establishes
    CONSULTATIONS ||--o{ FOLLOW_UPS : schedules
    CONSULTATIONS ||--o{ REFERRALS : generates
    CONSULTATIONS ||--o{ CLINICAL_INCIDENTS : flags

    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ SUPPORT_TICKETS : submits
    USERS ||--o{ AUDIT_LOGS : actor
```

---

## 3. Core Tables Specification

### 3.1 Identity, RBAC & Consent
| Table | Key Columns & Types | Constraints & Indexes |
|---|---|---|
| `users` | `id` (UUID PK), `keycloak_sub` (VARCHAR UK), `email` (VARCHAR UK), `phone_e164` (VARCHAR UK), `full_name`, `status` (ENUM: `ACTIVE`, `PENDING`, `SUSPENDED`, `DEACTIVATED`), `mfa_enabled` (BOOL), `last_login_at`, `created_at`, `updated_at`, `deleted_at` | `UNIQUE(email)`, `UNIQUE(phone_e164)`, `UNIQUE(keycloak_sub)`, `INDEX(status)` |
| `roles` | `id` (UUID PK), `code` (ENUM/VARCHAR UK: `PATIENT`, `CAREGIVER`, `DOCTOR`, `NURSE`, `PHYSIOTHERAPIST`, `LAB_PARTNER`, `PROVIDER_COORDINATOR`, `CLINICAL_SUPERVISOR`, `OPERATIONS_ADMIN`, `FINANCE_ADMIN`, `SUPER_ADMIN`), `name`, `description` | `UNIQUE(code)` |
| `permissions` | `id` (UUID PK), `code` (VARCHAR UK, e.g. `clinical.notes.write`), `domain`, `description` | `UNIQUE(code)` |
| `user_roles` | `id` (UUID PK), `user_id` (FK -> `users`), `role_id` (FK -> `roles`), `granted_by` (FK -> `users`), `granted_at`, `revoked_at` | `INDEX(user_id, role_id)` |
| `role_permissions` | `role_id` (FK), `permission_id` (FK) | `PK(role_id, permission_id)` |
| `consent_records` | `id` (UUID PK), `grantor_user_id` (FK), `patient_id` (FK), `grantee_user_id` (FK NULL), `consent_type` (`TERMS`, `PRIVACY_DATA_PROCESSING`, `CAREGIVER_ACCESS`, `CLINICAL_SHARING`), `scope` (JSONB/ARRAY), `version`, `granted_at`, `expires_at`, `revoked_at`, `ip_address` | `INDEX(patient_id, consent_type, revoked_at)` |

### 3.2 Patients, Dependants, Caregivers & Addresses
| Table | Key Columns & Types | Constraints & Indexes |
|---|---|---|
| `patients` | `id` (UUID PK), `user_id` (FK NULL if dependant without login), `primary_account_user_id` (FK -> `users`), `full_name`, `date_of_birth` (DATE), `sex` (ENUM), `national_id_encrypted` (TEXT NULL), `blood_group`, `emergency_contact_name`, `emergency_contact_phone`, `emergency_contact_relation`, `is_dependant` (BOOL), `created_at`, `updated_at`, `deleted_at` | `INDEX(primary_account_user_id)`, `UNIQUE(user_id)` (partial where non-null) |
| `caregivers` | `id` (UUID PK), `user_id` (FK UK -> `users`), `relationship_notes`, `created_at`, `updated_at` | `UNIQUE(user_id)` |
| `caregiver_patient_links` | `id` (UUID PK), `caregiver_id` (FK), `patient_id` (FK), `relationship` (`PARENT`, `SPOUSE`, `CHILD`, `GUARDIAN`, `OTHER`), `access_scope` (`BOOKING_ONLY`, `CLINICAL_READ`, `FULL_PROXY`), `status` (`PENDING`, `ACTIVE`, `REVOKED`), `consent_record_id` (FK), `created_at` | `UNIQUE(caregiver_id, patient_id)` |
| `patient_dependants` | `id` (UUID PK), `guardian_user_id` (FK -> `users`), `patient_id` (FK -> `patients`), `relationship`, `guardian_attestation_at`, `created_at` | `UNIQUE(guardian_user_id, patient_id)` |
| `addresses` | `id` (UUID PK), `user_id` (FK), `label` (`Home`, `Parents House`), `country_code` (`KE`), `county` (`Nairobi`), `sub_county`, `estate_area`, `street_address`, `building_apartment`, `landmark`, `latitude` (DECIMAL 9,6), `longitude` (DECIMAL 9,6), `place_id`, `is_default` (BOOL), `created_at`, `deleted_at` | `INDEX(user_id)`, `INDEX(county, sub_county)` |

### 3.3 Healthcare Professionals & Verification
| Table | Key Columns & Types | Constraints & Indexes |
|---|---|---|
| `healthcare_professionals` | `id` (UUID PK), `user_id` (FK UK -> `users`), `cadre` (`DOCTOR`, `NURSE`, `PHYSIOTHERAPIST`, `LAB_PARTNER`), `bio`, `years_experience`, `verification_status` (`UNVERIFIED`, `PENDING_REVIEW`, `UNDER_CLINICAL_REVIEW`, `VERIFIED`, `SUSPENDED`, `REJECTED`), `is_accepting_bookings` (BOOL), `base_latitude`, `base_longitude`, `rating_avg` (DECIMAL 3,2), `rating_count` (INT), `verified_at`, `created_at`, `updated_at` | `UNIQUE(user_id)`, `INDEX(cadre, verification_status, is_accepting_bookings)` |
| `professional_qualifications` | `id` (UUID PK), `professional_id` (FK), `regulatory_body` (`KMPDC`, `NCK`, `PCK`, `KMLTTB`, `COC`), `registration_number` (VARCHAR), `license_number` (VARCHAR), `specialization`, `institution`, `issued_date`, `expiry_date`, `document_s3_key`, `status` (`PENDING`, `APPROVED`, `EXPIRED`, `REJECTED`), `created_at` | `INDEX(professional_id)`, `INDEX(regulatory_body, registration_number)`, `INDEX(expiry_date)` |
| `professional_verifications` | `id` (UUID PK), `professional_id` (FK), `stage` (`OPS_CHECK`, `CLINICAL_CHECK`), `reviewer_user_id` (FK), `decision` (`APPROVED`, `REJECTED`, `NEEDS_INFO`), `notes`, `decided_at` | `INDEX(professional_id, stage)` |
| `service_areas` | `id` (UUID PK), `professional_id` (FK), `country_code`, `county`, `sub_county`, `center_lat`, `center_lng`, `radius_km` (DECIMAL 5,2), `is_active` (BOOL) | `INDEX(county, sub_county, is_active)` |
| `provider_availability` | `id` (UUID PK), `professional_id` (FK), `day_of_week` (SMALLINT NULL), `specific_date` (DATE NULL), `start_time` (TIME), `end_time` (TIME), `is_blocked` (BOOL), `created_at` | `INDEX(professional_id, day_of_week, specific_date)` |

### 3.4 Service Catalogue
| Table | Key Columns & Types | Constraints & Indexes |
|---|---|---|
| `service_categories` | `id` (UUID PK), `slug` (UK), `name`, `description`, `sort_order`, `is_active` | `UNIQUE(slug)` |
| `healthcare_services` | `id` (UUID PK), `category_id` (FK), `code` (UK), `name`, `description`, `eligible_cadres` (ARRAY/JSONB), `estimated_duration_mins` (INT), `base_price_kes` (DECIMAL 12,2), `additional_charges_policy` (JSONB), `geographic_availability` (JSONB), `booking_requirements` (JSONB), `clinical_protocol_ref`, `is_active` (BOOL), `created_at`, `updated_at` | `UNIQUE(code)`, `INDEX(category_id, is_active)` |
| `provider_service_eligibility` | `id` (UUID PK), `professional_id` (FK), `service_id` (FK), `approved_by_clinical_supervisor_id` (FK), `approved_at`, `revoked_at` | `UNIQUE(professional_id, service_id)` |

### 3.5 Booking & Assignment Engine
| Table | Key Columns & Types | Constraints & Indexes |
|---|---|---|
| `bookings` | `id` (UUID PK), `booking_reference` (VARCHAR UK, e.g., `HC-2026-000123`), `patient_id` (FK), `booked_by_user_id` (FK), `service_id` (FK), `professional_id` (FK NULL), `address_id` (FK), `status` (ENUM of 15 lifecycle states), `scheduled_start_at` (TIMESTAMPTZ), `scheduled_end_at` (TIMESTAMPTZ), `reason_for_visit` (TEXT), `patient_notes` (TEXT), `red_flag_screening_passed` (BOOL), `quoted_price_kes` (DECIMAL 12,2), `payment_policy` (ENUM), `cancellation_reason`, `cancelled_by_user_id`, `created_at`, `updated_at` | `UNIQUE(booking_reference)`, `INDEX(patient_id, status)`, `INDEX(professional_id, scheduled_start_at, status)`, `INDEX(status, scheduled_start_at)` |
| `booking_status_history` | `id` (UUID PK), `booking_id` (FK), `from_status`, `to_status`, `changed_by_user_id` (FK), `reason`, `metadata` (JSONB), `created_at` | `INDEX(booking_id, created_at)` |
| `assignments` | `id` (UUID PK), `booking_id` (FK), `professional_id` (FK), `assignment_mode` (`PATIENT_SELECTED`, `COORDINATOR_ASSIGNED`), `assigned_by_user_id` (FK), `status` (`OFFERED`, `ACCEPTED`, `REJECTED`, `TIMED_OUT`, `REASSIGNED`), `expires_at` (TIMESTAMPTZ), `responded_at` | `INDEX(booking_id, status)`, `INDEX(professional_id, status)` |

### 3.6 Payments, Refunds & Commissions (Financial Ledger)
| Table | Key Columns & Types | Constraints & Indexes |
|---|---|---|
| `payments` | `id` (UUID PK), `booking_id` (FK), `payer_user_id` (FK), `idempotency_key` (VARCHAR UK), `provider` (`MPESA_DARAJA`, `CARD_FUTURE`), `amount_kes` (DECIMAL 12,2), `currency` (`KES`), `status` (`INITIATED`, `PENDING`, `SUCCESSFUL`, `FAILED`, `EXPIRED`, `REFUNDED`, `REVERSED`), `merchant_request_id`, `checkout_request_id` (UK NULL), `mpesa_receipt_number` (UK NULL), `phone_masked`, `paid_at`, `created_at`, `updated_at` | `UNIQUE(idempotency_key)`, `UNIQUE(checkout_request_id)`, `UNIQUE(mpesa_receipt_number)`, `INDEX(booking_id, status)` |
| `transactions` | `id` (UUID PK), `payment_id` (FK), `event_type` (`STK_INITIATED`, `CALLBACK_RECEIVED`, `QUERY_VERIFIED`, `REFUND_POSTED`), `direction` (`DEBIT`, `CREDIT`), `amount_kes`, `gateway_reference`, `raw_payload_sanitized` (JSONB), `created_at` | `INDEX(payment_id, created_at)` |
| `refunds` | `id` (UUID PK), `payment_id` (FK), `booking_id` (FK), `amount_kes` (DECIMAL 12,2), `reason`, `status` (`REQUESTED`, `APPROVED`, `PROCESSED`, `REJECTED`), `requested_by_user_id`, `approved_by_finance_user_id`, `external_reference`, `processed_at`, `created_at` | `INDEX(payment_id)`, `INDEX(status)` |
| `commission_records` | `id` (UUID PK), `booking_id` (FK UK), `payment_id` (FK), `professional_id` (FK), `gross_amount_kes`, `commission_rate_pct`, `platform_commission_kes`, `provider_net_kes`, `payout_status` (`PENDING`, `READY`, `PAID`), `payout_reference`, `created_at` | `UNIQUE(booking_id)`, `INDEX(professional_id, payout_status)` |

### 3.7 Longitudinal Medical Records & Clinical Documentation
| Table | Key Columns & Types | Constraints & Indexes |
|---|---|---|
| `medical_records` | `id` (UUID PK), `patient_id` (FK UK), `summary_notes`, `created_at`, `updated_at` | `UNIQUE(patient_id)` |
| `allergies` | `id` (UUID PK), `medical_record_id` (FK), `allergen`, `reaction`, `severity` (`MILD`, `MODERATE`, `SEVERE`, `LIFE_THREATENING`), `recorded_by_user_id` (FK), `is_active` (BOOL), `recorded_at` | `INDEX(medical_record_id, is_active)` |
| `medical_conditions` | `id` (UUID PK), `medical_record_id` (FK), `condition_name`, `icd10_code` (NULL), `status` (`ACTIVE`, `RESOLVED`, `CHRONIC`), `diagnosed_date`, `recorded_by_user_id` (FK), `created_at` | `INDEX(medical_record_id, status)` |
| `medications` | `id` (UUID PK), `medical_record_id` (FK), `medication_name`, `dosage`, `frequency`, `route`, `start_date`, `end_date`, `is_active` (BOOL), `recorded_by_user_id` (FK), `created_at` | `INDEX(medical_record_id, is_active)` |
| `vital_signs` | `id` (UUID PK), `medical_record_id` (FK), `consultation_id` (FK NULL), `recorded_by_user_id` (FK), `systolic_bp`, `diastolic_bp`, `heart_rate_bpm`, `temperature_c` (DECIMAL 4,1), `respiratory_rate`, `spo2_pct`, `weight_kg` (DECIMAL 5,2), `blood_glucose_mmol` (DECIMAL 5,2), `recorded_at` | `INDEX(medical_record_id, recorded_at DESC)` |
| `consultations` | `id` (UUID PK), `booking_id` (FK UK), `medical_record_id` (FK), `professional_id` (FK), `chief_complaint`, `status` (`IN_PROGRESS`, `FINALIZED`, `AMENDED`), `started_at`, `finalized_at`, `created_at` | `UNIQUE(booking_id)`, `INDEX(medical_record_id, started_at DESC)` |
| `clinical_notes` | `id` (UUID PK), `consultation_id` (FK), `author_user_id` (FK), `note_type` (`SOAP`, `NURSING`, `PHYSIO`, `ADDENDUM`), `subjective`, `objective`, `assessment`, `plan`, `version_number` (INT), `supersedes_note_id` (FK NULL), `amendment_reason` (NULL), `is_locked` (BOOL), `created_at` | `INDEX(consultation_id, version_number)` |
| `diagnoses` | `id` (UUID PK), `consultation_id` (FK), `author_user_id` (FK), `icd10_code`, `description`, `certainty` (`WORKING`, `CONFIRMED`, `RULED_OUT`), `version_number`, `supersedes_id` (FK NULL), `created_at` | `INDEX(consultation_id)` |
| `prescriptions` | `id` (UUID PK), `consultation_id` (FK), `medical_record_id` (FK), `prescriber_id` (FK -> `healthcare_professionals`), `prescription_number` (UK), `items` (JSONB or normalized `prescription_items` table - normalized `prescription_items` recommended), `instructions`, `status` (`ACTIVE`, `CANCELLED`, `EXPIRED`), `issued_at`, `expires_at` | `UNIQUE(prescription_number)`, `INDEX(medical_record_id, issued_at DESC)` |
| `prescription_items` | `id` (UUID PK), `prescription_id` (FK), `drug_name`, `strength`, `dosage_form`, `dose`, `frequency`, `duration_days`, `quantity`, `notes` | `INDEX(prescription_id)` |
| `care_plans` | `id` (UUID PK), `medical_record_id` (FK), `consultation_id` (FK NULL), `author_professional_id` (FK), `title`, `goals`, `interventions`, `start_date`, `review_date`, `status` (`ACTIVE`, `COMPLETED`, `DISCONTINUED`), `created_at` | `INDEX(medical_record_id, status)` |
| `follow_ups` | `id` (UUID PK), `consultation_id` (FK), `patient_id` (FK), `recommended_service_id` (FK), `recommended_date`, `reason`, `resulting_booking_id` (FK NULL), `status` (`RECOMMENDED`, `BOOKED`, `COMPLETED`, `MISSED`) | `INDEX(patient_id, status)` |
| `referrals` | `id` (UUID PK), `consultation_id` (FK), `patient_id` (FK), `referring_professional_id` (FK), `target_specialty_or_facility`, `urgency` (`ROUTINE`, `URGENT`, `EMERGENCY`), `clinical_summary`, `created_at` | `INDEX(patient_id)` |
| `clinical_attachments` | `id` (UUID PK), `medical_record_id` (FK), `consultation_id` (FK NULL), `uploaded_by_user_id` (FK), `attachment_type` (`LAB_REPORT`, `IMAGING`, `DISCHARGE_SUMMARY`, `WOUND_PHOTO`, `OTHER`), `file_name`, `mime_type`, `size_bytes`, `s3_key` (UK), `sha256_checksum`, `scan_status` (`PENDING`, `CLEAN`, `QUARANTINED`), `created_at` | `INDEX(medical_record_id, attachment_type)` |
| `clinical_incidents` | `id` (UUID PK), `consultation_id` (FK NULL), `booking_id` (FK NULL), `reported_by_user_id` (FK), `severity` (`LOW`, `MODERATE`, `HIGH`, `CRITICAL`), `incident_type` (`RED_FLAG_ESCALATION`, `ADVERSE_EVENT`, `MEDICATION_ISSUE`, `SAFETY_CONCERN`), `description`, `reviewed_by_clinical_supervisor_id` (FK NULL), `resolution_notes`, `status` (`OPEN`, `UNDER_REVIEW`, `CLOSED`), `created_at` | `INDEX(status, severity)` |

### 3.8 Operations, Support, Notifications & Audit
| Table | Key Columns & Types | Constraints & Indexes |
|---|---|---|
| `notifications` | `id` (UUID PK), `user_id` (FK), `channel` (`IN_APP`, `EMAIL`, `SMS`, `PUSH`), `event_type`, `title`, `body_sanitized`, `action_url`, `delivery_status` (`QUEUED`, `SENT`, `FAILED`, `READ`), `read_at`, `created_at` | `INDEX(user_id, read_at, created_at DESC)` |
| `notification_preferences` | `user_id` (FK PK), `email_enabled`, `sms_enabled`, `push_enabled`, `marketing_enabled` (default false) | `PK(user_id)` |
| `reviews` | `id` (UUID PK), `booking_id` (FK UK), `patient_id` (FK), `professional_id` (FK), `rating` (SMALLINT 1..5), `comment`, `is_published` (BOOL), `created_at` | `UNIQUE(booking_id)`, `INDEX(professional_id, is_published)` |
| `support_tickets` | `id` (UUID PK), `ticket_number` (UK), `user_id` (FK), `booking_id` (FK NULL), `category`, `priority`, `subject`, `description`, `status` (`OPEN`, `IN_PROGRESS`, `RESOLVED`, `CLOSED`), `assigned_admin_id` (FK NULL), `created_at`, `updated_at` | `INDEX(status, priority)` |
| `audit_logs` | `id` (UUID PK), `actor_user_id` (FK NULL), `actor_role`, `action` (e.g., `CLINICAL_RECORD_VIEW`, `PAYMENT_REFUND_APPROVE`, `ROLE_GRANT`), `resource_type`, `resource_id`, `outcome` (`ALLOW`, `DENY`, `ERROR`), `reason`, `ip_address`, `user_agent`, `metadata` (JSONB - redacted of PHI secrets), `created_at` | `INDEX(actor_user_id, created_at DESC)`, `INDEX(resource_type, resource_id)`, `INDEX(action, created_at DESC)` |

---

## 4. Data Retention & Migration Policy
- All schema changes managed exclusively via `prisma migrate` (forward-only migrations in staging/production).
- **Clinical & Audit Retention:** Governed by Kenyan medical record retention statutes (minimum statutory adult retention and minor-until-majority-plus-statutory-period rules-final schedule to be confirmed with Kenyan legal counsel in Phase 10).
- **Synthetic Data Rule:** Development and test seeds (`prisma/seed.ts`) strictly generate clearly synthetic patient profiles (`@homecare.test`, synthetic Kenyan phone ranges) with zero real patient PII/PHI.
