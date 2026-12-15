export enum UserRole {
  PATIENT = 'PATIENT',
  CAREGIVER = 'CAREGIVER',
  DOCTOR = 'DOCTOR',
  NURSE = 'NURSE',
  PHYSIOTHERAPIST = 'PHYSIOTHERAPIST',
  LAB_PARTNER = 'LAB_PARTNER',
  PROVIDER_COORDINATOR = 'PROVIDER_COORDINATOR',
  CLINICAL_SUPERVISOR = 'CLINICAL_SUPERVISOR',
  OPERATIONS_ADMIN = 'OPERATIONS_ADMIN',
  FINANCE_ADMIN = 'FINANCE_ADMIN',
  SUPER_ADMIN = 'SUPER_ADMIN',
}

export enum VerificationStatus {
  UNVERIFIED = 'UNVERIFIED',
  PENDING_REVIEW = 'PENDING_REVIEW',
  UNDER_CLINICAL_REVIEW = 'UNDER_CLINICAL_REVIEW',
  VERIFIED = 'VERIFIED',
  SUSPENDED = 'SUSPENDED',
  REJECTED = 'REJECTED',
}

export enum BookingStatus {
  DRAFT = 'DRAFT',
  REQUESTED = 'REQUESTED',
  PENDING_ACCEPTANCE = 'PENDING_ACCEPTANCE',
  ACCEPTED = 'ACCEPTED',
  ASSIGNED = 'ASSIGNED',
  CONFIRMED = 'CONFIRMED',
  EN_ROUTE = 'EN_ROUTE',
  ARRIVED = 'ARRIVED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  REJECTED = 'REJECTED',
  RESCHEDULED = 'RESCHEDULED',
  PAYMENT_PENDING = 'PAYMENT_PENDING',
  REFUNDED = 'REFUNDED',
}

export enum PaymentStatus {
  INITIATED = 'INITIATED',
  PENDING = 'PENDING',
  SUCCESSFUL = 'SUCCESSFUL',
  FAILED = 'FAILED',
  EXPIRED = 'EXPIRED',
  REFUNDED = 'REFUNDED',
  REVERSED = 'REVERSED',
}

export const CLINICAL_ROLES: UserRole[] = [
  UserRole.DOCTOR,
  UserRole.NURSE,
  UserRole.PHYSIOTHERAPIST,
  UserRole.LAB_PARTNER,
  UserRole.CLINICAL_SUPERVISOR,
];

export const ADMIN_NON_CLINICAL_ROLES: UserRole[] = [
  UserRole.OPERATIONS_ADMIN,
  UserRole.FINANCE_ADMIN,
  UserRole.PROVIDER_COORDINATOR,
];

export const PROVIDER_ROLES: UserRole[] = [
  UserRole.DOCTOR,
  UserRole.NURSE,
  UserRole.PHYSIOTHERAPIST,
  UserRole.LAB_PARTNER,
];

export const ALLOWED_BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  [BookingStatus.DRAFT]: [BookingStatus.REQUESTED, BookingStatus.CANCELLED],
  [BookingStatus.REQUESTED]: [
    BookingStatus.PENDING_ACCEPTANCE,
    BookingStatus.ASSIGNED,
    BookingStatus.CANCELLED,
  ],
  [BookingStatus.PENDING_ACCEPTANCE]: [
    BookingStatus.ACCEPTED,
    BookingStatus.REJECTED,
    BookingStatus.REQUESTED,
    BookingStatus.CANCELLED,
  ],
  [BookingStatus.ACCEPTED]: [
    BookingStatus.PAYMENT_PENDING,
    BookingStatus.CONFIRMED,
    BookingStatus.CANCELLED,
  ],
  [BookingStatus.ASSIGNED]: [
    BookingStatus.PAYMENT_PENDING,
    BookingStatus.CONFIRMED,
    BookingStatus.CANCELLED,
  ],
  [BookingStatus.PAYMENT_PENDING]: [
    BookingStatus.CONFIRMED,
    BookingStatus.CANCELLED,
  ],
  [BookingStatus.CONFIRMED]: [
    BookingStatus.EN_ROUTE,
    BookingStatus.RESCHEDULED,
    BookingStatus.CANCELLED,
  ],
  [BookingStatus.EN_ROUTE]: [BookingStatus.ARRIVED, BookingStatus.CANCELLED],
  [BookingStatus.ARRIVED]: [BookingStatus.IN_PROGRESS, BookingStatus.CANCELLED],
  [BookingStatus.IN_PROGRESS]: [BookingStatus.COMPLETED],
  [BookingStatus.RESCHEDULED]: [BookingStatus.PENDING_ACCEPTANCE, BookingStatus.ASSIGNED, BookingStatus.CANCELLED],
  [BookingStatus.REJECTED]: [BookingStatus.REQUESTED, BookingStatus.CANCELLED],
  [BookingStatus.CANCELLED]: [BookingStatus.REFUNDED],
  [BookingStatus.COMPLETED]: [],
  [BookingStatus.REFUNDED]: [],
};

export function canTransitionBooking(from: BookingStatus, to: BookingStatus): boolean {
  return ALLOWED_BOOKING_TRANSITIONS[from]?.includes(to) ?? false;
}

export const RED_FLAG_SYMPTOMS = [
  { code: 'CHEST_PAIN', label: 'Severe chest pain, pressure, or pain radiating to arm/jaw' },
  { code: 'BREATHING_DIFFICULTY', label: 'Severe shortness of breath or inability to speak full sentences' },
  { code: 'UNCONTROLLED_BLEEDING', label: 'Heavy, uncontrolled bleeding' },
  { code: 'LOSS_OF_CONSCIOUSNESS', label: 'Fainting, unresponsiveness, or active seizures' },
  { code: 'STROKE_SIGNS', label: 'Sudden facial droop, arm weakness, or slurred speech' },
  { code: 'OBSTETRIC_EMERGENCY', label: 'Severe pregnancy bleeding, eclampsia, or imminent delivery complications' },
] as const;

export const KENYA_EMERGENCY_GUIDANCE = {
  disclaimer:
    'HomeCare is NOT an emergency ambulance or emergency response service. If you or the patient is experiencing a life-threatening emergency, call emergency services or go to the nearest hospital Emergency Department immediately.',
  contacts: [
    { name: 'National Emergency Hotline (Kenya)', number: '999 / 112 / 911' },
    { name: 'Kenya Red Cross Emergency (E-Plus)', number: '1199 / 0700 395 395' },
    { name: 'St John Ambulance Kenya', number: '0721 225 285' },
  ],
} as const;
