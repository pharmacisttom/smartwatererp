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
  createDepartmentSchema,
  createFactorySchema,
  paginationQuerySchema,
  updateDepartmentSchema,
  updateFactorySchema,
} from '@smartwater/validation';
import { PrismaService } from '../prisma/prisma.module';
import { AuditService } from '../audit/audit.service';
import { CurrentUser, RequirePermissions } from '../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CsrfGuard, PermissionsGuard, SessionAuthGuard } from '../rbac/rbac.guards';
import { BranchScopeService } from '../rbac/branch-scope.service';

@Injectable()
export class OrganizationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly branchScope: BranchScopeService,
  ) {}

  async listFactories(rawQuery: unknown, user: AuthenticatedUser) {
    const query = paginationQuerySchema.parse(rawQuery);
    const allowedBranches = this.branchScope.getAllowedBranchFilter(user);
    const where = {
      ...(user.effectiveDataScope === 'ALL_COMPANIES' ? {} : { companyId: user.companyId }),
      ...(allowedBranches !== null ? { branchId: { in: allowedBranches } } : {}),
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(query.search
        ? {
            OR: [
              { code: { contains: query.search } },
              { nameTh: { contains: query.search } },
              { nameEn: { contains: query.search } },
              { fdaLicenseNo: { contains: query.search } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.factory.count({ where }),
      this.prisma.factory.findMany({
        where,
        include: {
          branch: { select: { id: true, code: true, nameTh: true } },
          company: { select: { id: true, code: true, nameTh: true } },
        },
        orderBy: { createdAt: query.sortOrder },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return { items, meta: buildPaginationMeta(total, query.page, query.limit) };
  }

  async createFactory(
    dto: ReturnType<typeof createFactorySchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    await this.branchScope.assertBranchAccess(actor, dto.branchId, {
      entityType: 'Factory',
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.factory.create({
        data: {
          companyId: dto.companyId ?? actor.companyId,
          branchId: dto.branchId,
          code: dto.code,
          nameTh: dto.nameTh,
          nameEn: dto.nameEn,
          fdaLicenseNo: dto.fdaLicenseNo || null,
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
          entityType: 'Factory',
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

  async updateFactory(
    id: string,
    dto: ReturnType<typeof updateFactorySchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    const existing = await this.prisma.factory.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({ code: 'FACTORY_NOT_FOUND', message: 'ไม่พบข้อมูลโรงงาน' });
    }
    await this.branchScope.assertBranchAccess(actor, existing.branchId, {
      entityType: 'Factory',
      entityId: id,
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    return this.prisma.$transaction(async (tx) => {
      if (existing.version !== dto.version) {
        throw new ConflictException({
          code: 'OPTIMISTIC_LOCK_CONFLICT',
          message: 'ข้อมูลโรงงานถูกแก้ไขโดยผู้ใช้อื่นแล้ว กรุณารีเฟรชและลองใหม่',
        });
      }

      const updated = await tx.factory.update({
        where: { id },
        data: {
          ...(dto.branchId !== undefined ? { branchId: dto.branchId } : {}),
          ...(dto.code !== undefined ? { code: dto.code } : {}),
          ...(dto.nameTh !== undefined ? { nameTh: dto.nameTh } : {}),
          ...(dto.nameEn !== undefined ? { nameEn: dto.nameEn } : {}),
          ...(dto.fdaLicenseNo !== undefined ? { fdaLicenseNo: dto.fdaLicenseNo || null } : {}),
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
          entityType: 'Factory',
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

  async toggleFactoryActive(
    id: string,
    version: number,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    const existing = await this.prisma.factory.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({ code: 'FACTORY_NOT_FOUND', message: 'ไม่พบข้อมูลโรงงาน' });
    }
    await this.branchScope.assertBranchAccess(actor, existing.branchId, {
      entityType: 'Factory',
      entityId: id,
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    return this.prisma.$transaction(async (tx) => {
      if (existing.version !== version) {
        throw new ConflictException({ code: 'OPTIMISTIC_LOCK_CONFLICT', message: 'ข้อมูลถูกแก้ไขโดยผู้ใช้อื่นแล้ว' });
      }
      const updated = await tx.factory.update({
        where: { id },
        data: { isActive: !existing.isActive, version: { increment: 1 }, updatedBy: actor.id },
      });
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: updated.isActive ? 'REACTIVATE' : 'DEACTIVATE',
          entityType: 'Factory',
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

  async listDepartments(rawQuery: unknown, user: AuthenticatedUser) {
    const query = paginationQuerySchema.parse(rawQuery);
    const where = {
      ...(user.effectiveDataScope === 'ALL_COMPANIES' ? {} : { companyId: user.companyId }),
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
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
      this.prisma.department.count({ where }),
      this.prisma.department.findMany({
        where,
        orderBy: { createdAt: query.sortOrder },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return { items, meta: buildPaginationMeta(total, query.page, query.limit) };
  }

  async createDepartment(
    dto: ReturnType<typeof createDepartmentSchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.department.create({
        data: {
          companyId: dto.companyId ?? actor.companyId,
          code: dto.code,
          nameTh: dto.nameTh,
          nameEn: dto.nameEn,
          createdBy: actor.id,
          updatedBy: actor.id,
        },
      });
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'CREATE',
          entityType: 'Department',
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

  async updateDepartment(
    id: string,
    dto: ReturnType<typeof updateDepartmentSchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.department.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundException({ code: 'DEPARTMENT_NOT_FOUND', message: 'ไม่พบข้อมูลแผนก' });
      }
      if (existing.version !== dto.version) {
        throw new ConflictException({ code: 'OPTIMISTIC_LOCK_CONFLICT', message: 'ข้อมูลถูกแก้ไขโดยผู้ใช้อื่นแล้ว' });
      }
      const updated = await tx.department.update({
        where: { id },
        data: {
          ...(dto.code !== undefined ? { code: dto.code } : {}),
          ...(dto.nameTh !== undefined ? { nameTh: dto.nameTh } : {}),
          ...(dto.nameEn !== undefined ? { nameEn: dto.nameEn } : {}),
          version: { increment: 1 },
          updatedBy: actor.id,
        },
      });
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'UPDATE',
          entityType: 'Department',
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

  async toggleDepartmentActive(
    id: string,
    version: number,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.department.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundException({ code: 'DEPARTMENT_NOT_FOUND', message: 'ไม่พบข้อมูลแผนก' });
      }
      if (existing.version !== version) {
        throw new ConflictException({ code: 'OPTIMISTIC_LOCK_CONFLICT', message: 'ข้อมูลถูกแก้ไขโดยผู้ใช้อื่นแล้ว' });
      }
      const updated = await tx.department.update({
        where: { id },
        data: { isActive: !existing.isActive, version: { increment: 1 }, updatedBy: actor.id },
      });
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: updated.isActive ? 'REACTIVATE' : 'DEACTIVATE',
          entityType: 'Department',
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

@ApiTags('Organization')
@Controller()
@UseGuards(SessionAuthGuard, CsrfGuard, PermissionsGuard)
export class OrganizationController {
  constructor(private readonly orgService: OrganizationService) {}

  @Get('factories')
  @RequirePermissions('factory.read')
  listFactories(@Query() query: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.orgService.listFactories(query, user);
  }

  @Post('factories')
  @RequirePermissions('factory.create')
  createFactory(
    @Body(new ZodValidationPipe(createFactorySchema)) body: ReturnType<typeof createFactorySchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.orgService.createFactory(body, user, req);
  }

  @Patch('factories/:id')
  @RequirePermissions('factory.update')
  updateFactory(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateFactorySchema)) body: ReturnType<typeof updateFactorySchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.orgService.updateFactory(id, body, user, req);
  }

  @Patch('factories/:id/deactivate')
  @RequirePermissions('factory.deactivate')
  deactivateFactory(
    @Param('id') id: string,
    @Body('version') version: number,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.orgService.toggleFactoryActive(id, Number(version), user, req);
  }

  @Get('departments')
  @RequirePermissions('department.read')
  listDepartments(@Query() query: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.orgService.listDepartments(query, user);
  }

  @Post('departments')
  @RequirePermissions('department.create')
  createDepartment(
    @Body(new ZodValidationPipe(createDepartmentSchema)) body: ReturnType<typeof createDepartmentSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.orgService.createDepartment(body, user, req);
  }

  @Patch('departments/:id')
  @RequirePermissions('department.update')
  updateDepartment(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateDepartmentSchema)) body: ReturnType<typeof updateDepartmentSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.orgService.updateDepartment(id, body, user, req);
  }

  @Patch('departments/:id/deactivate')
  @RequirePermissions('department.deactivate')
  deactivateDepartment(
    @Param('id') id: string,
    @Body('version') version: number,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.orgService.toggleDepartmentActive(id, Number(version), user, req);
  }
}

@Module({
  controllers: [OrganizationController],
  providers: [OrganizationService],
  exports: [OrganizationService],
})
export class OrganizationModule {}
