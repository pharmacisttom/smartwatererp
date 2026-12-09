import {
  Body,
  ConflictException,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import type { AuthenticatedUser } from '@smartwater/types';
import { buildPaginationMeta } from '@smartwater/utils';
import { createCompanySchema, paginationQuerySchema, updateCompanySchema } from '@smartwater/validation';
import { PrismaService } from '../prisma/prisma.module';
import { AuditService } from '../audit/audit.module';
import { CurrentUser, RequirePermissions } from '../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CsrfGuard, PermissionsGuard, SessionAuthGuard } from '../rbac/rbac.guards';

@Injectable()
export class CompaniesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async list(rawQuery: unknown, user: AuthenticatedUser) {
    const query = paginationQuerySchema.parse(rawQuery);
    const where = {
      ...(user.effectiveDataScope === 'ALL_COMPANIES' ? {} : { id: user.companyId }),
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(query.search
        ? {
            OR: [
              { code: { contains: query.search } },
              { nameTh: { contains: query.search } },
              { nameEn: { contains: query.search } },
              { taxId: { contains: query.search } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.company.count({ where }),
      this.prisma.company.findMany({
        where,
        include: { _count: { select: { branches: true } } },
        orderBy: { createdAt: query.sortOrder },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return { items, meta: buildPaginationMeta(total, query.page, query.limit) };
  }

  async getById(id: string) {
    const company = await this.prisma.company.findUnique({
      where: { id },
      include: { _count: { select: { branches: true, products: true, customers: true } } },
    });
    if (!company) {
      throw new NotFoundException({ code: 'COMPANY_NOT_FOUND', message: 'ไม่พบข้อมูลบริษัท' });
    }
    return company;
  }

  async create(
    dto: ReturnType<typeof createCompanySchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.company.create({
        data: {
          code: dto.code,
          nameTh: dto.nameTh,
          nameEn: dto.nameEn,
          taxId: dto.taxId || null,
          phone: dto.phone || null,
          email: dto.email || null,
          address: dto.address || null,
          createdBy: actor.id,
          updatedBy: actor.id,
        },
      });
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'CREATE',
          entityType: 'Company',
          entityId: created.id,
          afterJson: created,
          ipAddress: req.ip,
          requestId: req.requestId,
        },
        tx,
      );
      return created;
    });
  }

  async update(
    id: string,
    dto: ReturnType<typeof updateCompanySchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.company.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundException({ code: 'COMPANY_NOT_FOUND', message: 'ไม่พบข้อมูลบริษัท' });
      }
      if (existing.version !== dto.version) {
        throw new ConflictException({
          code: 'OPTIMISTIC_LOCK_CONFLICT',
          message: 'ข้อมูลบริษัทถูกแก้ไขโดยผู้ใช้อื่นแล้ว กรุณารีเฟรชและลองใหม่',
        });
      }

      const updated = await tx.company.update({
        where: { id },
        data: {
          ...(dto.code !== undefined ? { code: dto.code } : {}),
          ...(dto.nameTh !== undefined ? { nameTh: dto.nameTh } : {}),
          ...(dto.nameEn !== undefined ? { nameEn: dto.nameEn } : {}),
          ...(dto.taxId !== undefined ? { taxId: dto.taxId || null } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone || null } : {}),
          ...(dto.email !== undefined ? { email: dto.email || null } : {}),
          ...(dto.address !== undefined ? { address: dto.address || null } : {}),
          version: { increment: 1 },
          updatedBy: actor.id,
        },
      });

      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'UPDATE',
          entityType: 'Company',
          entityId: id,
          beforeJson: existing,
          afterJson: updated,
          ipAddress: req.ip,
          requestId: req.requestId,
        },
        tx,
      );
      return updated;
    });
  }

  async toggleActive(
    id: string,
    version: number,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.company.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundException({ code: 'COMPANY_NOT_FOUND', message: 'ไม่พบข้อมูลบริษัท' });
      }
      if (existing.version !== version) {
        throw new ConflictException({
          code: 'OPTIMISTIC_LOCK_CONFLICT',
          message: 'ข้อมูลบริษัทถูกแก้ไขโดยผู้ใช้อื่นแล้ว',
        });
      }
      const updated = await tx.company.update({
        where: { id },
        data: { isActive: !existing.isActive, version: { increment: 1 }, updatedBy: actor.id },
      });
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: updated.isActive ? 'REACTIVATE' : 'DEACTIVATE',
          entityType: 'Company',
          entityId: id,
          beforeJson: existing,
          afterJson: updated,
          ipAddress: req.ip,
          requestId: req.requestId,
        },
        tx,
      );
      return updated;
    });
  }
}

@ApiTags('Companies')
@Controller('companies')
@UseGuards(SessionAuthGuard, CsrfGuard, PermissionsGuard)
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Get()
  @RequirePermissions('company.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.companiesService.list(query, user);
  }

  @Get(':id')
  @RequirePermissions('company.read')
  getById(@Param('id') id: string) {
    return this.companiesService.getById(id);
  }

  @Post()
  @RequirePermissions('company.create')
  create(
    @Body(new ZodValidationPipe(createCompanySchema)) body: ReturnType<typeof createCompanySchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.companiesService.create(body, user, req);
  }

  @Patch(':id')
  @RequirePermissions('company.update')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateCompanySchema)) body: ReturnType<typeof updateCompanySchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.companiesService.update(id, body, user, req);
  }

  @Patch(':id/deactivate')
  @RequirePermissions('company.deactivate')
  deactivate(
    @Param('id') id: string,
    @Body('version') version: number,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.companiesService.toggleActive(id, Number(version), user, req);
  }
}

@Module({
  controllers: [CompaniesController],
  providers: [CompaniesService],
  exports: [CompaniesService],
})
export class CompaniesModule {}
