import { Body, Controller, Get, Injectable, Module, NotFoundException, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { PrismaService } from '../../common/prisma/prisma.module';
import { Public, Roles } from '../../common/auth/decorators';
import { UserRole } from '@homecare/shared-types';

export class CreateServiceDto {
  @IsString()
  categoryId!: string;

  @IsString()
  code!: string;

  @IsString()
  name!: string;

  @IsString()
  description!: string;

  @IsString()
  eligibleCadres!: string;

  @IsInt()
  @Min(15)
  estimatedDurationMins!: number;

  @IsNumber()
  @Min(0)
  basePriceKes!: number;

  @IsOptional()
  @IsString()
  clinicalProtocolRef?: string;
}

export class UpdateServiceDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  basePriceKes?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

@Injectable()
export class ServicesService {
  constructor(private readonly prisma: PrismaService) {}

  async listAll(includeInactive = false) {
    return this.prisma.healthcareService.findMany({
      where: includeInactive ? {} : { isActive: true },
      include: { category: true },
      orderBy: [{ category: { sortOrder: 'asc' } }, { name: 'asc' }],
    });
  }

  async listCategories() {
    return this.prisma.serviceCategory.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async getById(id: string) {
    const svc = await this.prisma.healthcareService.findUnique({
      where: { id },
      include: { category: true },
    });
    if (!svc) throw new NotFoundException('Service not found');
    return svc;
  }

  async create(dto: CreateServiceDto) {
    return this.prisma.healthcareService.create({ data: dto });
  }

  async update(id: string, dto: UpdateServiceDto) {
    return this.prisma.healthcareService.update({ where: { id }, data: dto });
  }
}

@ApiTags('Services')
@Controller('services')
export class ServicesController {
  constructor(private readonly service: ServicesService) {}

  @Public()
  @Get()
  list() {
    return this.service.listAll(false);
  }

  @Public()
  @Get('categories')
  categories() {
    return this.service.listCategories();
  }

  @Public()
  @Get(':id')
  detail(@Param('id') id: string) {
    return this.service.getById(id);
  }

  @ApiBearerAuth()
  @Roles(UserRole.OPERATIONS_ADMIN, UserRole.SUPER_ADMIN)
  @Post()
  create(@Body() dto: CreateServiceDto) {
    return this.service.create(dto);
  }

  @ApiBearerAuth()
  @Roles(UserRole.OPERATIONS_ADMIN, UserRole.SUPER_ADMIN)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateServiceDto) {
    return this.service.update(id, dto);
  }
}

@Module({
  controllers: [ServicesController],
  providers: [ServicesService],
  exports: [ServicesService],
})
export class ServicesModule {}
