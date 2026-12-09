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
import {
  createSupplierSchema,
  paginationQuerySchema,
  updateSupplierSchema,
} from '@smartwater/validation';
import { PrismaService } from '../prisma/prisma.module';
import { AuditService } from '../audit/audit.service';
import { CurrentUser, RequirePermissions } from '../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CsrfGuard, PermissionsGuard, SessionAuthGuard } from '../rbac/rbac.guards';

@Injectable()
export class SuppliersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async list(rawQuery: Record<string, unknown>, user: AuthenticatedUser) {
    const query = paginationQuerySchema.parse(rawQuery);
    const supplierType =
      typeof rawQuery.supplierType === 'string' && rawQuery.supplierType ? rawQuery.supplierType : undefined;

    const where = {
      ...(user.effectiveDataScope === 'ALL_COMPANIES' ? {} : { companyId: user.companyId }),
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(supplierType ? { supplierType: supplierType as never } : {}),
      ...(query.search
        ? {
            OR: [
              { code: { contains: query.search } },
              { nameTh: { contains: query.search } },
              { nameEn: { contains: query.search } },
              { phone: { contains: query.search } },
              { taxId: { contains: query.search } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.supplier.count({ where }),
      this.prisma.supplier.findMany({
        where,
        orderBy: { createdAt: query.sortOrder },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return { items, meta: buildPaginationMeta(total, query.page, query.limit) };
  }

  async create(
    dto: ReturnType<typeof createSupplierSchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.supplier.create({
        data: {
          companyId: dto.companyId ?? actor.companyId,
          code: dto.code,
          nameTh: dto.nameTh,
          nameEn: dto.nameEn || null,
          supplierType: dto.supplierType,
          taxId: dto.taxId || null,
          phone: dto.phone,
          email: dto.email || null,
          address: dto.address,
          paymentTermDays: dto.paymentTermDays,
          createdBy: actor.id,
          updatedBy: actor.id,
        },
      });
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'CREATE',
          entityType: 'Supplier',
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
    dto: ReturnType<typeof updateSupplierSchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.supplier.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundException({ code: 'SUPPLIER_NOT_FOUND', message: 'ไม่พบข้อมูลผู้จำหน่าย' });
      }
      if (existing.version !== dto.version) {
        throw new ConflictException({
          code: 'OPTIMISTIC_LOCK_CONFLICT',
          message: 'ข้อมูลผู้จำหน่ายถูกแก้ไขโดยผู้ใช้อื่นแล้ว กรุณารีเฟรชและลองใหม่',
        });
      }

      const updated = await tx.supplier.update({
        where: { id },
        data: {
          ...(dto.code !== undefined ? { code: dto.code } : {}),
          ...(dto.nameTh !== undefined ? { nameTh: dto.nameTh } : {}),
          ...(dto.nameEn !== undefined ? { nameEn: dto.nameEn || null } : {}),
          ...(dto.supplierType !== undefined ? { supplierType: dto.supplierType } : {}),
          ...(dto.taxId !== undefined ? { taxId: dto.taxId || null } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
          ...(dto.email !== undefined ? { email: dto.email || null } : {}),
          ...(dto.address !== undefined ? { address: dto.address } : {}),
          ...(dto.paymentTermDays !== undefined ? { paymentTermDays: dto.paymentTermDays } : {}),
          version: { increment: 1 },
          updatedBy: actor.id,
        },
      });
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'UPDATE',
          entityType: 'Supplier',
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
      const existing = await tx.supplier.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundException({ code: 'SUPPLIER_NOT_FOUND', message: 'ไม่พบข้อมูลผู้จำหน่าย' });
      }
      if (existing.version !== version) {
        throw new ConflictException({ code: 'OPTIMISTIC_LOCK_CONFLICT', message: 'ข้อมูลถูกแก้ไขโดยผู้ใช้อื่นแล้ว' });
      }
      const updated = await tx.supplier.update({
        where: { id },
        data: { isActive: !existing.isActive, version: { increment: 1 }, updatedBy: actor.id },
      });
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: updated.isActive ? 'REACTIVATE' : 'DEACTIVATE',
          entityType: 'Supplier',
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

@ApiTags('Suppliers')
@Controller('suppliers')
@UseGuards(SessionAuthGuard, CsrfGuard, PermissionsGuard)
export class SuppliersController {
  constructor(private readonly suppliersService: SuppliersService) {}

  @Get()
  @RequirePermissions('supplier.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.suppliersService.list(query, user);
  }

  @Post()
  @RequirePermissions('supplier.create')
  create(
    @Body(new ZodValidationPipe(createSupplierSchema)) body: ReturnType<typeof createSupplierSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.suppliersService.create(body, user, req);
  }

  @Patch(':id')
  @RequirePermissions('supplier.update')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateSupplierSchema)) body: ReturnType<typeof updateSupplierSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.suppliersService.update(id, body, user, req);
  }

  @Patch(':id/deactivate')
  @RequirePermissions('supplier.deactivate')
  deactivate(
    @Param('id') id: string,
    @Body('version') version: number,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.suppliersService.toggleActive(id, Number(version), user, req);
  }
}

@Module({
  controllers: [SuppliersController],
  providers: [SuppliersService],
  exports: [SuppliersService],
})
export class SuppliersModule {}
