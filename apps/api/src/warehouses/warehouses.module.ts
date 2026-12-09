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
  createWarehouseSchema,
  paginationQuerySchema,
  updateWarehouseSchema,
} from '@smartwater/validation';
import { PrismaService } from '../prisma/prisma.module';
import { AuditService } from '../audit/audit.service';
import { CurrentUser, RequirePermissions } from '../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CsrfGuard, PermissionsGuard, SessionAuthGuard } from '../rbac/rbac.guards';
import { BranchScopeService } from '../rbac/branch-scope.service';

@Injectable()
export class WarehousesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly branchScope: BranchScopeService,
  ) {}

  async list(rawQuery: Record<string, unknown>, user: AuthenticatedUser) {
    const query = paginationQuerySchema.parse(rawQuery);
    const allowedBranches = this.branchScope.getAllowedBranchFilter(user);
    const warehouseType =
      typeof rawQuery.warehouseType === 'string' && rawQuery.warehouseType ? rawQuery.warehouseType : undefined;

    const where = {
      ...(user.effectiveDataScope === 'ALL_COMPANIES' ? {} : { companyId: user.companyId }),
      ...(allowedBranches !== null ? { branchId: { in: allowedBranches } } : {}),
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(warehouseType ? { warehouseType: warehouseType as never } : {}),
      ...(query.search
        ? {
            OR: [
              { code: { contains: query.search } },
              { nameTh: { contains: query.search } },
              { nameEn: { contains: query.search } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.warehouse.count({ where }),
      this.prisma.warehouse.findMany({
        where,
        include: { branch: { select: { id: true, code: true, nameTh: true } } },
        orderBy: { createdAt: query.sortOrder },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return { items, meta: buildPaginationMeta(total, query.page, query.limit) };
  }

  async create(
    dto: ReturnType<typeof createWarehouseSchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    await this.branchScope.assertBranchAccess(actor, dto.branchId, {
      entityType: 'Warehouse',
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.warehouse.create({
        data: {
          companyId: dto.companyId ?? actor.companyId,
          branchId: dto.branchId,
          code: dto.code,
          nameTh: dto.nameTh,
          nameEn: dto.nameEn,
          warehouseType: dto.warehouseType,
          createdBy: actor.id,
          updatedBy: actor.id,
        },
        include: { branch: { select: { id: true, code: true, nameTh: true } } },
      });

      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'CREATE',
          entityType: 'Warehouse',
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
    dto: ReturnType<typeof updateWarehouseSchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    const existing = await this.prisma.warehouse.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({ code: 'WAREHOUSE_NOT_FOUND', message: 'ไม่พบข้อมูลคลังสินค้า' });
    }
    await this.branchScope.assertBranchAccess(actor, existing.branchId, {
      entityType: 'Warehouse',
      entityId: id,
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    return this.prisma.$transaction(async (tx) => {
      if (existing.version !== dto.version) {
        throw new ConflictException({
          code: 'OPTIMISTIC_LOCK_CONFLICT',
          message: 'ข้อมูลคลังสินค้าถูกแก้ไขโดยผู้ใช้อื่นแล้ว กรุณารีเฟรชและลองใหม่',
        });
      }
      const updated = await tx.warehouse.update({
        where: { id },
        data: {
          ...(dto.branchId !== undefined ? { branchId: dto.branchId } : {}),
          ...(dto.code !== undefined ? { code: dto.code } : {}),
          ...(dto.nameTh !== undefined ? { nameTh: dto.nameTh } : {}),
          ...(dto.nameEn !== undefined ? { nameEn: dto.nameEn } : {}),
          ...(dto.warehouseType !== undefined ? { warehouseType: dto.warehouseType } : {}),
          version: { increment: 1 },
          updatedBy: actor.id,
        },
        include: { branch: { select: { id: true, code: true, nameTh: true } } },
      });
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'UPDATE',
          entityType: 'Warehouse',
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
    const existing = await this.prisma.warehouse.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({ code: 'WAREHOUSE_NOT_FOUND', message: 'ไม่พบข้อมูลคลังสินค้า' });
    }
    await this.branchScope.assertBranchAccess(actor, existing.branchId, {
      entityType: 'Warehouse',
      entityId: id,
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    return this.prisma.$transaction(async (tx) => {
      if (existing.version !== version) {
        throw new ConflictException({ code: 'OPTIMISTIC_LOCK_CONFLICT', message: 'ข้อมูลถูกแก้ไขโดยผู้ใช้อื่นแล้ว' });
      }
      const updated = await tx.warehouse.update({
        where: { id },
        data: { isActive: !existing.isActive, version: { increment: 1 }, updatedBy: actor.id },
      });
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: updated.isActive ? 'REACTIVATE' : 'DEACTIVATE',
          entityType: 'Warehouse',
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

@ApiTags('Warehouses')
@Controller('warehouses')
@UseGuards(SessionAuthGuard, CsrfGuard, PermissionsGuard)
export class WarehousesController {
  constructor(private readonly warehousesService: WarehousesService) {}

  @Get()
  @RequirePermissions('warehouse.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.warehousesService.list(query, user);
  }

  @Post()
  @RequirePermissions('warehouse.create')
  create(
    @Body(new ZodValidationPipe(createWarehouseSchema)) body: ReturnType<typeof createWarehouseSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.warehousesService.create(body, user, req);
  }

  @Patch(':id')
  @RequirePermissions('warehouse.update')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateWarehouseSchema)) body: ReturnType<typeof updateWarehouseSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.warehousesService.update(id, body, user, req);
  }

  @Patch(':id/deactivate')
  @RequirePermissions('warehouse.deactivate')
  deactivate(
    @Param('id') id: string,
    @Body('version') version: number,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.warehousesService.toggleActive(id, Number(version), user, req);
  }
}

@Module({
  controllers: [WarehousesController],
  providers: [WarehousesService],
  exports: [WarehousesService],
})
export class WarehousesModule {}
