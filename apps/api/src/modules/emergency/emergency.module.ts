import { Body, Controller, Get, Injectable, Module, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsString } from 'class-validator';
import { KENYA_EMERGENCY_GUIDANCE, RED_FLAG_SYMPTOMS } from '@homecare/shared-types';
import { AuthUser, CurrentUser, Public } from '../../common/auth/decorators';
import { PrismaService } from '../../common/prisma/prisma.module';
import { AuditService } from '../../common/audit/audit.module';

export class RedFlagScreenDto {
  @IsArray()
  @IsString({ each: true })
  selectedFlags!: string[];

  @IsBoolean()
  acknowledgedNonEmergencyDisclaimer!: boolean;
}

@Injectable()
export class EmergencyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  getGuidance() {
    return {
      ...KENYA_EMERGENCY_GUIDANCE,
      redFlagChecklist: RED_FLAG_SYMPTOMS,
    };
  }

  async evaluateScreening(user: AuthUser, dto: RedFlagScreenDto) {
    if (dto.selectedFlags.length > 0) {
      await this.prisma.clinicalIncident.create({
        data: {
          reportedByUserId: user.sub,
          severity: 'CRITICAL',
          incidentType: 'RED_FLAG_ESCALATION',
          description: `Pre-booking emergency screening blocked request. Flags: ${dto.selectedFlags.join(', ')}`,
          status: 'OPEN',
        },
      });

      await this.audit.log({
        actorUserId: user.sub,
        actorRole: user.role,
        action: 'EMERGENCY_RED_FLAG_BLOCK',
        resourceType: 'EmergencyScreening',
        resourceId: user.sub,
        metadata: { flags: dto.selectedFlags },
      });

      return {
        blocked: true,
        message:
          'One or more emergency warning signs were reported. HomeCare cannot accept emergency requests. Please seek urgent emergency medical care immediately.',
        guidance: KENYA_EMERGENCY_GUIDANCE,
      };
    }

    return {
      blocked: false,
      acknowledged: dto.acknowledgedNonEmergencyDisclaimer,
    };
  }
}

@ApiTags('Emergency Safety')
@Controller('emergency')
export class EmergencyController {
  constructor(private readonly service: EmergencyService) {}

  @Public()
  @Get('guidance')
  guidance() {
    return this.service.getGuidance();
  }

  @ApiBearerAuth()
  @Post('screen')
  screen(@CurrentUser() user: AuthUser, @Body() dto: RedFlagScreenDto) {
    return this.service.evaluateScreening(user, dto);
  }
}

@Module({
  controllers: [EmergencyController],
  providers: [EmergencyService],
  exports: [EmergencyService],
})
export class EmergencyModule {}
