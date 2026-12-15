import { Controller, Get, Global, Injectable, Logger, Module, Param, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../../common/prisma/prisma.module';
import { AuthUser, CurrentUser } from '../../common/auth/decorators';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async notifyUser(params: {
    userId: string;
    eventType: string;
    title: string;
    bodySanitized: string;
    actionUrl?: string;
    simulateSms?: boolean;
    simulateEmail?: boolean;
  }) {
    const inApp = await this.prisma.notification.create({
      data: {
        userId: params.userId,
        channel: 'IN_APP',
        eventType: params.eventType,
        title: params.title,
        bodySanitized: params.bodySanitized,
        actionUrl: params.actionUrl,
        deliveryStatus: 'SENT',
      },
    });

    if (params.simulateSms) {
      await this.prisma.notification.create({
        data: {
          userId: params.userId,
          channel: 'SMS_SIMULATED',
          eventType: params.eventType,
          title: `[SIMULATED SMS] ${params.title}`,
          bodySanitized: params.bodySanitized,
          actionUrl: params.actionUrl,
          deliveryStatus: 'SENT',
        },
      });
      this.logger.log(`[SIMULATED SMS] to user=${params.userId}: ${params.title}`);
    }

    if (params.simulateEmail) {
      await this.prisma.notification.create({
        data: {
          userId: params.userId,
          channel: 'EMAIL_SIMULATED',
          eventType: params.eventType,
          title: `[SIMULATED EMAIL] ${params.title}`,
          bodySanitized: params.bodySanitized,
          actionUrl: params.actionUrl,
          deliveryStatus: 'SENT',
        },
      });
      this.logger.log(`[SIMULATED EMAIL] to user=${params.userId}: ${params.title}`);
    }

    return inApp;
  }

  async listForUser(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async markRead(userId: string, notificationId: string) {
    return this.prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { deliveryStatus: 'READ', readAt: new Date() },
    });
  }
}

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.service.listForUser(user.sub);
  }

  @Patch(':id/read')
  markRead(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.markRead(user.sub, id);
  }
}

@Global()
@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
