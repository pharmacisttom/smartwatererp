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
import { createBranchSchema, paginationQuerySchema, updateBranchSchema } from '@smartwater/validation';
import { PrismaService } from '../prisma/prisma.module';
import { AuditService } from '../audit/audit.module';
import { CurrentUser, RequirePermissions } from '../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CsrfGuard, PermissionsGuard, SessionAuthGuard } from '../rbac/rbac.guards';
import { BranchScopeService } from '../rbac/branch-scope.service';

@Injectable()
export class BranchesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly branchScope: BranchScopeService,
  ) {}

  async list(rawQuery: unknown, user: AuthenticatedUser) {
    const query = paginationQuerySchema.parse(rawQuery);
    const allowedBranches = this.branchScope.getAllowedBranchFilter(user);
    const where = {
      ...(user.effectiveDataScope === 'ALL_COMPANIES' ? {} : { companyId: user.companyId }),
      ...(allowedBranches !== null ? { id: { in: allowedBranches } } : {}),
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(query.search
        ? {
            OR: [
              { code: { contains: query.search } },
              { nameTh: { contains: query.search } },
              { nameEn: { contains: query.search } },
              { province: { contains: query.search } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.branch.count({ where }),
      this.prisma.branch.findMany({
        where,
        include: { company: { select: { id: true, code: true, nameTh: true } } },
        orderBy: { createdAt: query.sortOrder },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return { items, meta: buildPaginationMeta(total, query.page, query.limit) };
  }

  async getById(id: string, user: AuthenticatedUser, req: Request & { requestId?: string }) {
    const branch = await this.prisma.branch.findUnique({
      where: { id },
      include: { company: { select: { id: true, code: true, nameTh: true } } },
    });
    if (!branch) {
      throw new NotFoundException({ code: 'BRANCH_NOT_FOUND', message: 'ไม่พบข้อมูลสาขา' });
    }
    await this.branchScope.assertBranchAccess(user, branch.id, {
      entityType: 'Branch',
      entityId: branch.id,
      ipAddress: req.ip,
      requestId: req.requestId,
    });
    return branch;
  }

  async create(
    dto: ReturnType<typeof createBranchSchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.branch.create({
        data: {
          companyId: dto.companyId,
          code: dto.code,
          branchNo: dto.branchNo,
          nameTh: dto.nameTh,
          nameEn: dto.nameEn,
          isHeadOffice: dto.isHeadOffice,
          province: dto.province || null,
          phone: dto.phone || null,
          address: dto.address || null,
          createdBy: actor.id,
          updatedBy: actor.id,
        },
        include: { company: { select: { id: true, code: true, nameTh: true } } },
      });

      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'CREATE',
          entityType: 'Branch',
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
    dto: ReturnType<typeof updateBranchSchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.branch.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundException({ code: 'BRANCH_NOT_FOUND', message: 'ไม่พบข้อมูลสาขา' });
      }
      await this.branchScope.assertBranchAccess(actor, existing.id, {
        entityType: 'Branch',
        entityId: id,
        ipAddress: req.ip,
        requestId: req.requestId,
      });
      if (existing.version !== dto.version) {
        throw new ConflictException({
          code: 'OPTIMISTIC_LOCK_CONFLICT',
          message: 'ข้อมูลสาขาถูกแก้ไขโดยผู้ใช้อื่นแล้ว กรุณารีเฟรชและลองใหม่',
        });
      }

      const updated = await tx.branch.update({
        where: { id },
        data: {
          ...(dto.code !== undefined ? { code: dto.code } : {}),
          ...(dto.branchNo !== undefined ? { branchNo: dto.branchNo } : {}),
          ...(dto.nameTh !== undefined ? { nameTh: dto.nameTh } : {}),
          ...(dto.nameEn !== undefined ? { nameEn: dto.nameEn } : {}),
          ...(dto.isHeadOffice !== undefined ? { isHeadOffice: dto.isHeadOffice } : {}),
          ...(dto.province !== undefined ? { province: dto.province || null } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone || null } : {}),
          ...(dto.address !== undefined ? { address: dto.address || null } : {}),
          version: { increment: 1 },
          updatedBy: actor.id,
        },
        include: { company: { select: { id: true, code: true, nameTh: true } } },
      });

      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'UPDATE',
          entityType: 'Branch',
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
      const existing = await tx.branch.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundException({ code: 'BRANCH_NOT_FOUND', message: 'ไม่พบข้อมูลสาขา' });
      }
      await this.branchScope.assertBranchAccess(actor, existing.id, {
        entityType: 'Branch',
        entityId: id,
        ipAddress: req.ip,
        requestId: req.requestId,
      });
      if (existing.version !== version) {
        throw new ConflictException({
          code: 'OPTIMISTIC_LOCK_CONFLICT',
          message: 'ข้อมูลสาขาถูกแก้ไขโดยผู้ใช้อื่นแล้ว',
        });
      }
      const updated = await tx.branch.update({
        where: { id },
        data: { isActive: !existing.isActive, version: { increment: 1 }, updatedBy: actor.id },
      });
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: updated.isActive ? 'REACTIVATE' : 'DEACTIVATE',
          entityType: 'Branch',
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

@ApiTags('Branches')
@Controller('branches')
@UseGuards(SessionAuthGuard, CsrfGuard, PermissionsGuard)
export class BranchesController {
  constructor(private readonly branchesService: BranchesService) {}

  @Get()
  @RequirePermissions('branch.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.branchesService.list(query, user);
  }

  @Get(':id')
  @RequirePermissions('branch.read')
  getById(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.branchesService.getById(id, user, req);
  }

  @Post()
  @RequirePermissions('branch.create')
  create(
    @Body(new ZodValidationPipe(createBranchSchema)) body: ReturnType<typeof createBranchSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.branchesService.create(body, user, req);
  }

  @Patch(':id')
  @RequirePermissions('branch.update')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateBranchSchema)) body: ReturnType<typeof updateBranchSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.branchesService.update(id, body, user, req);
  }

  @Patch(':id/deactivate')
  @RequirePermissions('branch.deactivate')
  deactivate(
    @Param('id') id: string,
    @Body('version') version: number,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.branchesService.toggleActive(id, Number(version), user, req);
  }
}

@Module({
  controllers: [BranchesController],
  providers: [BranchesService],
  exports: [BranchesService],
})
export class BranchesModule {}
