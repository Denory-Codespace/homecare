import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/common/crypto.util';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding HomeCare synthetic Nairobi MVP dataset...');
  const demoPasswordHash = hashPassword('HomeCareDemo!2026');

  // 1. Service Categories
  const categories = [
    { slug: 'medical-consultations', name: 'Medical Consultations', description: 'In-home physician & specialist assessments', sortOrder: 1 },
    { slug: 'nursing-post-op', name: 'Nursing & Post-Op Care', description: 'Skilled home nursing, wound care & recovery', sortOrder: 2 },
    { slug: 'chronic-monitoring', name: 'Chronic & Vital Monitoring', description: 'Long-term disease, BP & glucose management', sortOrder: 3 },
    { slug: 'rehab-specialty', name: 'Rehabilitation & Specialty', description: 'Physiotherapy, maternal & palliative care', sortOrder: 4 },
    { slug: 'diagnostics-followup', name: 'Diagnostics & Follow-Up', description: 'Sample collection & hospital discharge follow-up', sortOrder: 5 },
  ];

  const catMap = new Map<string, string>();
  for (const c of categories) {
    const row = await prisma.serviceCategory.upsert({
      where: { slug: c.slug },
      update: c,
      create: c,
    });
    catMap.set(c.slug, row.id);
  }

  // 2. All 17 Initial Healthcare Services
  const servicesSeed = [
    { code: 'DOC_HOME_VISIT', cat: 'medical-consultations', name: 'Doctor Home Visit', description: 'Comprehensive medical evaluation at your home by a licensed physician.', eligibleCadres: 'DOCTOR', estimatedDurationMins: 45, basePriceKes: 4500 },
    { code: 'GEN_MED_CONSULT', cat: 'medical-consultations', name: 'General Medical Consultation', description: 'Routine non-emergency clinical consultation for acute or ongoing symptoms.', eligibleCadres: 'DOCTOR', estimatedDurationMins: 40, basePriceKes: 3800 },
    { code: 'SPECIALIST_CONSULT', cat: 'medical-consultations', name: 'Specialist Consultation', description: 'Targeted specialist medical review at home (internal medicine, geriatrics, pediatrics).', eligibleCadres: 'DOCTOR', estimatedDurationMins: 60, basePriceKes: 7000 },
    { code: 'NURSING_HOME_VISIT', cat: 'nursing-post-op', name: 'Nursing Home Visit', description: 'Skilled nursing care, injections, catheter care, and clinical monitoring.', eligibleCadres: 'NURSE', estimatedDurationMins: 45, basePriceKes: 2500 },
    { code: 'WOUND_DRESSING', cat: 'nursing-post-op', name: 'Wound Dressing & Wound Care', description: 'Sterile wound assessment, debridement support, and dressing changes.', eligibleCadres: 'NURSE,DOCTOR', estimatedDurationMins: 45, basePriceKes: 2800 },
    { code: 'POST_OP_CARE', cat: 'nursing-post-op', name: 'Post-Operative Home Care', description: 'Structured surgical recovery monitoring, drain/incision checks, and pain plan.', eligibleCadres: 'DOCTOR,NURSE,PHYSIOTHERAPIST', estimatedDurationMins: 60, basePriceKes: 4000 },
    { code: 'ELDERLY_CARE', cat: 'chronic-monitoring', name: 'Elderly Care', description: 'Clinical geriatric wellness check, mobility assessment, and caregiver coaching.', eligibleCadres: 'NURSE,PHYSIOTHERAPIST', estimatedDurationMins: 60, basePriceKes: 3200 },
    { code: 'CHRONIC_DISEASE_MON', cat: 'chronic-monitoring', name: 'Chronic Disease Monitoring', description: 'Structured follow-up for hypertension, diabetes, asthma, or cardiac conditions.', eligibleCadres: 'DOCTOR,NURSE', estimatedDurationMins: 45, basePriceKes: 3000 },
    { code: 'BP_MONITORING', cat: 'chronic-monitoring', name: 'Blood Pressure Monitoring', description: 'Standardized blood pressure check, trend logging, and clinician escalation review.', eligibleCadres: 'NURSE,DOCTOR', estimatedDurationMins: 30, basePriceKes: 1500 },
    { code: 'GLUCOSE_MONITORING', cat: 'chronic-monitoring', name: 'Blood Glucose Monitoring', description: 'Point-of-care blood glucose check, log review, and glycemic education.', eligibleCadres: 'NURSE,DOCTOR', estimatedDurationMins: 30, basePriceKes: 1500 },
    { code: 'MED_ADHERENCE', cat: 'chronic-monitoring', name: 'Medication Adherence Support', description: 'Medication reconciliation, pill-box planning, and adherence review.', eligibleCadres: 'NURSE,DOCTOR', estimatedDurationMins: 40, basePriceKes: 2200 },
    { code: 'PHYSIOTHERAPY', cat: 'rehab-specialty', name: 'Physiotherapy', description: 'Home musculoskeletal, orthopedic, or neurological physiotherapy session.', eligibleCadres: 'PHYSIOTHERAPIST', estimatedDurationMins: 60, basePriceKes: 4200 },
    { code: 'REHAB_SUPPORT', cat: 'rehab-specialty', name: 'Rehabilitation Support', description: 'Guided functional mobility recovery and home exercise progression.', eligibleCadres: 'PHYSIOTHERAPIST,NURSE', estimatedDurationMins: 60, basePriceKes: 3800 },
    { code: 'MATERNAL_CHILD', cat: 'rehab-specialty', name: 'Maternal & Child Healthcare', description: 'Postnatal maternal wellness, newborn checks, and lactation guidance.', eligibleCadres: 'DOCTOR,NURSE', estimatedDurationMins: 60, basePriceKes: 3600 },
    { code: 'PALLIATIVE_CARE', cat: 'rehab-specialty', name: 'Palliative Care', description: 'Compassionate home symptom relief and family comfort support.', eligibleCadres: 'DOCTOR,NURSE', estimatedDurationMins: 60, basePriceKes: 4800 },
    { code: 'LAB_SAMPLE_COLLECTION', cat: 'diagnostics-followup', name: 'Laboratory Sample Collection', description: 'Home phlebotomy and specimen collection routed to accredited partner labs.', eligibleCadres: 'NURSE,LAB_PARTNER', estimatedDurationMins: 30, basePriceKes: 1800 },
    { code: 'POST_DISCHARGE_FOLLOWUP', cat: 'diagnostics-followup', name: 'Post-Hospital Discharge Follow-Up', description: 'Coordinated home transition review following inpatient discharge.', eligibleCadres: 'DOCTOR,NURSE,PHYSIOTHERAPIST', estimatedDurationMins: 60, basePriceKes: 4000 },
  ];

  const serviceMap = new Map<string, string>();
  for (const s of servicesSeed) {
    const row = await prisma.healthcareService.upsert({
      where: { code: s.code },
      update: {
        categoryId: catMap.get(s.cat)!,
        name: s.name,
        description: s.description,
        eligibleCadres: s.eligibleCadres,
        estimatedDurationMins: s.estimatedDurationMins,
        basePriceKes: s.basePriceKes,
        clinicalProtocolRef: `PROTO-${s.code}-V1`,
      },
      create: {
        categoryId: catMap.get(s.cat)!,
        code: s.code,
        name: s.name,
        description: s.description,
        eligibleCadres: s.eligibleCadres,
        estimatedDurationMins: s.estimatedDurationMins,
        basePriceKes: s.basePriceKes,
        clinicalProtocolRef: `PROTO-${s.code}-V1`,
      },
    });
    serviceMap.set(s.code, row.id);
  }

  // 3. Admin & Governance Users
  const upsertUser = async (data: { email: string; phoneE164: string; fullName: string; role: string }) => {
    return prisma.user.upsert({
      where: { email: data.email },
      update: { fullName: data.fullName, role: data.role },
      create: { ...data, passwordHash: demoPasswordHash, status: 'ACTIVE' },
    });
  };

  const opsAdmin = await upsertUser({ email: 'ops.admin@homecare.test', phoneE164: '+254700000101', fullName: 'Wambui Operations', role: 'OPERATIONS_ADMIN' });
  const financeAdmin = await upsertUser({ email: 'finance.admin@homecare.test', phoneE164: '+254700000102', fullName: 'Kamau Finance', role: 'FINANCE_ADMIN' });
  const clinicalSup = await upsertUser({ email: 'clinical.supervisor@homecare.test', phoneE164: '+254700000103', fullName: 'Dr. Achieng Supervisor', role: 'CLINICAL_SUPERVISOR' });
  await upsertUser({ email: 'super.admin@homecare.test', phoneE164: '+254700000104', fullName: 'System Governance Admin', role: 'SUPER_ADMIN' });

  // 4. Synthetic Patient + Dependant + Caregiver
  const patientUser = await upsertUser({ email: 'amara.patient@homecare.test', phoneE164: '+254711000201', fullName: 'Amara Njoroge (Demo)', role: 'PATIENT' });
  let primaryPatient = await prisma.patient.findUnique({ where: { userId: patientUser.id } });
  if (!primaryPatient) {
    primaryPatient = await prisma.patient.create({
      data: {
        userId: patientUser.id,
        primaryAccountUserId: patientUser.id,
        fullName: patientUser.fullName,
        sex: 'FEMALE',
        bloodGroup: 'O+',
        emergencyContactName: 'David Njoroge',
        emergencyContactPhone: '+254711000202',
        emergencyContactRel: 'Son',
      },
    });
    const mr = await prisma.medicalRecord.create({
      data: { patientId: primaryPatient.id, summaryNotes: 'Synthetic longitudinal patient chart for prototype demonstration.' },
    });
    await prisma.allergy.create({
      data: { medicalRecordId: mr.id, allergen: 'Penicillin (Synthetic)', reaction: 'Mild skin rash', severity: 'MODERATE', recordedById: clinicalSup.id },
    });
    await prisma.medicalCondition.create({
      data: { medicalRecordId: mr.id, conditionName: 'Essential Hypertension (Synthetic Demo)', icd10Code: 'I10', status: 'CHRONIC', recordedById: clinicalSup.id },
    });
    await prisma.vitalSign.create({
      data: { medicalRecordId: mr.id, recordedByUserId: clinicalSup.id, systolicBp: 132, diastolicBp: 84, heartRateBpm: 76, temperatureC: 36.7, spo2Pct: 98, bloodGlucoseMmol: 5.6 },
    });
  }

  const existingAddr = await prisma.address.findFirst({ where: { userId: patientUser.id } });
  if (!existingAddr) {
    await prisma.address.createMany({
      data: [
        { userId: patientUser.id, label: 'Home - Westlands', subCounty: 'Westlands', estateArea: 'General Mathenge', streetAddress: 'Plot 14, Mathenge Lane', landmark: 'Near Westgate', latitude: -1.2582, longitude: 36.8033, isDefault: true },
        { userId: patientUser.id, label: 'Family Home - Kilimani', subCounty: 'Dagoretti North', estateArea: 'Kilimani', streetAddress: 'Argwings Kodhek Rd, Apt 4B', landmark: 'Near Yaya Centre', latitude: -1.2925, longitude: 36.7892, isDefault: false },
      ],
    });
  }

  // 5. Verified & Pending Healthcare Professionals
  const providersSeed = [
    {
      email: 'dr.wanjiku@homecare.test',
      phoneE164: '+254722000301',
      fullName: 'Dr. Wanjiku Mwangi (Demo)',
      role: 'DOCTOR',
      cadre: 'DOCTOR',
      bio: 'General & Chronic Care Physician with 9 years experience in home-based family medicine across Nairobi.',
      yearsExperience: 9,
      status: 'VERIFIED',
      lat: -1.2647,
      lng: 36.8019,
      subCounty: 'Westlands',
      regBody: 'KMPDC',
      regNo: 'A-DEMO-10492',
      spec: 'Family & Internal Medicine',
      services: ['DOC_HOME_VISIT', 'GEN_MED_CONSULT', 'SPECIALIST_CONSULT', 'CHRONIC_DISEASE_MON', 'POST_OP_CARE', 'PALLIATIVE_CARE', 'POST_DISCHARGE_FOLLOWUP'],
    },
    {
      email: 'nurse.omondi@homecare.test',
      phoneE164: '+254722000302',
      fullName: 'Grace Omondi, RN (Demo)',
      role: 'NURSE',
      cadre: 'NURSE',
      bio: 'Registered Kenya Community Health & Wound Care Nurse serving Kilimani, Karen, and Langata.',
      yearsExperience: 7,
      status: 'VERIFIED',
      lat: -1.2912,
      lng: 36.7865,
      subCounty: 'Kilimani / Dagoretti North',
      regBody: 'NCK',
      regNo: 'NCK-DEMO-55210',
      spec: 'Home Nursing & Wound Care',
      services: ['NURSING_HOME_VISIT', 'WOUND_DRESSING', 'POST_OP_CARE', 'ELDERLY_CARE', 'BP_MONITORING', 'GLUCOSE_MONITORING', 'MED_ADHERENCE', 'MATERNAL_CHILD', 'LAB_SAMPLE_COLLECTION'],
    },
    {
      email: 'physio.kemunto@homecare.test',
      phoneE164: '+254722000303',
      fullName: 'Brian Kemunto, PT (Demo)',
      role: 'PHYSIOTHERAPIST',
      cadre: 'PHYSIOTHERAPIST',
      bio: 'Licensed Orthopedic & Neurological Physiotherapist offering structured home rehabilitation in Nairobi.',
      yearsExperience: 6,
      status: 'VERIFIED',
      lat: -1.3185,
      lng: 36.7124,
      subCounty: 'Karen / Langata',
      regBody: 'PCK',
      regNo: 'PCK-DEMO-3318',
      spec: 'Orthopedic & Post-Op Rehabilitation',
      services: ['PHYSIOTHERAPY', 'REHAB_SUPPORT', 'POST_OP_CARE', 'ELDERLY_CARE', 'POST_DISCHARGE_FOLLOWUP'],
    },
    {
      email: 'pending.nurse@homecare.test',
      phoneE164: '+254722000304',
      fullName: 'Faith Mutua, RN (Pending Verification)',
      role: 'NURSE',
      cadre: 'NURSE',
      bio: 'Newly registered nursing professional awaiting admin & clinical supervisor verification.',
      yearsExperience: 4,
      status: 'PENDING_REVIEW',
      lat: -1.275,
      lng: 36.84,
      subCounty: 'South B / Starehe',
      regBody: 'NCK',
      regNo: 'NCK-DEMO-99812',
      spec: 'General Nursing',
      services: [],
    },
  ];

  for (const p of providersSeed) {
    const u = await upsertUser({ email: p.email, phoneE164: p.phoneE164, fullName: p.fullName, role: p.role });
    let prof = await prisma.healthcareProfessional.findUnique({ where: { userId: u.id } });
    if (!prof) {
      prof = await prisma.healthcareProfessional.create({
        data: {
          userId: u.id,
          cadre: p.cadre,
          bio: p.bio,
          yearsExperience: p.yearsExperience,
          verificationStatus: p.status,
          isAcceptingBookings: p.status === 'VERIFIED',
          baseLatitude: p.lat,
          baseLongitude: p.lng,
          ratingAvg: p.status === 'VERIFIED' ? 4.9 : 0,
          ratingCount: p.status === 'VERIFIED' ? 12 : 0,
          verifiedAt: p.status === 'VERIFIED' ? new Date() : null,
        },
      });
      await prisma.professionalQualification.create({
        data: {
          professionalId: prof.id,
          regulatoryBody: p.regBody,
          registrationNumber: p.regNo,
          licenseNumber: `LIC-${p.regNo}`,
          specialization: p.spec,
          institution: 'Kenya Medical Training / University (Demo)',
          expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
          status: p.status === 'VERIFIED' ? 'APPROVED' : 'PENDING',
        },
      });
      await prisma.serviceArea.create({
        data: { professionalId: prof.id, county: 'Nairobi', subCounty: p.subCounty, centerLat: p.lat, centerLng: p.lng, radiusKm: 18 },
      });
      for (const day of [1, 2, 3, 4, 5, 6]) {
        await prisma.providerAvailability.create({
          data: { professionalId: prof.id, dayOfWeek: day, startTime: '08:00', endTime: '18:00' },
        });
      }
      for (const code of p.services) {
        const sId = serviceMap.get(code);
        if (sId) {
          await prisma.providerServiceEligibility.create({
            data: { professionalId: prof.id, serviceId: sId, approvedById: clinicalSup.id },
          });
        }
      }
    }
  }

  console.log('Seed complete! Demo password for all accounts: HomeCareDemo!2026');
  console.log('Patient:', patientUser.email, '| Ops Admin:', opsAdmin.email, '| Finance:', financeAdmin.email, '| Clinical Sup:', clinicalSup.email);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
