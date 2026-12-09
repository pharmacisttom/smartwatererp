import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { SMARTWATER_CONSTANTS } from '@smartwater/config';
import type { AuthenticatedUser, DataScope, PermissionCode } from '@smartwater/types';
import { PrismaService } from '../prisma/prisma.module';
import { AuditService } from '../audit/audit.service';
import { IS_PUBLIC_KEY, PERMISSIONS_KEY, SKIP_CSRF_KEY } from '../common/decorators/auth.decorators';

const SCOPE_PRIORITY: Record<DataScope, number> = {
  OWN_ONLY: 1,
  ASSIGNED_BRANCHES: 2,
  COMPANY: 3,
  ALL_COMPANIES: 4,
};

export function hashSessionToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export function resolveEffectiveScope(scopes: DataScope[]): DataScope {
  if (scopes.length === 0) return 'OWN_ONLY';
  let best: DataScope = 'OWN_ONLY';
  for (const s of scopes) {
    if (SCOPE_PRIORITY[s] > SCOPE_PRIORITY[best]) {
      best = s;
    }
  }
  return best;
}

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const rawToken = request.cookies?.[SMARTWATER_CONSTANTS.SESSION_COOKIE_NAME] as string | undefined;
    if (!rawToken) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'กรุณาเข้าสู่ระบบก่อนใช้งาน',
      });
    }

    const tokenHash = hashSessionToken(rawToken);
    const session = await this.prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            company: true,
            branchScopes: true,
            roles: {
              include: {
                role: {
                  include: {
                    permissions: {
                      include: { permission: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt.getTime() <= Date.now() ||
      !session.user.isActive
    ) {
      throw new UnauthorizedException({
        code: 'SESSION_EXPIRED',
        message: 'เซสชันหมดอายุหรือไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่',
      });
    }

    const activeRoles = session.user.roles
      .map((ur) => ur.role)
      .filter((r) => r.isActive);

    const permissionSet = new Set<PermissionCode>();
    for (const role of activeRoles) {
      for (const rp of role.permissions) {
        permissionSet.add(rp.permission.code as PermissionCode);
      }
    }

    const authenticatedUser: AuthenticatedUser = {
      id: session.user.id,
      email: session.user.email,
      fullName: session.user.fullName,
      userType: session.user.userType,
      companyId: session.user.companyId,
      companyName: session.user.company.nameTh,
      roles: activeRoles.map((r) => ({
        id: r.id,
        code: r.code,
        nameTh: r.nameTh,
        nameEn: r.nameEn,
        dataScope: r.dataScope,
      })),
      effectiveDataScope: resolveEffectiveScope(activeRoles.map((r) => r.dataScope)),
      permissions: Array.from(permissionSet),
      allowedBranchIds: session.user.branchScopes.map((bs) => bs.branchId),
      csrfToken: session.csrfToken,
    };

    request.user = authenticatedUser;
    return true;
  }
}

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auditService: AuditService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const skipCsrf = this.reflector.getAllAndOverride<boolean>(SKIP_CSRF_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic || skipCsrf) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser; requestId?: string }>();
    const method = request.method.toUpperCase();
    if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      return true;
    }

    const headerToken = request.headers[SMARTWATER_CONSTANTS.CSRF_HEADER_NAME] as string | undefined;
    const expectedToken = request.user?.csrfToken;

    let valid = false;
    if (headerToken && expectedToken) {
      const a = Buffer.from(headerToken, 'utf8');
      const b = Buffer.from(expectedToken, 'utf8');
      if (a.length === b.length) {
        valid = timingSafeEqual(a, b);
      }
    }

    if (!valid) {
      await this.auditService.recordSecurity({
        userId: request.user?.id,
        email: request.user?.email,
        eventType: 'CSRF_VALIDATION_FAILED',
        severity: 'HIGH',
        detail: `Invalid or missing CSRF token on ${method} ${request.url}`,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'],
        requestId: request.requestId,
      });
      throw new ForbiddenException({
        code: 'CSRF_INVALID',
        message: 'CSRF Token ไม่ถูกต้องหรือไม่ครบถ้วน',
      });
    }

    return true;
  }
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auditService: AuditService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<PermissionCode[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser; requestId?: string }>();
    const user = request.user;
    if (!user) {
      throw new UnauthorizedException();
    }

    const hasAll = required.every((perm) => user.permissions.includes(perm));
    if (!hasAll) {
      await this.auditService.recordSecurity({
        userId: user.id,
        email: user.email,
        eventType: 'PERMISSION_DENIED',
        severity: 'WARN',
        detail: `User lacks required permissions [${required.join(', ')}] on ${request.method} ${request.url}`,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'],
        requestId: request.requestId,
      });
      throw new ForbiddenException({
        code: 'FORBIDDEN_PERMISSION',
        message: 'คุณไม่มีสิทธิ์ดำเนินการในรายการนี้',
      });
    }

    return true;
  }
}
