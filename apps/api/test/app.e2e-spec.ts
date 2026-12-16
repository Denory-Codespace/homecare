import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('HomeCare End-to-End API Workflow & Security Tests', () => {
  let app: INestApplication;
  let patientToken: string;
  let doctorToken: string;
  let opsAdminToken: string;
  let patientId: string;
  let addressId: string;
  let serviceId: string;
  let doctorProfId: string;
  let bookingId: string;
  let paymentId: string;
  let consultationId: string;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  }, 30000);

  afterAll(async () => {
    await app.close();
  });

  it('logs in synthetic patient, doctor, and ops admin', async () => {
    const pLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'amara.patient@homecare.test', password: 'HomeCareDemo!2026' })
      .expect(201);
    patientToken = pLogin.body.accessToken;

    const dLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'dr.wanjiku@homecare.test', password: 'HomeCareDemo!2026' })
      .expect(201);
    doctorToken = dLogin.body.accessToken;

    const aLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'ops.admin@homecare.test', password: 'HomeCareDemo!2026' })
      .expect(201);
    opsAdminToken = aLogin.body.accessToken;
  });

  it('blocks emergency red-flag symptoms from booking', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/emergency/screen')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ selectedFlags: ['CHEST_PAIN'], acknowledgedNonEmergencyDisclaimer: true })
      .expect(201);
    expect(res.body.blocked).toBe(true);
  });

  it('completes full booking -> accept -> simulated M-Pesa -> consultation -> clinical privacy check', async () => {
    const profileRes = await request(app.getHttpServer())
      .get('/api/v1/patients/profile')
      .set('Authorization', `Bearer ${patientToken}`)
      .expect(200);
    patientId = profileRes.body.owned[0].id;

    const addrRes = await request(app.getHttpServer())
      .get('/api/v1/patients/addresses/list')
      .set('Authorization', `Bearer ${patientToken}`)
      .expect(200);
    addressId = addrRes.body[0].id;

    const svcRes = await request(app.getHttpServer()).get('/api/v1/services').expect(200);
    const docVisit = svcRes.body.find((s: { code: string }) => s.code === 'DOC_HOME_VISIT');
    serviceId = docVisit.id;

    const discRes = await request(app.getHttpServer())
      .get(`/api/v1/providers/discover?serviceId=${serviceId}`)
      .expect(200);
    doctorProfId = discRes.body[0].id;

    // Create booking
    const slotStart = new Date(Date.now() + 48 * 3600_000).toISOString();
    const bookRes = await request(app.getHttpServer())
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        patientId,
        serviceId,
        addressId,
        professionalId: doctorProfId,
        scheduledStartAt: slotStart,
        reasonForVisit: 'Routine hypertension checkup',
        redFlagScreeningPassed: true,
      })
      .expect(201);
    bookingId = bookRes.body.id;
    expect(bookRes.body.status).toBe('PENDING_ACCEPTANCE');

    // Doctor accepts
    const acceptRes = await request(app.getHttpServer())
      .post(`/api/v1/bookings/${bookingId}/respond`)
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ decision: 'ACCEPT' })
      .expect(201);
    expect(acceptRes.body.status).toBe('PAYMENT_PENDING');

    // Simulated M-Pesa STK Push + Confirm
    const stkRes = await request(app.getHttpServer())
      .post('/api/v1/payments/mpesa/stk-push')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ bookingId, phoneE164: '+254711000201', idempotencyKey: `idem-${bookingId}` })
      .expect(201);
    paymentId = stkRes.body.id;
    expect(stkRes.body.isSimulated).toBe(true);

    const confirmRes = await request(app.getHttpServer())
      .post(`/api/v1/payments/${paymentId}/simulate-confirm`)
      .set('Authorization', `Bearer ${patientToken}`)
      .expect(201);
    expect(confirmRes.body.status).toBe('SUCCESSFUL');

    // Doctor starts consultation, records vitals & note, finalizes
    const startConsult = await request(app.getHttpServer())
      .post(`/api/v1/clinical/bookings/${bookingId}/consultation/start`)
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ chiefComplaint: 'Blood pressure follow-up' })
      .expect(201);
    consultationId = startConsult.body.id;

    await request(app.getHttpServer())
      .post(`/api/v1/clinical/patients/${patientId}/vitals`)
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ systolicBp: 128, diastolicBp: 82, heartRateBpm: 72, consultationId })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/clinical/consultations/${consultationId}/notes`)
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({
        noteType: 'SOAP',
        subjective: 'Patient feeling well on current medication',
        objective: 'BP 128/82, HR 72',
        assessment: 'Well-controlled hypertension',
        plan: 'Continue lifestyle & follow up in 30 days',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/clinical/consultations/${consultationId}/finalize`)
      .set('Authorization', `Bearer ${doctorToken}`)
      .expect(201);

    // Patient reads own record
    const recordRes = await request(app.getHttpServer())
      .get(`/api/v1/clinical/patients/${patientId}/record`)
      .set('Authorization', `Bearer ${patientToken}`)
      .expect(200);
    expect(recordRes.body.consultations.length).toBeGreaterThanOrEqual(1);

    // SECURITY: Ops Admin MUST be blocked from clinical medical records
    await request(app.getHttpServer())
      .get(`/api/v1/clinical/patients/${patientId}/record`)
      .set('Authorization', `Bearer ${opsAdminToken}`)
      .expect(403);
  });
});
