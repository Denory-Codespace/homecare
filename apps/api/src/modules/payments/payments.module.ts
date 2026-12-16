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
import { IsOptional, IsString } from 'class-validator';
import { BookingStatus, PaymentStatus, UserRole } from '@homecare/shared-types';
import { PrismaService } from '../../common/prisma/prisma.module';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/decorators';
import { maskPhone } from '../../common/crypto.util';
import { NotificationsService } from '../notifications/notifications.module';
import { AuditService } from '../../common/audit/audit.module';

export interface StkInitiationResult {
  provider: string;
  isSimulated: boolean;
  checkoutRequestId: string;
}

export interface PaymentGatewayAdapter {
  readonly providerName: string;
  initiateStkPush(params: { amountKes: number; phoneE164: string; reference: string }): Promise<StkInitiationResult>;
}

@Injectable()
export class SimulatedMpesaGateway implements PaymentGatewayAdapter {
  readonly providerName = 'MPESA_SIMULATED';

  async initiateStkPush(params: { amountKes: number; phoneE164: string; reference: string }): Promise<StkInitiationResult> {
    return {
      provider: this.providerName,
      isSimulated: true,
      checkoutRequestId: `SIM_CHK_${params.reference}_${Date.now()}`,
    };
  }
}

export class InitiateStkDto {
  @IsString()
  bookingId!: string;

  @IsString()
  phoneE164!: string;

  @IsString()
  idempotencyKey!: string;
}

export class RefundDto {
  @IsString()
  reason!: string;
}

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: SimulatedMpesaGateway,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) { }

  async initiateStkPush(user: AuthUser, dto: InitiateStkDto) {
    const existing = await this.prisma.payment.findUnique({
      where: { idempotencyKey: dto.idempotencyKey },
      include: { transactions: true },
    });
    if (existing) return existing;

    const booking = await this.prisma.booking.findUnique({
      where: { id: dto.bookingId },
      include: { service: true },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.bookedByUserId !== user.sub) {
      throw new ForbiddenException('Not authorized to pay for this booking');
    }
    if (!['PAYMENT_PENDING', 'ACCEPTED', 'ASSIGNED', 'PENDING_ACCEPTANCE'].includes(booking.status)) {
      throw new BadRequestException(`Booking in status ${booking.status} cannot be paid now`);
    }

    const stk = await this.gateway.initiateStkPush({
      amountKes: booking.quotedPriceKes,
      phoneE164: dto.phoneE164,
      reference: booking.bookingReference,
    });

    const payment = await this.prisma.$transaction(async (tx) => {
      const p = await tx.payment.create({
        data: {
          bookingId: booking.id,
          payerUserId: user.sub,
          idempotencyKey: dto.idempotencyKey,
          provider: stk.provider,
          isSimulated: stk.isSimulated,
          amountKes: booking.quotedPriceKes,
          currency: 'KES',
          status: PaymentStatus.PENDING,
          checkoutRequestId: stk.checkoutRequestId,
          phoneMasked: maskPhone(dto.phoneE164),
        },
      });
      await tx.transaction.create({
        data: {
          paymentId: p.id,
          eventType: 'STK_INITIATED',
          direction: 'CREDIT',
          amountKes: booking.quotedPriceKes,
          gatewayReference: stk.checkoutRequestId,
          notes: 'Simulated M-Pesa STK Push initiated (NOT a real Safaricom transaction).',
        },
      });
      return p;
    });

    return payment;
  }

  async simulateCallbackResult(user: AuthUser, paymentId: string, outcome: 'SUCCESS' | 'FAIL') {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: { booking: true },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.payerUserId !== user.sub && !['FINANCE_ADMIN', 'SUPER_ADMIN'].includes(user.role)) {
      throw new ForbiddenException('Not authorized to verify this payment');
    }

    if (payment.status === PaymentStatus.SUCCESSFUL) {
      return payment;
    }

    if (outcome === 'FAIL') {
      const failed = await this.prisma.$transaction(async (tx) => {
        const p = await tx.payment.update({
          where: { id: payment.id },
          data: { status: PaymentStatus.FAILED },
        });
        await tx.transaction.create({
          data: {
            paymentId: p.id,
            eventType: 'SIMULATED_CALLBACK_FAILED',
            direction: 'CREDIT',
            amountKes: p.amountKes,
            gatewayReference: p.checkoutRequestId ?? p.id,
            notes: 'Simulated M-Pesa payment declined/cancelled by user.',
          },
        });
        return p;
      });
      return failed;
    }

    const simReceipt = `SIM${Math.floor(10000000 + Math.random() * 89999999)}`;
    const updated = await this.prisma.$transaction(async (tx) => {
      const p = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.SUCCESSFUL,
          mpesaReceiptNumber: simReceipt,
          paidAt: new Date(),
        },
      });

      await tx.transaction.create({
        data: {
          paymentId: p.id,
          eventType: 'SIMULATED_CALLBACK_SUCCESS',
          direction: 'CREDIT',
          amountKes: p.amountKes,
          gatewayReference: simReceipt,
          notes: 'Simulated M-Pesa callback confirmed (DEMO ONLY - NOT REAL MONEY).',
        },
      });

      if (payment.booking.status !== BookingStatus.CONFIRMED) {
        await tx.booking.update({
          where: { id: payment.bookingId },
          data: { status: BookingStatus.CONFIRMED },
        });
        await tx.bookingStatusHistory.create({
          data: {
            bookingId: payment.bookingId,
            fromStatus: payment.booking.status,
            toStatus: BookingStatus.CONFIRMED,
            changedByUserId: user.sub,
            reason: `Simulated M-Pesa receipt ${simReceipt}`,
          },
        });
      }

      if (payment.booking.professionalId) {
        const rate = 15;
        const commission = Math.round(p.amountKes * (rate / 100) * 100) / 100;
        const providerNet = Math.round((p.amountKes - commission) * 100) / 100;
        await tx.commissionRecord.upsert({
          where: { bookingId: payment.bookingId },
          update: {},
          create: {
            bookingId: payment.bookingId,
            paymentId: p.id,
            professionalId: payment.booking.professionalId,
            grossAmountKes: p.amountKes,
            commissionRatePct: rate,
            platformCommission: commission,
            providerNetKes: providerNet,
            payoutStatus: 'READY',
          },
        });
      }

      return p;
    });

    await this.notifications.notifyUser({
      userId: payment.payerUserId,
      eventType: 'PAYMENT_CONFIRMED',
      title: `Payment Confirmed: KES ${payment.amountKes}`,
      bodySanitized: `Receipt ${simReceipt} recorded for booking ${payment.booking.bookingReference}. Visit confirmed.`,
      actionUrl: '/patient',
      simulateSms: true,
    });

    if (payment.booking.professionalId) {
      const prof = await this.prisma.healthcareProfessional.findUnique({ where: { id: payment.booking.professionalId } });
      if (prof) {
        await this.notifications.notifyUser({
          userId: prof.userId,
          eventType: 'BOOKING_CONFIRMED',
          title: `Visit Confirmed (${payment.booking.bookingReference})`,
          bodySanitized: `Patient payment received. You can now view the exact home address and start travel when ready.`,
          actionUrl: '/provider',
          simulateSms: true,
        });
      }
    }

    await this.audit.log({
      actorUserId: user.sub,
      actorRole: user.role,
      action: 'PAYMENT_SIMULATED_CONFIRM',
      resourceType: 'Payment',
      resourceId: payment.id,
      metadata: { receipt: simReceipt, isSimulated: true },
    });

    return updated;
  }

  async listPayments(user: AuthUser) {
    const isFinance = ['FINANCE_ADMIN', 'SUPER_ADMIN', 'OPERATIONS_ADMIN'].includes(user.role);
    return this.prisma.payment.findMany({
      where: isFinance ? {} : { payerUserId: user.sub },
      include: {
        booking: { select: { id: true, bookingReference: true, status: true, service: { select: { name: true } } } },
        transactions: { orderBy: { createdAt: 'desc' } },
        refunds: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async processRefund(user: AuthUser, paymentId: string, dto: RefundDto) {
    const payment = await this.prisma.payment.findUnique({ where: { id: paymentId }, include: { booking: true } });
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.status !== PaymentStatus.SUCCESSFUL) {
      throw new BadRequestException('Only successful payments can be refunded');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const refund = await tx.refund.create({
        data: {
          paymentId: payment.id,
          bookingId: payment.bookingId,
          amountKes: payment.amountKes,
          reason: dto.reason,
          status: 'PROCESSED',
          approvedBy: user.sub,
          processedAt: new Date(),
        },
      });
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: PaymentStatus.REFUNDED },
      });
      await tx.transaction.create({
        data: {
          paymentId: payment.id,
          eventType: 'REFUND_POSTED',
          direction: 'DEBIT',
          amountKes: payment.amountKes,
          gatewayReference: `REF_${refund.id.slice(0, 8)}`,
          notes: `Simulated refund processed: ${dto.reason}`,
        },
      });
      await tx.booking.update({
        where: { id: payment.bookingId },
        data: { status: BookingStatus.REFUNDED },
      });
      await tx.bookingStatusHistory.create({
        data: {
          bookingId: payment.bookingId,
          fromStatus: payment.booking.status,
          toStatus: BookingStatus.REFUNDED,
          changedByUserId: user.sub,
          reason: dto.reason,
        },
      });
      return refund;
    });

    await this.audit.log({
      actorUserId: user.sub,
      actorRole: user.role,
      action: 'PAYMENT_REFUND_PROCESSED',
      resourceType: 'Payment',
      resourceId: payment.id,
      reason: dto.reason,
    });

    return result;
  }
}

@ApiTags('Payments (Simulated M-Pesa)')
@ApiBearerAuth()
@Controller('payments')
export class PaymentsController {
  constructor(private readonly service: PaymentsService) { }

  @Post('mpesa/stk-push')
  @Roles(UserRole.PATIENT, UserRole.CAREGIVER)
  stkPush(@CurrentUser() user: AuthUser, @Body() dto: InitiateStkDto) {
    return this.service.initiateStkPush(user, dto);
  }

  @Post(':id/simulate-confirm')
  confirmSimulated(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.simulateCallbackResult(user, id, 'SUCCESS');
  }

  @Post(':id/simulate-fail')
  failSimulated(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.simulateCallbackResult(user, id, 'FAIL');
  }

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.service.listPayments(user);
  }

  @Post(':id/refund')
  @Roles(UserRole.FINANCE_ADMIN, UserRole.SUPER_ADMIN)
  refund(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: RefundDto) {
    return this.service.processRefund(user, id, dto);
  }
}

@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService, SimulatedMpesaGateway],
  exports: [PaymentsService],
})
export class PaymentsModule { }
