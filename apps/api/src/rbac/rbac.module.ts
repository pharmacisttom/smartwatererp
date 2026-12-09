import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Global,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import type { AuthenticatedUser } from '@smartwater/types';
import { buildPaginationMeta } from '@smartwater/utils';
import {
  createRoleSchema,
  paginationQuerySchema,
  updateRolePermissionsSchema,
  updateRoleSchema,
} from '@smartwater/validation';
import { PrismaService } from '../prisma/prisma.module';
import { AuditService } from '../audit/audit.module';
import { CurrentUser, RequirePermissions } from '../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CsrfGuard, PermissionsGuard, SessionAuthGuard } from './rbac.guards';
import { BranchScopeService } from './branch-scope.service';

@Injectable()
export class RbacService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async listPermissions() {
    return this.prisma.permission.findMany({
      orderBy: [{ module: 'asc' }, { page: 'asc' }, { action: 'asc' }],
    });
  }

  async listRoles(rawQuery: unknown) {
    const query = paginationQuerySchema.parse(rawQuery);
    const where = {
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

    const [total, roles] = await Promise.all([
      this.prisma.role.count({ where }),
      this.prisma.role.findMany({
        where,
        include: {
          permissions: { include: { permission: true } },
          _count: { select: { users: true } },
        },
        orderBy: { createdAt: query.sortOrder },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return {
      items: roles.map((r) => ({
        ...r,
        permissionCodes: r.permissions.map((rp) => rp.permission.code),
        userCount: r._count.users,
      })),
      meta: buildPaginationMeta(total, query.page, query.limit),
    };
  }

  async getRole(id: string) {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: {
        permissions: { include: { permission: true } },
        _count: { select: { users: true } },
      },
    });
    if (!role) {
      throw new NotFoundException({ code: 'ROLE_NOT_FOUND', message: 'ไม่พบบทบาทที่ระบุ' });
    }
    return {
      ...role,
      permissionCodes: role.permissions.map((rp) => rp.permission.code),
      userCount: role._count.users,
    };
  }

  async createRole(dto: ReturnType<typeof createRoleSchema.parse>, actor: AuthenticatedUser, req: Request & { requestId?: string }) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.role.create({
        data: {
          code: dto.code,
          nameTh: dto.nameTh,
          nameEn: dto.nameEn,
          description: dto.description ?? null,
          dataScope: dto.dataScope,
          createdBy: actor.id,
          updatedBy: actor.id,
        },
      });
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'CREATE',
          entityType: 'Role',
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

  async updateRole(
    id: string,
    dto: ReturnType<typeof updateRoleSchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.role.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundException({ code: 'ROLE_NOT_FOUND', message: 'ไม่พบบทบาทที่ระบุ' });
      }
      if (existing.version !== dto.version) {
        throw new ConflictException({
          code: 'OPTIMISTIC_LOCK_CONFLICT',
          message: 'ข้อมูลถูกแก้ไขโดยผู้ใช้อื่นแล้ว กรุณารีเฟรชและลองใหม่',
        });
      }

      const updated = await tx.role.update({
        where: { id },
        data: {
          ...(dto.nameTh !== undefined ? { nameTh: dto.nameTh } : {}),
          ...(dto.nameEn !== undefined ? { nameEn: dto.nameEn } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          ...(dto.dataScope !== undefined ? { dataScope: dto.dataScope } : {}),
          version: { increment: 1 },
          updatedBy: actor.id,
        },
      });

      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'UPDATE',
          entityType: 'Role',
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

  async deactivateRole(id: string, version: number, actor: AuthenticatedUser, req: Request & { requestId?: string }) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.role.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundException({ code: 'ROLE_NOT_FOUND', message: 'ไม่พบบทบาทที่ระบุ' });
      }
      if (existing.code === 'SYSTEM_ADMIN' || existing.isSystem) {
        throw new BadRequestException({
          code: 'SYSTEM_ROLE_PROTECTED',
          message: 'ไม่สามารถปิดใช้งานบทบาทผู้ดูแลระบบหลักได้',
        });
      }
      if (existing.version !== version) {
        throw new ConflictException({
          code: 'OPTIMISTIC_LOCK_CONFLICT',
          message: 'ข้อมูลถูกแก้ไขโดยผู้ใช้อื่นแล้ว',
        });
      }

      const updated = await tx.role.update({
        where: { id },
        data: { isActive: !existing.isActive, version: { increment: 1 }, updatedBy: actor.id },
      });

      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: updated.isActive ? 'REACTIVATE' : 'DEACTIVATE',
          entityType: 'Role',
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

  async updateRolePermissions(
    id: string,
    dto: ReturnType<typeof updateRolePermissionsSchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.role.findUnique({
        where: { id },
        include: { permissions: { include: { permission: true } } },
      });
      if (!existing) {
        throw new NotFoundException({ code: 'ROLE_NOT_FOUND', message: 'ไม่พบบทบาทที่ระบุ' });
      }
      if (existing.version !== dto.version) {
        throw new ConflictException({
          code: 'OPTIMISTIC_LOCK_CONFLICT',
          message: 'ข้อมูลบทบาทถูกแก้ไขโดยผู้ใช้อื่นแล้ว',
        });
      }

      const perms = await tx.permission.findMany({
        where: { code: { in: dto.permissionCodes } },
      });
      const beforeCodes = existing.permissions.map((rp) => rp.permission.code);

      await tx.rolePermission.deleteMany({ where: { roleId: id } });
      if (perms.length > 0) {
        await tx.rolePermission.createMany({
          data: perms.map((p) => ({ roleId: id, permissionId: p.id })),
        });
      }

      const updated = await tx.role.update({
        where: { id },
        data: { version: { increment: 1 }, updatedBy: actor.id },
      });

      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'UPDATE_PERMISSIONS',
          entityType: 'Role',
          entityId: id,
          beforeJson: { permissionCodes: beforeCodes },
          afterJson: { permissionCodes: dto.permissionCodes },
          ipAddress: req.ip,
          requestId: req.requestId,
        },
        tx,
      );

      return { ...updated, permissionCodes: dto.permissionCodes };
    });

    await this.auditService.recordSecurity({
      userId: actor.id,
      email: actor.email,
      eventType: 'ROLE_PERMISSIONS_CHANGED',
      severity: 'INFO',
      detail: `Updated permissions for role ${id}: ${dto.permissionCodes.length} permissions granted`,
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    return result;
  }
}

@ApiTags('RBAC')
@Controller()
@UseGuards(SessionAuthGuard, CsrfGuard, PermissionsGuard)
export class RbacController {
  constructor(private readonly rbacService: RbacService) {}

  @Get('permissions')
  @RequirePermissions('role.read')
  listPermissions() {
    return this.rbacService.listPermissions();
  }

  @Get('roles')
  @RequirePermissions('role.read')
  listRoles(@Query() query: Record<string, unknown>) {
    return this.rbacService.listRoles(query);
  }

  @Get('roles/:id')
  @RequirePermissions('role.read')
  getRole(@Param('id') id: string) {
    return this.rbacService.getRole(id);
  }

  @Post('roles')
  @RequirePermissions('role.create')
  createRole(
    @Body(new ZodValidationPipe(createRoleSchema)) body: ReturnType<typeof createRoleSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.rbacService.createRole(body, user, req);
  }

  @Patch('roles/:id')
  @RequirePermissions('role.update')
  updateRole(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateRoleSchema)) body: ReturnType<typeof updateRoleSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.rbacService.updateRole(id, body, user, req);
  }

  @Patch('roles/:id/deactivate')
  @RequirePermissions('role.deactivate')
  deactivateRole(
    @Param('id') id: string,
    @Body('version') version: number,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.rbacService.deactivateRole(id, Number(version), user, req);
  }

  @Put('roles/:id/permissions')
  @RequirePermissions('role.permissions.update')
  updatePermissions(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateRolePermissionsSchema))
    body: ReturnType<typeof updateRolePermissionsSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.rbacService.updateRolePermissions(id, body, user, req);
  }
}

@Global()
@Module({
  controllers: [RbacController],
  providers: [RbacService, SessionAuthGuard, CsrfGuard, PermissionsGuard, BranchScopeService],
  exports: [RbacService, SessionAuthGuard, CsrfGuard, PermissionsGuard, BranchScopeService],
})
export class RbacModule {}
