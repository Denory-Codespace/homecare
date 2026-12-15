import { Body, Controller, Get, Injectable, Module, NotFoundException, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsArray, IsIn, IsOptional, IsString } from 'class-validator';
import { UserRole } from '@homecare/shared-types';
import { PrismaService } from '../../common/prisma/prisma.module';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/decorators';
import { AuditService } from '../../common/audit/audit.module';
import { NotificationsService } from '../notifications/notifications.module';

export class VerificationDecisionDto {
  @IsIn(['APPROVED', 'REJECTED', 'NEEDS_INFO'])
  decision!: 'APPROVED' | 'REJECTED' | 'NEEDS_INFO';

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  approvedServiceIds?: string[];
}

export class AssignBookingDto {
  @IsString()
  professionalId!: string;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async getAnalytics() {
    const [
      totalPatients,
      activeProviders,
      pendingVerifications,
      totalBookings,
      completedBookings,
      cancelledBookings,
      payments,
      commissions,
      openIncidents,
    ] = await Promise.all([
      this.prisma.patient.count({ where: { deletedAt: null } }),
      this.prisma.healthcareProfessional.count({ where: { verificationStatus: 'VERIFIED' } }),
      this.prisma.healthcareProfessional.count({
        where: { verificationStatus: { in: ['UNVERIFIED', 'PENDING_REVIEW', 'UNDER_CLINICAL_REVIEW'] } },
      }),
      this.prisma.booking.count(),
      this.prisma.booking.count({ where: { status: 'COMPLETED' } }),
      this.prisma.booking.count({ where: { status: 'CANCELLED' } }),
      this.prisma.payment.findMany({ select: { amountKes: true, status: true, isSimulated: true } }),
      this.prisma.commissionRecord.findMany({ select: { grossAmountKes: true, platformCommission: true, providerNetKes: true } }),
      this.prisma.clinicalIncident.count({ where: { status: 'OPEN' } }),
    ]);

    const settledPayments = payments.filter((p) => p.status === 'SUCCESSFUL');
    const totalRevenueKes = settledPayments.reduce((acc, p) => acc + p.amountKes, 0);
    const totalCommissionKes = commissions.reduce((acc, c) => acc + c.platformCommission, 0);

    return {
      totalPatients,
      activeProviders,
      pendingVerifications,
      totalBookings,
      completedBookings,
      cancelledBookings,
      totalRevenueKes,
      totalCommissionKes,
      openIncidents,
      paymentModeNotice: 'Prototype running in SIMULATED M-Pesa mode',
    };
  }

  async listPatientsNonClinical() {
    return this.prisma.patient.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        fullName: true,
        isDependant: true,
        relationshipToPrimary: true,
        createdAt: true,
        primaryAccountUser: { select: { email: true, phoneE164: true, status: true } },
        _count: { select: { bookings: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async listProviders() {
    return this.prisma.healthcareProfessional.findMany({
      include: {
        user: { select: { id: true, email: true, phoneE164: true, fullName: true, status: true } },
        qualifications: true,
        verifications: { orderBy: { decidedAt: 'desc' } },
        serviceEligibility: { include: { service: { select: { id: true, name: true } } } },
        serviceAreas: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async decideVerification(user: AuthUser, professionalId: string, dto: VerificationDecisionDto) {
    const prof = await this.prisma.healthcareProfessional.findUnique({ where: { id: professionalId } });
    if (!prof) throw new NotFoundException('Professional not found');

    const newStatus =
      dto.decision === 'APPROVED'
        ? 'VERIFIED'
        : dto.decision === 'REJECTED'
          ? 'REJECTED'
          : 'PENDING_REVIEW';

    await this.prisma.$transaction(async (tx) => {
      await tx.professionalVerification.create({
        data: {
          professionalId,
          stage: user.role === UserRole.CLINICAL_SUPERVISOR ? 'CLINICAL_CHECK' : 'OPS_CHECK',
          reviewerUserId: user.sub,
          decision: dto.decision,
          notes: dto.notes ?? '',
        },
      });

      await tx.healthcareProfessional.update({
        where: { id: professionalId },
        data: {
          verificationStatus: newStatus,
          isAcceptingBookings: dto.decision === 'APPROVED',
          verifiedAt: dto.decision === 'APPROVED' ? new Date() : null,
        },
      });

      if (dto.decision === 'APPROVED') {
        await tx.professionalQualification.updateMany({
          where: { professionalId },
          data: { status: 'APPROVED' },
        });
        if (dto.approvedServiceIds && dto.approvedServiceIds.length > 0) {
          for (const serviceId of dto.approvedServiceIds) {
            await tx.providerServiceEligibility.upsert({
              where: { professionalId_serviceId: { professionalId, serviceId } },
              update: {},
              create: { professionalId, serviceId, approvedById: user.sub },
            });
          }
        }
      }
    });

    await this.notifications.notifyUser({
      userId: prof.userId,
      eventType: 'PROVIDER_VERIFICATION_DECISION',
      title: `Credential Verification: ${newStatus}`,
      bodySanitized:
        dto.decision === 'APPROVED'
          ? 'Your HomeCare professional profile is now VERIFIED and active for home visits.'
          : `Verification status updated to ${newStatus}. ${dto.notes ?? ''}`,
      actionUrl: '/provider',
      simulateEmail: true,
    });

    await this.audit.log({
      actorUserId: user.sub,
      actorRole: user.role,
      action: 'PROVIDER_VERIFICATION_DECIDED',
      resourceType: 'HealthcareProfessional',
      resourceId: professionalId,
      metadata: { decision: dto.decision, newStatus },
    });

    return { professionalId, verificationStatus: newStatus };
  }

  async assignBooking(user: AuthUser, bookingId: string, dto: AssignBookingDto) {
    const booking = await this.prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) throw new NotFoundException('Booking not found');
    const prof = await this.prisma.healthcareProfessional.findUnique({ where: { id: dto.professionalId } });
    if (!prof || prof.verificationStatus !== 'VERIFIED') {
      throw new NotFoundException('Verified professional not found');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const b = await tx.booking.update({
        where: { id: bookingId },
        data: { professionalId: prof.id, status: 'ASSIGNED' },
      });
      await tx.bookingStatusHistory.create({
        data: {
          bookingId,
          fromStatus: booking.status,
          toStatus: 'ASSIGNED',
          changedByUserId: user.sub,
          reason: 'Assigned by Operations/Coordinator',
        },
      });
      await tx.assignment.create({
        data: {
          bookingId,
          professionalId: prof.id,
          assignmentMode: 'COORDINATOR_ASSIGNED',
          assignedById: user.sub,
          status: 'OFFERED',
        },
      });
      return b;
    });

    await this.notifications.notifyUser({
      userId: prof.userId,
      eventType: 'BOOKING_ASSIGNED',
      title: `Assigned Home Visit (${booking.bookingReference})`,
      bodySanitized: 'An operations coordinator assigned a home visit request to you.',
      actionUrl: '/provider/appointments',
    });

    return updated;
  }

  async getFinanceLedger() {
    const [payments, commissions, refunds] = await Promise.all([
      this.prisma.payment.findMany({
        include: { booking: { select: { bookingReference: true, status: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.commissionRecord.findMany({
        include: {
          professional: { include: { user: { select: { fullName: true } } } },
          booking: { select: { bookingReference: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.refund.findMany({ orderBy: { createdAt: 'desc' } }),
    ]);

    return { payments, commissions, refunds };
  }

  async getAuditLogs() {
    return this.prisma.auditLog.findMany({
      include: { actorUser: { select: { email: true, fullName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}

@ApiTags('Admin Operations & Finance')
@ApiBearerAuth()
@Controller('admin')
export class AdminController {
  constructor(private readonly service: AdminService) {}

  @Get('analytics')
  @Roles(UserRole.OPERATIONS_ADMIN, UserRole.FINANCE_ADMIN, UserRole.PROVIDER_COORDINATOR, UserRole.CLINICAL_SUPERVISOR, UserRole.SUPER_ADMIN)
  analytics() {
    return this.service.getAnalytics();
  }

  @Get('patients')
  @Roles(UserRole.OPERATIONS_ADMIN, UserRole.SUPER_ADMIN)
  patients() {
    return this.service.listPatientsNonClinical();
  }

  @Get('providers')
  @Roles(UserRole.OPERATIONS_ADMIN, UserRole.PROVIDER_COORDINATOR, UserRole.CLINICAL_SUPERVISOR, UserRole.SUPER_ADMIN)
  providers() {
    return this.service.listProviders();
  }

  @Post('verifications/:professionalId/decide')
  @Roles(UserRole.OPERATIONS_ADMIN, UserRole.CLINICAL_SUPERVISOR, UserRole.SUPER_ADMIN)
  decide(@CurrentUser() user: AuthUser, @Param('professionalId') id: string, @Body() dto: VerificationDecisionDto) {
    return this.service.decideVerification(user, id, dto);
  }

  @Post('bookings/:id/assign')
  @Roles(UserRole.OPERATIONS_ADMIN, UserRole.PROVIDER_COORDINATOR, UserRole.SUPER_ADMIN)
  assign(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: AssignBookingDto) {
    return this.service.assignBooking(user, id, dto);
  }

  @Get('finance/ledger')
  @Roles(UserRole.FINANCE_ADMIN, UserRole.SUPER_ADMIN)
  ledger() {
    return this.service.getFinanceLedger();
  }

  @Get('audit-logs')
  @Roles(UserRole.SUPER_ADMIN, UserRole.OPERATIONS_ADMIN, UserRole.FINANCE_ADMIN, UserRole.CLINICAL_SUPERVISOR)
  auditLogs() {
    return this.service.getAuditLogs();
  }
}

@Module({
  controllers: [AdminController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}
