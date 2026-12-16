import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsDateString, IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { BookingStatus, canTransitionBooking, UserRole } from '@homecare/shared-types';
import { PrismaService } from '../../common/prisma/prisma.module';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/decorators';
import { NotificationsService } from '../notifications/notifications.module';
import { AuditService } from '../../common/audit/audit.module';

export class CreateBookingDto {
  @IsString()
  patientId!: string;

  @IsString()
  serviceId!: string;

  @IsString()
  addressId!: string;

  @IsOptional()
  @IsString()
  professionalId?: string;

  @IsDateString()
  scheduledStartAt!: string;

  @IsString()
  reasonForVisit!: string;

  @IsOptional()
  @IsString()
  patientNotes?: string;

  @IsBoolean()
  redFlagScreeningPassed!: boolean;
}

export class ProviderRespondDto {
  @IsIn(['ACCEPT', 'REJECT'])
  decision!: 'ACCEPT' | 'REJECT';

  @IsOptional()
  @IsString()
  reason?: string;
}

export class TransitionStatusDto {
  @IsString()
  toStatus!: BookingStatus;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class CreateReviewDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsOptional()
  @IsString()
  comment?: string;
}

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) { }

  async createBooking(user: AuthUser, dto: CreateBookingDto) {
    if (!dto.redFlagScreeningPassed) {
      throw new BadRequestException('Emergency red-flag screening must be passed before booking');
    }

    const patient = await this.prisma.patient.findUnique({ where: { id: dto.patientId } });
    if (!patient) throw new NotFoundException('Patient not found');
    const isOwner = patient.primaryAccountUserId === user.sub || patient.userId === user.sub;
    const caregiverLink = await this.prisma.caregiverPatientLink.findFirst({
      where: { caregiverUserId: user.sub, patientId: patient.id, status: 'ACTIVE' },
    });
    if (!isOwner && !caregiverLink) {
      throw new ForbiddenException('Not authorized to book care for this patient');
    }

    const address = await this.prisma.address.findUnique({ where: { id: dto.addressId } });
    if (!address || address.userId !== user.sub || address.deletedAt) {
      throw new NotFoundException('Valid saved address not found');
    }

    const service = await this.prisma.healthcareService.findUnique({ where: { id: dto.serviceId } });
    if (!service || !service.isActive) {
      throw new NotFoundException('Healthcare service not available');
    }

    const startAt = new Date(dto.scheduledStartAt);
    if (Number.isNaN(startAt.getTime())) {
      throw new BadRequestException('Invalid scheduled start time');
    }
    const endAt = new Date(startAt.getTime() + service.estimatedDurationMins * 60_000);

    if (dto.professionalId) {
      const prof = await this.prisma.healthcareProfessional.findUnique({
        where: { id: dto.professionalId },
        include: { serviceEligibility: true },
      });
      if (!prof || prof.verificationStatus !== 'VERIFIED' || !prof.isAcceptingBookings) {
        throw new BadRequestException('Selected professional is not verified or unavailable');
      }
      const isEligible = prof.serviceEligibility.some((e) => e.serviceId === service.id);
      if (!isEligible) {
        throw new BadRequestException('Selected professional is not credentialed for this service');
      }

      const conflict = await this.prisma.booking.findFirst({
        where: {
          professionalId: prof.id,
          status: { in: ['PENDING_ACCEPTANCE', 'ACCEPTED', 'ASSIGNED', 'CONFIRMED', 'EN_ROUTE', 'ARRIVED', 'IN_PROGRESS', 'PAYMENT_PENDING'] },
          scheduledStartAt: { lt: endAt },
          scheduledEndAt: { gt: startAt },
        },
      });
      if (conflict) {
        throw new ConflictException('Provider already has an overlapping booking in this time window');
      }
    }

    const initialStatus = dto.professionalId ? BookingStatus.PENDING_ACCEPTANCE : BookingStatus.REQUESTED;
    const ref = `HC-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

    const booking = await this.prisma.$transaction(async (tx) => {
      const created = await tx.booking.create({
        data: {
          bookingReference: ref,
          patientId: patient.id,
          bookedByUserId: user.sub,
          serviceId: service.id,
          professionalId: dto.professionalId ?? null,
          addressId: address.id,
          status: initialStatus,
          scheduledStartAt: startAt,
          scheduledEndAt: endAt,
          reasonForVisit: dto.reasonForVisit,
          patientNotes: dto.patientNotes ?? '',
          redFlagScreeningPassed: true,
          quotedPriceKes: service.basePriceKes,
        },
        include: { service: true, patient: true, address: true },
      });

      await tx.bookingStatusHistory.create({
        data: {
          bookingId: created.id,
          fromStatus: null,
          toStatus: initialStatus,
          changedByUserId: user.sub,
          reason: 'Booking submitted',
        },
      });

      if (dto.professionalId) {
        await tx.assignment.create({
          data: {
            bookingId: created.id,
            professionalId: dto.professionalId,
            assignmentMode: 'PATIENT_SELECTED',
            assignedById: user.sub,
            status: 'OFFERED',
          },
        });
      }

      return created;
    });

    await this.notifications.notifyUser({
      userId: user.sub,
      eventType: 'BOOKING_CREATED',
      title: `Booking ${booking.bookingReference} submitted`,
      bodySanitized: `Your request for ${service.name} has been received.`,
      actionUrl: `/patient/appointments`,
      simulateSms: true,
    });

    if (dto.professionalId) {
      const prof = await this.prisma.healthcareProfessional.findUnique({ where: { id: dto.professionalId } });
      if (prof) {
        await this.notifications.notifyUser({
          userId: prof.userId,
          eventType: 'BOOKING_OFFER',
          title: `New Home Visit Request (${booking.bookingReference})`,
          bodySanitized: `A new ${service.name} request is awaiting your response.`,
          actionUrl: `/provider/appointments`,
          simulateSms: true,
        });
      }
    }

    await this.audit.log({
      actorUserId: user.sub,
      actorRole: user.role,
      action: 'BOOKING_CREATED',
      resourceType: 'Booking',
      resourceId: booking.id,
    });

    return booking;
  }

  async listBookings(user: AuthUser) {
    if (['OPERATIONS_ADMIN', 'PROVIDER_COORDINATOR', 'SUPER_ADMIN', 'CLINICAL_SUPERVISOR'].includes(user.role)) {
      return this.prisma.booking.findMany({
        include: {
          service: true,
          patient: { select: { id: true, fullName: true } },
          professional: { include: { user: { select: { fullName: true } } } },
          address: { select: { county: true, subCounty: true, estateArea: true } },
          payments: { orderBy: { createdAt: 'desc' }, take: 1 },
          consultation: { select: { id: true, status: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    if (['DOCTOR', 'NURSE', 'PHYSIOTHERAPIST', 'LAB_PARTNER'].includes(user.role)) {
      const prof = await this.prisma.healthcareProfessional.findUnique({ where: { userId: user.sub } });
      if (!prof) return [];
      return this.prisma.booking.findMany({
        where: { professionalId: prof.id },
        include: {
          service: true,
          patient: { select: { id: true, fullName: true, emergencyContactName: true, emergencyContactPhone: true } },
          address: true,
          payments: { orderBy: { createdAt: 'desc' }, take: 1 },
          consultation: { select: { id: true, status: true } },
        },
        orderBy: { scheduledStartAt: 'desc' },
      });
    }

    return this.prisma.booking.findMany({
      where: {
        OR: [
          { bookedByUserId: user.sub },
          { patient: { primaryAccountUserId: user.sub } },
        ],
      },
      include: {
        service: true,
        patient: { select: { id: true, fullName: true, isDependant: true } },
        professional: {
          select: {
            id: true,
            cadre: true,
            baseLatitude: true,
            baseLongitude: true,
            currentLat: true,
            currentLng: true,
            locationUpdatedAt: true,
            user: { select: { fullName: true } },
          },
        },
        address: true,
        payments: { orderBy: { createdAt: 'desc' }, take: 1 },
        consultation: { select: { id: true, status: true } },
        statusHistory: { orderBy: { createdAt: 'desc' }, take: 5 },
        review: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async respondAsProvider(user: AuthUser, bookingId: string, dto: ProviderRespondDto) {
    const prof = await this.prisma.healthcareProfessional.findUnique({ where: { userId: user.sub } });
    if (!prof || prof.verificationStatus !== 'VERIFIED') {
      throw new ForbiddenException('Only verified professionals can respond to bookings');
    }

    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { service: true },
    });
    if (!booking || booking.professionalId !== prof.id) {
      throw new NotFoundException('Assigned booking not found');
    }

    const nextStatus = dto.decision === 'ACCEPT' ? BookingStatus.PAYMENT_PENDING : BookingStatus.REJECTED;
    if (booking.status !== BookingStatus.PENDING_ACCEPTANCE && booking.status !== BookingStatus.ASSIGNED) {
      throw new BadRequestException(`Cannot respond to booking in status ${booking.status}`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const b = await tx.booking.update({
        where: { id: bookingId },
        data: { status: nextStatus },
      });
      await tx.bookingStatusHistory.create({
        data: {
          bookingId,
          fromStatus: booking.status,
          toStatus: nextStatus,
          changedByUserId: user.sub,
          reason: dto.reason ?? (dto.decision === 'ACCEPT' ? 'Provider accepted; awaiting M-Pesa payment' : 'Provider declined'),
        },
      });
      await tx.assignment.updateMany({
        where: { bookingId, professionalId: prof.id, status: 'OFFERED' },
        data: { status: dto.decision === 'ACCEPT' ? 'ACCEPTED' : 'REJECTED', respondedAt: new Date() },
      });
      return b;
    });

    await this.notifications.notifyUser({
      userId: booking.bookedByUserId,
      eventType: dto.decision === 'ACCEPT' ? 'BOOKING_ACCEPTED' : 'BOOKING_REJECTED',
      title:
        dto.decision === 'ACCEPT'
          ? `Booking ${booking.bookingReference} Accepted - Complete Payment`
          : `Booking ${booking.bookingReference} Declined`,
      bodySanitized:
        dto.decision === 'ACCEPT'
          ? `Your provider accepted ${booking.service.name}. Please complete simulated M-Pesa checkout to confirm.`
          : `Your selected provider could not take this slot. Please choose another provider or time.`,
      actionUrl: '/patient/appointments',
      simulateSms: true,
    });

    return updated;
  }

  async transitionStatus(user: AuthUser, bookingId: string, dto: TransitionStatusDto) {
    const booking = await this.prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) throw new NotFoundException('Booking not found');

    const current = booking.status as BookingStatus;
    if (!canTransitionBooking(current, dto.toStatus)) {
      throw new BadRequestException(`Invalid booking transition from ${current} to ${dto.toStatus}`);
    }

    if (['EN_ROUTE', 'ARRIVED', 'IN_PROGRESS', 'COMPLETED'].includes(dto.toStatus)) {
      const prof = await this.prisma.healthcareProfessional.findUnique({ where: { userId: user.sub } });
      if (!prof || booking.professionalId !== prof.id) {
        throw new ForbiddenException('Only the assigned provider can progress this visit');
      }
    }

    if (dto.toStatus === BookingStatus.CANCELLED) {
      const isPatientOwner = booking.bookedByUserId === user.sub;
      const isAdmin = ['OPERATIONS_ADMIN', 'SUPER_ADMIN'].includes(user.role);
      if (!isPatientOwner && !isAdmin) {
        throw new ForbiddenException('Not authorized to cancel this booking');
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const b = await tx.booking.update({
        where: { id: bookingId },
        data: {
          status: dto.toStatus,
          ...(dto.toStatus === BookingStatus.CANCELLED ? { cancellationReason: dto.reason ?? 'Cancelled' } : {}),
        },
      });
      await tx.bookingStatusHistory.create({
        data: {
          bookingId,
          fromStatus: current,
          toStatus: dto.toStatus,
          changedByUserId: user.sub,
          reason: dto.reason ?? '',
        },
      });
      return b;
    });

    await this.notifications.notifyUser({
      userId: booking.bookedByUserId,
      eventType: 'BOOKING_STATUS_UPDATED',
      title: `Booking ${booking.bookingReference}: ${dto.toStatus}`,
      bodySanitized: `Your appointment status is now ${dto.toStatus.replace(/_/g, ' ')}.`,
      actionUrl: '/patient',
    });

    if (booking.professionalId) {
      const prof = await this.prisma.healthcareProfessional.findUnique({ where: { id: booking.professionalId } });
      if (prof && prof.userId !== user.sub) {
        await this.notifications.notifyUser({
          userId: prof.userId,
          eventType: 'BOOKING_STATUS_UPDATED',
          title: `Visit ${booking.bookingReference}: ${dto.toStatus}`,
          bodySanitized: `Visit status updated to ${dto.toStatus.replace(/_/g, ' ')}.`,
          actionUrl: '/provider',
        });
      }
    }

    return updated;
  }

  async submitReview(user: AuthUser, bookingId: string, dto: CreateReviewDto) {
    const booking = await this.prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking || booking.bookedByUserId !== user.sub) {
      throw new NotFoundException('Booking not found');
    }
    if (booking.status !== BookingStatus.COMPLETED || !booking.professionalId) {
      throw new BadRequestException('Reviews can only be submitted after visit completion');
    }

    const review = await this.prisma.review.create({
      data: {
        bookingId,
        patientId: booking.patientId,
        professionalId: booking.professionalId,
        rating: dto.rating,
        comment: dto.comment ?? '',
      },
    });

    const stats = await this.prisma.review.aggregate({
      where: { professionalId: booking.professionalId },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await this.prisma.healthcareProfessional.update({
      where: { id: booking.professionalId },
      data: {
        ratingAvg: Math.round((stats._avg.rating ?? 0) * 10) / 10,
        ratingCount: stats._count.rating,
      },
    });

    return review;
  }
}

@ApiTags('Bookings')
@ApiBearerAuth()
@Controller('bookings')
export class BookingsController {
  constructor(private readonly service: BookingsService) { }

  @Post()
  @Roles(UserRole.PATIENT, UserRole.CAREGIVER)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateBookingDto) {
    return this.service.createBooking(user, dto);
  }

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.service.listBookings(user);
  }

  @Post(':id/respond')
  @Roles(UserRole.DOCTOR, UserRole.NURSE, UserRole.PHYSIOTHERAPIST, UserRole.LAB_PARTNER)
  respond(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: ProviderRespondDto) {
    return this.service.respondAsProvider(user, id, dto);
  }

  @Patch(':id/status')
  transition(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: TransitionStatusDto) {
    return this.service.transitionStatus(user, id, dto);
  }

  @Post(':id/review')
  @Roles(UserRole.PATIENT, UserRole.CAREGIVER)
  review(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: CreateReviewDto) {
    return this.service.submitReview(user, id, dto);
  }
}

@Module({
  controllers: [BookingsController],
  providers: [BookingsService],
  exports: [BookingsService],
})
export class BookingsModule { }
