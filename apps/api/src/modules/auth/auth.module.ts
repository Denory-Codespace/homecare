import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Injectable,
  Module,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsEmail, IsIn, IsInt, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { PrismaService } from '../../common/prisma/prisma.module';
import { hashPassword, verifyPassword } from '../../common/crypto.util';
import { AuthUser, CurrentUser, Public } from '../../common/auth/decorators';
import { AuditService } from '../../common/audit/audit.module';

export class RegisterPatientDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(9)
  phoneE164!: string;

  @IsString()
  @MinLength(2)
  fullName!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsOptional()
  @IsIn(['PATIENT', 'CAREGIVER'])
  role?: 'PATIENT' | 'CAREGIVER';
}

export class RegisterProviderDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(9)
  phoneE164!: string;

  @IsString()
  @MinLength(2)
  fullName!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsIn(['DOCTOR', 'NURSE', 'PHYSIOTHERAPIST', 'LAB_PARTNER'])
  cadre!: 'DOCTOR' | 'NURSE' | 'PHYSIOTHERAPIST' | 'LAB_PARTNER';

  @IsString()
  regulatoryBody!: string;

  @IsString()
  registrationNumber!: string;

  @IsString()
  licenseNumber!: string;

  @IsString()
  specialization!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  yearsExperience?: number;
}

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  password!: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly audit: AuditService,
  ) {}

  async registerPatient(dto: RegisterPatientDto) {
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email.toLowerCase() }, { phoneE164: dto.phoneE164 }] },
    });
    if (existing) {
      throw new ConflictException('Email or phone number is already registered');
    }

    const role = dto.role ?? 'PATIENT';
    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: dto.email.toLowerCase(),
          phoneE164: dto.phoneE164,
          fullName: dto.fullName.trim(),
          passwordHash: hashPassword(dto.password),
          role,
          status: 'ACTIVE',
        },
      });

      const patient = await tx.patient.create({
        data: {
          userId: created.id,
          primaryAccountUserId: created.id,
          fullName: created.fullName,
          isDependant: false,
        },
      });

      await tx.medicalRecord.create({
        data: {
          patientId: patient.id,
          summaryNotes: 'Initial patient health profile (synthetic prototype environment).',
        },
      });

      await tx.consentRecord.create({
        data: {
          grantorUserId: created.id,
          patientId: patient.id,
          consentType: 'PRIVACY_DATA_PROCESSING',
          scope: JSON.stringify(['PLATFORM_USE', 'HOME_CARE_COORDINATION']),
        },
      });

      await tx.notificationPreference.create({
        data: { userId: created.id },
      });

      return created;
    });

    await this.audit.log({
      actorUserId: user.id,
      actorRole: user.role,
      action: 'USER_REGISTER',
      resourceType: 'User',
      resourceId: user.id,
    });

    return this.buildAuthResponse(user);
  }

  async registerProvider(dto: RegisterProviderDto) {
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email.toLowerCase() }, { phoneE164: dto.phoneE164 }] },
    });
    if (existing) {
      throw new ConflictException('Email or phone number is already registered');
    }

    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: dto.email.toLowerCase(),
          phoneE164: dto.phoneE164,
          fullName: dto.fullName.trim(),
          passwordHash: hashPassword(dto.password),
          role: dto.cadre,
          status: 'ACTIVE',
        },
      });

      const prof = await tx.healthcareProfessional.create({
        data: {
          userId: created.id,
          cadre: dto.cadre,
          yearsExperience: dto.yearsExperience ?? 1,
          verificationStatus: 'PENDING_REVIEW',
          isAcceptingBookings: false,
        },
      });

      await tx.professionalQualification.create({
        data: {
          professionalId: prof.id,
          regulatoryBody: dto.regulatoryBody,
          registrationNumber: dto.registrationNumber,
          licenseNumber: dto.licenseNumber,
          specialization: dto.specialization,
          institution: 'Submitted via Web Portal',
          expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
          status: 'PENDING',
        },
      });

      await tx.serviceArea.create({
        data: {
          professionalId: prof.id,
          county: 'Nairobi',
          subCounty: 'Westlands',
          centerLat: -1.2647,
          centerLng: 36.8019,
          radiusKm: 15,
        },
      });

      await tx.notificationPreference.create({ data: { userId: created.id } });
      return created;
    });

    await this.audit.log({
      actorUserId: user.id,
      actorRole: user.role,
      action: 'PROVIDER_REGISTER',
      resourceType: 'HealthcareProfessional',
      resourceId: user.id,
    });

    return this.buildAuthResponse(user);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });

    if (!user || !verifyPassword(dto.password, user.passwordHash)) {
      await this.audit.log({
        actorRole: 'ANONYMOUS',
        action: 'AUTH_LOGIN_FAILED',
        resourceType: 'User',
        resourceId: dto.email.toLowerCase(),
        outcome: 'DENY',
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.status !== 'ACTIVE' || user.deletedAt) {
      throw new BadRequestException('Account is inactive or suspended');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await this.audit.log({
      actorUserId: user.id,
      actorRole: user.role,
      action: 'AUTH_LOGIN_SUCCESS',
      resourceType: 'User',
      resourceId: user.id,
    });

    return this.buildAuthResponse(user);
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        phoneE164: true,
        fullName: true,
        role: true,
        status: true,
        createdAt: true,
        patientAccount: { select: { id: true, fullName: true } },
        professionalProfile: {
          select: {
            id: true,
            cadre: true,
            verificationStatus: true,
            isAcceptingBookings: true,
          },
        },
      },
    });
    if (!user) throw new UnauthorizedException();
    return user;
  }

  private async buildAuthResponse(user: {
    id: string;
    email: string;
    role: string;
    fullName: string;
  }) {
    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
    });
    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.fullName,
      },
    };
  }
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register/patient')
  registerPatient(@Body() dto: RegisterPatientDto) {
    return this.authService.registerPatient(dto);
  }

  @Public()
  @Post('register/provider')
  registerProvider(@Body() dto: RegisterProviderDto) {
    return this.authService.registerProvider(dto);
  }

  @Public()
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @ApiBearerAuth()
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.authService.getMe(user.sub);
  }
}

@Module({
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
