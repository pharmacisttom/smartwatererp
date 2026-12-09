import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Injectable,
  Module,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import * as argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import { SMARTWATER_CONSTANTS } from '@smartwater/config';
import type { AuthenticatedUser } from '@smartwater/types';
import { loginSchema } from '@smartwater/validation';
import { PrismaService } from '../prisma/prisma.module';
import { AuditService } from '../audit/audit.module';
import { CurrentUser, Public, SkipCsrf } from '../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { hashSessionToken, SessionAuthGuard, CsrfGuard } from '../rbac/rbac.guards';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async login(
    dto: ReturnType<typeof loginSchema.parse>,
    req: Request & { requestId?: string },
    res: Response,
  ) {
    const email = dto.email.toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: {
        company: true,
        branchScopes: true,
        roles: {
          include: {
            role: {
              include: { permissions: { include: { permission: true } } },
            },
          },
        },
      },
    });

    if (!user || !user.isActive) {
      await this.auditService.recordSecurity({
        email,
        eventType: 'LOGIN_FAILED',
        severity: 'WARN',
        detail: 'Unknown or inactive user login attempt',
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        requestId: req.requestId,
      });
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
      });
    }

    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      await this.auditService.recordSecurity({
        userId: user.id,
        email: user.email,
        eventType: 'LOGIN_LOCKED',
        severity: 'HIGH',
        detail: 'Attempted login while account is locked',
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        requestId: req.requestId,
      });
      throw new UnauthorizedException({
        code: 'ACCOUNT_LOCKED',
        message: `บัญชีถูกล็อกชั่วคราวเนื่องจากกรอกรหัสผ่านผิดเกินกำหนด กรุณาลองใหม่หลัง ${SMARTWATER_CONSTANTS.LOCKOUT_MINUTES} นาที`,
      });
    }

    const validPassword = await argon2.verify(user.passwordHash, dto.password);
    if (!validPassword) {
      const nextAttempts = user.failedLoginAttempts + 1;
      const shouldLock = nextAttempts >= SMARTWATER_CONSTANTS.MAX_LOGIN_ATTEMPTS;
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: nextAttempts,
          lockedUntil: shouldLock
            ? new Date(Date.now() + SMARTWATER_CONSTANTS.LOCKOUT_MINUTES * 60 * 1000)
            : null,
        },
      });
      await this.auditService.recordSecurity({
        userId: user.id,
        email: user.email,
        eventType: shouldLock ? 'ACCOUNT_LOCKED_BRUTEFORCE' : 'LOGIN_FAILED',
        severity: shouldLock ? 'HIGH' : 'WARN',
        detail: `Invalid password (attempt ${nextAttempts}/${SMARTWATER_CONSTANTS.MAX_LOGIN_ATTEMPTS})`,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        requestId: req.requestId,
      });
      throw new UnauthorizedException({
        code: shouldLock ? 'ACCOUNT_LOCKED' : 'INVALID_CREDENTIALS',
        message: shouldLock
          ? 'บัญชีถูกล็อกชั่วคราวเนื่องจากกรอกรหัสผ่านผิดเกินกำหนด'
          : 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
      });
    }

    const rawSessionToken = randomBytes(32).toString('hex');
    const csrfToken = randomBytes(24).toString('hex');
    const tokenHash = hashSessionToken(rawSessionToken);
    const ttlHours = Number(process.env.SESSION_TTL_HOURS ?? 12);
    const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: 0,
          lockedUntil: null,
          lastLoginAt: new Date(),
        },
      });
      await tx.session.create({
        data: {
          userId: user.id,
          tokenHash,
          csrfToken,
          userAgent: req.headers['user-agent']?.slice(0, 255) ?? null,
          ipAddress: req.ip ?? null,
          expiresAt,
        },
      });
    });

    await this.auditService.recordSecurity({
      userId: user.id,
      email: user.email,
      eventType: 'LOGIN_SUCCESS',
      severity: 'INFO',
      detail: 'User logged in successfully',
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      requestId: req.requestId,
    });

    const isSecureCookie = process.env.COOKIE_SECURE === 'true';
    res.cookie(SMARTWATER_CONSTANTS.SESSION_COOKIE_NAME, rawSessionToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isSecureCookie,
      path: '/',
      expires: expiresAt,
    });
    res.cookie(SMARTWATER_CONSTANTS.CSRF_COOKIE_NAME, csrfToken, {
      httpOnly: false,
      sameSite: 'lax',
      secure: isSecureCookie,
      path: '/',
      expires: expiresAt,
    });

    const activeRoles = user.roles.map((ur) => ur.role).filter((r) => r.isActive);
    const perms = Array.from(
      new Set(activeRoles.flatMap((r) => r.permissions.map((rp) => rp.permission.code))),
    );

    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        userType: user.userType,
        companyId: user.companyId,
        companyName: user.company.nameTh,
        roles: activeRoles.map((r) => ({
          id: r.id,
          code: r.code,
          nameTh: r.nameTh,
          nameEn: r.nameEn,
          dataScope: r.dataScope,
        })),
        permissions: perms,
        allowedBranchIds: user.branchScopes.map((bs) => bs.branchId),
        csrfToken,
      },
    };
  }

  async logout(
    user: AuthenticatedUser,
    req: Request & { requestId?: string },
    res: Response,
  ) {
    const rawToken = req.cookies?.[SMARTWATER_CONSTANTS.SESSION_COOKIE_NAME] as string | undefined;
    if (rawToken) {
      await this.prisma.session.updateMany({
        where: { tokenHash: hashSessionToken(rawToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await this.auditService.recordSecurity({
      userId: user.id,
      email: user.email,
      eventType: 'LOGOUT',
      severity: 'INFO',
      detail: 'User logged out',
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      requestId: req.requestId,
    });

    res.clearCookie(SMARTWATER_CONSTANTS.SESSION_COOKIE_NAME, { path: '/' });
    res.clearCookie(SMARTWATER_CONSTANTS.CSRF_COOKIE_NAME, { path: '/' });
    return { loggedOut: true };
  }
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @Public()
  @SkipCsrf()
  @HttpCode(HttpStatus.OK)
  login(
    @Body(new ZodValidationPipe(loginSchema)) body: ReturnType<typeof loginSchema.parse>,
    @Req() req: Request & { requestId?: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.authService.login(body, req, res);
  }

  @Post('logout')
  @UseGuards(SessionAuthGuard, CsrfGuard)
  @HttpCode(HttpStatus.OK)
  logout(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.authService.logout(user, req, res);
  }

  @Get('me')
  @UseGuards(SessionAuthGuard)
  me(@CurrentUser() user: AuthenticatedUser) {
    return { user };
  }
}

@Module({
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
