import { Body, Controller, Get, Injectable, Module, NotFoundException, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsInt, IsNumber, IsOptional, IsString, Max, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { PrismaService } from '../../common/prisma/prisma.module';
import { AuthUser, CurrentUser, Public, Roles } from '../../common/auth/decorators';
import { haversineKm } from '../../common/crypto.util';
import { UserRole } from '@homecare/shared-types';

class AvailabilitySlotDto {
  @IsInt()
  @Min(0)
  @Max(6)
  dayOfWeek!: number;

  @IsString()
  startTime!: string;

  @IsString()
  endTime!: string;

  @IsOptional()
  @IsBoolean()
  isBlocked?: boolean;
}

export class UpdateAvailabilityDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AvailabilitySlotDto)
  slots!: AvailabilitySlotDto[];
}

export class UpdateServiceAreaDto {
  @IsString()
  subCounty!: string;

  @IsNumber()
  centerLat!: number;

  @IsNumber()
  centerLng!: number;

  @IsNumber()
  @Min(1)
  @Max(100)
  radiusKm!: number;
}

export class UpdateLiveLocationDto {
  @IsNumber()
  latitude!: number;

  @IsNumber()
  longitude!: number;
}

@Injectable()
export class ProvidersService {
  constructor(private readonly prisma: PrismaService) {}

  async discover(params: { serviceId?: string; cadre?: string; lat?: number; lng?: number }) {
    const professionals = await this.prisma.healthcareProfessional.findMany({
      where: {
        verificationStatus: 'VERIFIED',
        isAcceptingBookings: true,
        ...(params.cadre ? { cadre: params.cadre } : {}),
        ...(params.serviceId
          ? { serviceEligibility: { some: { serviceId: params.serviceId } } }
          : {}),
      },
      include: {
        user: { select: { fullName: true } },
        qualifications: { where: { status: 'APPROVED' }, select: { regulatoryBody: true, registrationNumber: true, specialization: true } },
        serviceAreas: { where: { isActive: true }, select: { county: true, subCounty: true, centerLat: true, centerLng: true, radiusKm: true } },
        serviceEligibility: { include: { service: { select: { id: true, name: true, basePriceKes: true } } } },
        availabilities: { where: { isBlocked: false }, select: { dayOfWeek: true, startTime: true, endTime: true } },
      },
    });

    const userLat = params.lat ?? -1.2921; // Default Nairobi CBD
    const userLng = params.lng ?? 36.8219;

    return professionals
      .map((p) => {
        const lat = p.currentLat ?? p.baseLatitude;
        const lng = p.currentLng ?? p.baseLongitude;
        const distanceKm = haversineKm(userLat, userLng, lat, lng);
        const estimatedTravelMins = Math.max(15, Math.round(distanceKm * 3.5));
        return {
          id: p.id,
          fullName: p.user.fullName,
          cadre: p.cadre,
          bio: p.bio,
          yearsExperience: p.yearsExperience,
          ratingAvg: p.ratingAvg,
          ratingCount: p.ratingCount,
          baseLatitude: p.baseLatitude,
          baseLongitude: p.baseLongitude,
          qualifications: p.qualifications,
          serviceAreas: p.serviceAreas.map((sa) => ({
            county: sa.county,
            subCounty: sa.subCounty,
            radiusKm: sa.radiusKm,
          })),
          eligibleServiceIds: p.serviceEligibility.map((e) => e.serviceId),
          services: p.serviceEligibility.map((e) => e.service),
          availabilities: p.availabilities,
          distanceKm,
          estimatedTravelMins,
        };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }

  async getMyProviderProfile(userId: string) {
    const prof = await this.prisma.healthcareProfessional.findUnique({
      where: { userId },
      include: {
        user: { select: { id: true, email: true, phoneE164: true, fullName: true } },
        qualifications: true,
        verifications: { orderBy: { decidedAt: 'desc' } },
        serviceAreas: true,
        availabilities: { orderBy: { dayOfWeek: 'asc' } },
        serviceEligibility: { include: { service: true } },
      },
    });
    if (!prof) throw new NotFoundException('Provider profile not found');
    return prof;
  }

  async replaceAvailability(userId: string, dto: UpdateAvailabilityDto) {
    const prof = await this.prisma.healthcareProfessional.findUnique({ where: { userId } });
    if (!prof) throw new NotFoundException('Provider profile not found');

    await this.prisma.$transaction([
      this.prisma.providerAvailability.deleteMany({ where: { professionalId: prof.id } }),
      ...dto.slots.map((s) =>
        this.prisma.providerAvailability.create({
          data: {
            professionalId: prof.id,
            dayOfWeek: s.dayOfWeek,
            startTime: s.startTime,
            endTime: s.endTime,
            isBlocked: s.isBlocked ?? false,
          },
        }),
      ),
    ]);

    return this.prisma.providerAvailability.findMany({
      where: { professionalId: prof.id },
      orderBy: { dayOfWeek: 'asc' },
    });
  }

  async updateServiceArea(userId: string, dto: UpdateServiceAreaDto) {
    const prof = await this.prisma.healthcareProfessional.findUnique({ where: { userId } });
    if (!prof) throw new NotFoundException('Provider profile not found');

    await this.prisma.serviceArea.updateMany({
      where: { professionalId: prof.id },
      data: { isActive: false },
    });

    return this.prisma.serviceArea.create({
      data: {
        professionalId: prof.id,
        county: 'Nairobi',
        subCounty: dto.subCounty,
        centerLat: dto.centerLat,
        centerLng: dto.centerLng,
        radiusKm: dto.radiusKm,
        isActive: true,
      },
    });
  }

  async updateLiveLocation(userId: string, lat: number, lng: number) {
    const prof = await this.prisma.healthcareProfessional.findUnique({ where: { userId } });
    if (!prof) throw new NotFoundException('Provider profile not found');
    return this.prisma.healthcareProfessional.update({
      where: { id: prof.id },
      data: { currentLat: lat, currentLng: lng, locationUpdatedAt: new Date() },
      select: { id: true, currentLat: true, currentLng: true, locationUpdatedAt: true },
    });
  }
}

@ApiTags('Providers')
@Controller()
export class ProvidersController {
  constructor(private readonly service: ProvidersService) {}

  @Public()
  @Get('providers/discover')
  discover(
    @Query('serviceId') serviceId?: string,
    @Query('cadre') cadre?: string,
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
  ) {
    return this.service.discover({
      serviceId,
      cadre,
      lat: lat ? Number(lat) : undefined,
      lng: lng ? Number(lng) : undefined,
    });
  }

  @ApiBearerAuth()
  @Roles(UserRole.DOCTOR, UserRole.NURSE, UserRole.PHYSIOTHERAPIST, UserRole.LAB_PARTNER)
  @Get('provider/me')
  me(@CurrentUser() user: AuthUser) {
    return this.service.getMyProviderProfile(user.sub);
  }

  @ApiBearerAuth()
  @Roles(UserRole.DOCTOR, UserRole.NURSE, UserRole.PHYSIOTHERAPIST, UserRole.LAB_PARTNER)
  @Put('provider/availability')
  updateAvailability(@CurrentUser() user: AuthUser, @Body() dto: UpdateAvailabilityDto) {
    return this.service.replaceAvailability(user.sub, dto);
  }

  @ApiBearerAuth()
  @Roles(UserRole.DOCTOR, UserRole.NURSE, UserRole.PHYSIOTHERAPIST, UserRole.LAB_PARTNER)
  @Put('provider/service-area')
  updateServiceArea(@CurrentUser() user: AuthUser, @Body() dto: UpdateServiceAreaDto) {
    return this.service.updateServiceArea(user.sub, dto);
  }

  @ApiBearerAuth()
  @Roles(UserRole.DOCTOR, UserRole.NURSE, UserRole.PHYSIOTHERAPIST, UserRole.LAB_PARTNER)
  @Put('provider/location')
  updateLocation(@CurrentUser() user: AuthUser, @Body() body: UpdateLiveLocationDto) {
    return this.service.updateLiveLocation(user.sub, body.latitude, body.longitude);
  }
}

@Module({
  controllers: [ProvidersController],
  providers: [ProvidersService],
  exports: [ProvidersService],
})
export class ProvidersModule {}
