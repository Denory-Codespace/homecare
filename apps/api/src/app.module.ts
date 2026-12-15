import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { Public } from './common/auth/decorators';
import { JwtAuthGuard, RolesGuard } from './common/auth/guards';
import { AuditModule } from './common/audit/audit.module';
import { PrismaModule } from './common/prisma/prisma.module';
import { StorageModule } from './common/storage/storage.module';
import { AdminModule } from './modules/admin/admin.module';
import { AuthModule } from './modules/auth/auth.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { ClinicalModule } from './modules/clinical/clinical.module';
import { EmergencyModule } from './modules/emergency/emergency.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PatientsModule } from './modules/patients/patients.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { ProvidersModule } from './modules/providers/providers.module';
import { ServicesModule } from './modules/services/services.module';

@Controller('health')
export class HealthController {
  @Public()
  @Get('live')
  live() {
    return {
      status: 'ok',
      service: 'homecare-api',
      mode: process.env.PAYMENT_MODE || 'SIMULATED',
      timestamp: new Date().toISOString(),
    };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET || 'homecare-local-dev-jwt-secret-change-in-prod-2026',
      signOptions: { expiresIn: process.env.JWT_EXPIRES_IN || '8h' },
    }),
    PrismaModule,
    AuditModule,
    StorageModule,
    NotificationsModule,
    AuthModule,
    PatientsModule,
    ServicesModule,
    ProvidersModule,
    EmergencyModule,
    BookingsModule,
    PaymentsModule,
    ClinicalModule,
    AdminModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
