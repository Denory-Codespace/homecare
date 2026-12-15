import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsDateString, IsInt, IsNumber, IsOptional, IsString } from 'class-validator';
import { ADMIN_NON_CLINICAL_ROLES, BookingStatus, UserRole } from '@homecare/shared-types';
import { PrismaService } from '../../common/prisma/prisma.module';
import { AuthUser, CurrentUser } from '../../common/auth/decorators';
import { AuditService } from '../../common/audit/audit.module';
import { NotificationsService } from '../notifications/notifications.module';
import { LocalStorageService } from '../../common/storage/storage.module';

export class RecordVitalDto {
  @IsOptional() @IsInt() systolicBp?: number;
  @IsOptional() @IsInt() diastolicBp?: number;
  @IsOptional() @IsInt() heartRateBpm?: number;
  @IsOptional() @IsNumber() temperatureC?: number;
  @IsOptional() @IsInt() respiratoryRate?: number;
  @IsOptional() @IsInt() spo2Pct?: number;
  @IsOptional() @IsNumber() weightKg?: number;
  @IsOptional() @IsNumber() bloodGlucoseMmol?: number;
  @IsOptional() @IsString() consultationId?: string;
}

export class AddAllergyDto {
  @IsString() allergen!: string;
  @IsString() reaction!: string;
  @IsString() severity!: string;
}

export class StartConsultationDto {
  @IsString() chiefComplaint!: string;
}

export class AddClinicalNoteDto {
  @IsString() noteType!: string;
  @IsString() subjective!: string;
  @IsString() objective!: string;
  @IsString() assessment!: string;
  @IsString() plan!: string;
  @IsOptional() @IsString() supersedesNoteId?: string;
  @IsOptional() @IsString() amendmentReason?: string;
}

export class AddDiagnosisDto {
  @IsOptional() @IsString() icd10Code?: string;
  @IsString() description!: string;
  @IsString() certainty!: string;
}

export class AddPrescriptionDto {
  @IsString() medicationSummary!: string;
  @IsString() instructions!: string;
}

export class AddCarePlanDto {
  @IsString() title!: string;
  @IsString() goals!: string;
  @IsString() interventions!: string;
}

export class AddFollowUpDto {
  @IsString() recommendedServiceId!: string;
  @IsDateString() recommendedDate!: string;
  @IsString() reason!: string;
}

export class UploadAttachmentMetaDto {
  @IsString() attachmentType!: string;
  @IsString() fileName!: string;
  @IsString() mimeType!: string;
  @IsString() syntheticContent!: string;
}

@Injectable()
export class ClinicalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly storage: LocalStorageService,
  ) {}

  private async assertClinicalReadAccess(user: AuthUser, patientId: string) {
    if ((ADMIN_NON_CLINICAL_ROLES as string[]).includes(user.role) || user.role === UserRole.SUPER_ADMIN) {
      await this.audit.log({
        actorUserId: user.sub,
        actorRole: user.role,
        action: 'CLINICAL_ACCESS_BLOCKED',
        resourceType: 'MedicalRecord',
        resourceId: patientId,
        outcome: 'DENY',
        reason: 'Non-clinical admin role cannot access patient medical records',
      });
      throw new ForbiddenException('Administrative roles do not have access to clinical medical records');
    }

    const patient = await this.prisma.patient.findUnique({ where: { id: patientId } });
    if (!patient) throw new NotFoundException('Patient not found');

    if (user.role === UserRole.CLINICAL_SUPERVISOR) {
      await this.audit.log({
        actorUserId: user.sub,
        actorRole: user.role,
        action: 'CLINICAL_SUPERVISOR_READ',
        resourceType: 'MedicalRecord',
        resourceId: patientId,
      });
      return patient;
    }

    if (user.role === UserRole.PATIENT || user.role === UserRole.CAREGIVER) {
      const isPrimary = patient.primaryAccountUserId === user.sub || patient.userId === user.sub;
      const caregiverConsent = await this.prisma.caregiverPatientLink.findFirst({
        where: {
          caregiverUserId: user.sub,
          patientId,
          status: 'ACTIVE',
          accessScope: { in: ['CLINICAL_READ', 'FULL_PROXY'] },
        },
      });
      if (!isPrimary && !caregiverConsent) {
        throw new ForbiddenException('No clinical read consent for this patient');
      }
      return patient;
    }

    const prof = await this.prisma.healthcareProfessional.findUnique({ where: { userId: user.sub } });
    if (!prof || prof.verificationStatus !== 'VERIFIED') {
      throw new ForbiddenException('Only verified assigned clinicians may access patient records');
    }

    const assignedBooking = await this.prisma.booking.findFirst({
      where: {
        patientId,
        professionalId: prof.id,
        status: { in: ['CONFIRMED', 'EN_ROUTE', 'ARRIVED', 'IN_PROGRESS', 'COMPLETED'] },
      },
    });
    if (!assignedBooking) {
      throw new ForbiddenException('No active or completed care assignment for this patient');
    }
    return patient;
  }

  private async assertAssignedClinician(user: AuthUser, patientId: string) {
    if (!['DOCTOR', 'NURSE', 'PHYSIOTHERAPIST', 'LAB_PARTNER'].includes(user.role)) {
      throw new ForbiddenException('Only licensed assigned clinicians can document clinical data');
    }
    await this.assertClinicalReadAccess(user, patientId);
    const prof = await this.prisma.healthcareProfessional.findUnique({ where: { userId: user.sub } });
    if (!prof) throw new ForbiddenException('Clinician profile required');
    return prof;
  }

  async getMedicalRecord(user: AuthUser, patientId: string) {
    await this.assertClinicalReadAccess(user, patientId);
    const record = await this.prisma.medicalRecord.findUnique({
      where: { patientId },
      include: {
        patient: { select: { id: true, fullName: true, bloodGroup: true, sex: true, emergencyContactName: true, emergencyContactPhone: true } },
        allergies: { orderBy: { recordedAt: 'desc' } },
        conditions: { orderBy: { createdAt: 'desc' } },
        medications: { orderBy: { createdAt: 'desc' } },
        vitalSigns: { orderBy: { recordedAt: 'desc' }, take: 20 },
        consultations: {
          orderBy: { startedAt: 'desc' },
          include: {
            professional: { include: { user: { select: { fullName: true } } } },
            notes: { orderBy: { versionNumber: 'asc' }, include: { authorUser: { select: { fullName: true, role: true } } } },
            diagnoses: true,
            prescriptions: true,
            carePlans: true,
            followUps: { include: { recommendedService: { select: { name: true } } } },
          },
        },
        attachments: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!record) throw new NotFoundException('Medical record not found');

    await this.audit.log({
      actorUserId: user.sub,
      actorRole: user.role,
      action: 'CLINICAL_RECORD_VIEW',
      resourceType: 'MedicalRecord',
      resourceId: record.id,
    });

    return record;
  }

  async recordVitals(user: AuthUser, patientId: string, dto: RecordVitalDto) {
    await this.assertAssignedClinician(user, patientId);
    const record = await this.prisma.medicalRecord.findUnique({ where: { patientId } });
    if (!record) throw new NotFoundException('Medical record not found');

    return this.prisma.vitalSign.create({
      data: {
        medicalRecordId: record.id,
        consultationId: dto.consultationId,
        recordedByUserId: user.sub,
        systolicBp: dto.systolicBp,
        diastolicBp: dto.diastolicBp,
        heartRateBpm: dto.heartRateBpm,
        temperatureC: dto.temperatureC,
        respiratoryRate: dto.respiratoryRate,
        spo2Pct: dto.spo2Pct,
        weightKg: dto.weightKg,
        bloodGlucoseMmol: dto.bloodGlucoseMmol,
      },
    });
  }

  async addAllergy(user: AuthUser, patientId: string, dto: AddAllergyDto) {
    await this.assertAssignedClinician(user, patientId);
    const record = await this.prisma.medicalRecord.findUnique({ where: { patientId } });
    if (!record) throw new NotFoundException('Medical record not found');
    return this.prisma.allergy.create({
      data: {
        medicalRecordId: record.id,
        allergen: dto.allergen,
        reaction: dto.reaction,
        severity: dto.severity,
        recordedById: user.sub,
      },
    });
  }

  async startConsultation(user: AuthUser, bookingId: string, dto: StartConsultationDto) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { patient: { include: { medicalRecord: true } } },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    const prof = await this.assertAssignedClinician(user, booking.patientId);
    if (booking.professionalId !== prof.id) {
      throw new ForbiddenException('Booking is not assigned to this clinician');
    }

    const existing = await this.prisma.consultation.findUnique({ where: { bookingId } });
    if (existing) return existing;

    const recordId = booking.patient.medicalRecord?.id;
    if (!recordId) throw new NotFoundException('Patient medical record missing');

    return this.prisma.$transaction(async (tx) => {
      const consultation = await tx.consultation.create({
        data: {
          bookingId,
          medicalRecordId: recordId,
          professionalId: prof.id,
          chiefComplaint: dto.chiefComplaint,
          status: 'IN_PROGRESS',
        },
      });
      if ([BookingStatus.CONFIRMED, BookingStatus.EN_ROUTE, BookingStatus.ARRIVED].includes(booking.status as BookingStatus)) {
        await tx.booking.update({ where: { id: bookingId }, data: { status: BookingStatus.IN_PROGRESS } });
        await tx.bookingStatusHistory.create({
          data: {
            bookingId,
            fromStatus: booking.status,
            toStatus: BookingStatus.IN_PROGRESS,
            changedByUserId: user.sub,
            reason: 'Consultation started',
          },
        });
      }
      return consultation;
    });
  }

  async addClinicalNote(user: AuthUser, consultationId: string, dto: AddClinicalNoteDto) {
    const consultation = await this.prisma.consultation.findUnique({
      where: { id: consultationId },
      include: { medicalRecord: true, notes: true },
    });
    if (!consultation) throw new NotFoundException('Consultation not found');
    await this.assertAssignedClinician(user, consultation.medicalRecord.patientId);

    if (consultation.status === 'FINALIZED' && !dto.amendmentReason) {
      throw new BadRequestException('Finalized consultations require an explicit addendum with amendmentReason');
    }

    const nextVersion = consultation.notes.length + 1;
    return this.prisma.clinicalNote.create({
      data: {
        consultationId,
        authorUserId: user.sub,
        noteType: consultation.status === 'FINALIZED' ? 'ADDENDUM' : dto.noteType,
        subjective: dto.subjective,
        objective: dto.objective,
        assessment: dto.assessment,
        plan: dto.plan,
        versionNumber: nextVersion,
        supersedesNoteId: dto.supersedesNoteId,
        amendmentReason: dto.amendmentReason,
        isLocked: consultation.status === 'FINALIZED',
      },
    });
  }

  async addDiagnosis(user: AuthUser, consultationId: string, dto: AddDiagnosisDto) {
    if (user.role !== UserRole.DOCTOR) {
      throw new ForbiddenException('Only licensed Doctors may record medical diagnoses');
    }
    const consultation = await this.prisma.consultation.findUnique({
      where: { id: consultationId },
      include: { medicalRecord: true },
    });
    if (!consultation) throw new NotFoundException('Consultation not found');
    await this.assertAssignedClinician(user, consultation.medicalRecord.patientId);

    return this.prisma.diagnosis.create({
      data: {
        consultationId,
        authorUserId: user.sub,
        icd10Code: dto.icd10Code,
        description: dto.description,
        certainty: dto.certainty,
      },
    });
  }

  async addPrescription(user: AuthUser, consultationId: string, dto: AddPrescriptionDto) {
    if (user.role !== UserRole.DOCTOR) {
      throw new ForbiddenException('Only licensed Doctors may issue prescriptions');
    }
    const consultation = await this.prisma.consultation.findUnique({
      where: { id: consultationId },
      include: { medicalRecord: true },
    });
    if (!consultation) throw new NotFoundException('Consultation not found');
    const prof = await this.assertAssignedClinician(user, consultation.medicalRecord.patientId);

    return this.prisma.prescription.create({
      data: {
        consultationId,
        medicalRecordId: consultation.medicalRecordId,
        prescriberId: prof.id,
        prescriptionNumber: `RX-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`,
        medicationSummary: dto.medicationSummary,
        instructions: dto.instructions,
      },
    });
  }

  async addCarePlan(user: AuthUser, consultationId: string, dto: AddCarePlanDto) {
    const consultation = await this.prisma.consultation.findUnique({
      where: { id: consultationId },
      include: { medicalRecord: true },
    });
    if (!consultation) throw new NotFoundException('Consultation not found');
    const prof = await this.assertAssignedClinician(user, consultation.medicalRecord.patientId);

    return this.prisma.carePlan.create({
      data: {
        medicalRecordId: consultation.medicalRecordId,
        consultationId,
        authorProfessionalId: prof.id,
        title: dto.title,
        goals: dto.goals,
        interventions: dto.interventions,
      },
    });
  }

  async addFollowUp(user: AuthUser, consultationId: string, dto: AddFollowUpDto) {
    const consultation = await this.prisma.consultation.findUnique({
      where: { id: consultationId },
      include: { medicalRecord: true },
    });
    if (!consultation) throw new NotFoundException('Consultation not found');
    await this.assertAssignedClinician(user, consultation.medicalRecord.patientId);

    return this.prisma.followUp.create({
      data: {
        consultationId,
        patientId: consultation.medicalRecord.patientId,
        recommendedServiceId: dto.recommendedServiceId,
        recommendedDate: new Date(dto.recommendedDate),
        reason: dto.reason,
      },
    });
  }

  async finalizeConsultation(user: AuthUser, consultationId: string) {
    const consultation = await this.prisma.consultation.findUnique({
      where: { id: consultationId },
      include: { medicalRecord: true, booking: true },
    });
    if (!consultation) throw new NotFoundException('Consultation not found');
    await this.assertAssignedClinician(user, consultation.medicalRecord.patientId);

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.clinicalNote.updateMany({
        where: { consultationId },
        data: { isLocked: true },
      });
      const c = await tx.consultation.update({
        where: { id: consultationId },
        data: { status: 'FINALIZED', finalizedAt: new Date() },
      });
      await tx.booking.update({
        where: { id: consultation.bookingId },
        data: { status: BookingStatus.COMPLETED },
      });
      await tx.bookingStatusHistory.create({
        data: {
          bookingId: consultation.bookingId,
          fromStatus: consultation.booking.status,
          toStatus: BookingStatus.COMPLETED,
          changedByUserId: user.sub,
          reason: 'Consultation finalized and clinical documentation locked',
        },
      });
      return c;
    });

    await this.notifications.notifyUser({
      userId: consultation.booking.bookedByUserId,
      eventType: 'CONSULTATION_SUMMARY_READY',
      title: 'Visit Summary Available',
      bodySanitized: `Your consultation summary for ${consultation.booking.bookingReference} is now available in your portal.`,
      actionUrl: '/patient/records',
    });

    await this.audit.log({
      actorUserId: user.sub,
      actorRole: user.role,
      action: 'CONSULTATION_FINALIZED',
      resourceType: 'Consultation',
      resourceId: consultationId,
    });

    return updated;
  }

  async uploadSyntheticAttachment(user: AuthUser, patientId: string, dto: UploadAttachmentMetaDto) {
    await this.assertClinicalReadAccess(user, patientId);
    const record = await this.prisma.medicalRecord.findUnique({ where: { patientId } });
    if (!record) throw new NotFoundException('Medical record not found');

    const saved = this.storage.saveTextOrBase64('clinical', dto.fileName, dto.syntheticContent);
    return this.prisma.clinicalAttachment.create({
      data: {
        medicalRecordId: record.id,
        uploadedById: user.sub,
        attachmentType: dto.attachmentType,
        fileName: dto.fileName,
        mimeType: dto.mimeType,
        sizeBytes: saved.sizeBytes,
        storagePath: saved.storagePath,
      },
    });
  }
}

@ApiTags('Clinical Workspace')
@ApiBearerAuth()
@Controller('clinical')
export class ClinicalController {
  constructor(private readonly service: ClinicalService) {}

  @Get('patients/:patientId/record')
  getRecord(@CurrentUser() user: AuthUser, @Param('patientId') patientId: string) {
    return this.service.getMedicalRecord(user, patientId);
  }

  @Post('patients/:patientId/vitals')
  recordVitals(@CurrentUser() user: AuthUser, @Param('patientId') patientId: string, @Body() dto: RecordVitalDto) {
    return this.service.recordVitals(user, patientId, dto);
  }

  @Post('patients/:patientId/allergies')
  addAllergy(@CurrentUser() user: AuthUser, @Param('patientId') patientId: string, @Body() dto: AddAllergyDto) {
    return this.service.addAllergy(user, patientId, dto);
  }

  @Post('patients/:patientId/attachments')
  uploadAttachment(@CurrentUser() user: AuthUser, @Param('patientId') patientId: string, @Body() dto: UploadAttachmentMetaDto) {
    return this.service.uploadSyntheticAttachment(user, patientId, dto);
  }

  @Post('bookings/:bookingId/consultation/start')
  startConsultation(@CurrentUser() user: AuthUser, @Param('bookingId') bookingId: string, @Body() dto: StartConsultationDto) {
    return this.service.startConsultation(user, bookingId, dto);
  }

  @Post('consultations/:id/notes')
  addNote(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: AddClinicalNoteDto) {
    return this.service.addClinicalNote(user, id, dto);
  }

  @Post('consultations/:id/diagnoses')
  addDiagnosis(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: AddDiagnosisDto) {
    return this.service.addDiagnosis(user, id, dto);
  }

  @Post('consultations/:id/prescriptions')
  addPrescription(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: AddPrescriptionDto) {
    return this.service.addPrescription(user, id, dto);
  }

  @Post('consultations/:id/care-plans')
  addCarePlan(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: AddCarePlanDto) {
    return this.service.addCarePlan(user, id, dto);
  }

  @Post('consultations/:id/follow-ups')
  addFollowUp(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: AddFollowUpDto) {
    return this.service.addFollowUp(user, id, dto);
  }

  @Post('consultations/:id/finalize')
  finalize(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.finalizeConsultation(user, id);
  }
}

@Module({
  controllers: [ClinicalController],
  providers: [ClinicalService],
  exports: [ClinicalService],
})
export class ClinicalModule {}
