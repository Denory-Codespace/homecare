import {
  Body,
  Controller,
  Delete,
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
import { IsBoolean, IsNumber, IsOptional, IsString, MinLength } from 'class-validator';
import { PrismaService } from '../../common/prisma/prisma.module';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/decorators';
import { UserRole } from '@homecare/shared-types';

export class CreateDependantDto {
  @IsString()
  @MinLength(2)
  fullName!: string;

  @IsString()
  relationshipToPrimary!: string;

  @IsOptional()
  @IsString()
  sex?: string;

  @IsOptional()
  @IsString()
  bloodGroup?: string;

  @IsOptional()
  @IsString()
  emergencyContactName?: string;

  @IsOptional()
  @IsString()
  emergencyContactPhone?: string;
}

export class CreateAddressDto {
  @IsString()
  label!: string;

  @IsString()
  subCounty!: string;

  @IsString()
  estateArea!: string;

  @IsString()
  streetAddress!: string;

  @IsOptional()
  @IsString()
  buildingApartment?: string;

  @IsOptional()
  @IsString()
  landmark?: string;

  @IsNumber()
  latitude!: number;

  @IsNumber()
  longitude!: number;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  fullName?: string;

  @IsOptional()
  @IsString()
  bloodGroup?: string;

  @IsOptional()
  @IsString()
  emergencyContactName?: string;

  @IsOptional()
  @IsString()
  emergencyContactPhone?: string;

  @IsOptional()
  @IsString()
  emergencyContactRel?: string;
}

@Injectable()
export class PatientsService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyPatients(userId: string) {
    const owned = await this.prisma.patient.findMany({
      where: { primaryAccountUserId: userId, deletedAt: null },
      orderBy: [{ isDependant: 'asc' }, { createdAt: 'asc' }],
    });

    const caregiverLinks = await this.prisma.caregiverPatientLink.findMany({
      where: { caregiverUserId: userId, status: 'ACTIVE' },
      include: { patient: true },
    });

    return {
      owned,
      caregiverFor: caregiverLinks.map((l) => ({
        ...l.patient,
        accessScope: l.accessScope,
        relationship: l.relationship,
      })),
    };
  }

  async addDependant(userId: string, dto: CreateDependantDto) {
    return this.prisma.$transaction(async (tx) => {
      const dependant = await tx.patient.create({
        data: {
          primaryAccountUserId: userId,
          fullName: dto.fullName.trim(),
          isDependant: true,
          relationshipToPrimary: dto.relationshipToPrimary,
          sex: dto.sex ?? 'UNSPECIFIED',
          bloodGroup: dto.bloodGroup,
          emergencyContactName: dto.emergencyContactName,
          emergencyContactPhone: dto.emergencyContactPhone,
        },
      });
      await tx.medicalRecord.create({
        data: {
          patientId: dependant.id,
          summaryNotes: `Dependant profile managed by account ${userId}.`,
        },
      });
      return dependant;
    });
  }

  async updatePatient(userId: string, patientId: string, dto: UpdateProfileDto) {
    const patient = await this.prisma.patient.findUnique({ where: { id: patientId } });
    if (!patient) throw new NotFoundException('Patient not found');
    if (patient.primaryAccountUserId !== userId && patient.userId !== userId) {
      throw new ForbiddenException('Not authorized to edit this patient profile');
    }
    return this.prisma.patient.update({
      where: { id: patientId },
      data: {
        fullName: dto.fullName ?? patient.fullName,
        bloodGroup: dto.bloodGroup ?? patient.bloodGroup,
        emergencyContactName: dto.emergencyContactName ?? patient.emergencyContactName,
        emergencyContactPhone: dto.emergencyContactPhone ?? patient.emergencyContactPhone,
        emergencyContactRel: dto.emergencyContactRel ?? patient.emergencyContactRel,
      },
    });
  }

  async listAddresses(userId: string) {
    return this.prisma.address.findMany({
      where: { userId, deletedAt: null },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async addAddress(userId: string, dto: CreateAddressDto) {
    if (dto.isDefault) {
      await this.prisma.address.updateMany({ where: { userId }, data: { isDefault: false } });
    }
    return this.prisma.address.create({
      data: {
        userId,
        label: dto.label,
        subCounty: dto.subCounty,
        estateArea: dto.estateArea,
        streetAddress: dto.streetAddress,
        buildingApartment: dto.buildingApartment,
        landmark: dto.landmark,
        latitude: dto.latitude,
        longitude: dto.longitude,
        isDefault: dto.isDefault ?? false,
      },
    });
  }

  async deleteAddress(userId: string, addressId: string) {
    const addr = await this.prisma.address.findUnique({ where: { id: addressId } });
    if (!addr || addr.userId !== userId) throw new NotFoundException('Address not found');
    return this.prisma.address.update({
      where: { id: addressId },
      data: { deletedAt: new Date() },
    });
  }
}

@ApiTags('Patients')
@ApiBearerAuth()
@Controller('patients')
export class PatientsController {
  constructor(private readonly service: PatientsService) {}

  @Get('profile')
  @Roles(UserRole.PATIENT, UserRole.CAREGIVER)
  getProfile(@CurrentUser() user: AuthUser) {
    return this.service.getMyPatients(user.sub);
  }

  @Post('dependants')
  @Roles(UserRole.PATIENT, UserRole.CAREGIVER)
  addDependant(@CurrentUser() user: AuthUser, @Body() dto: CreateDependantDto) {
    return this.service.addDependant(user.sub, dto);
  }

  @Patch(':id')
  @Roles(UserRole.PATIENT, UserRole.CAREGIVER)
  updatePatient(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateProfileDto) {
    return this.service.updatePatient(user.sub, id, dto);
  }

  @Get('addresses/list')
  listAddresses(@CurrentUser() user: AuthUser) {
    return this.service.listAddresses(user.sub);
  }

  @Post('addresses')
  addAddress(@CurrentUser() user: AuthUser, @Body() dto: CreateAddressDto) {
    return this.service.addAddress(user.sub, dto);
  }

  @Delete('addresses/:id')
  deleteAddress(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.deleteAddress(user.sub, id);
  }
}

@Module({
  controllers: [PatientsController],
  providers: [PatientsService],
  exports: [PatientsService],
})
export class PatientsModule {}
