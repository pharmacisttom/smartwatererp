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
import { createCustomerSchema, paginationQuerySchema, updateCustomerSchema } from '@smartwater/validation';
import { PrismaService } from '../prisma/prisma.module';
import { AuditService } from '../audit/audit.module';
import { CurrentUser, RequirePermissions } from '../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CsrfGuard, PermissionsGuard, SessionAuthGuard } from '../rbac/rbac.guards';
import { BranchScopeService } from '../rbac/branch-scope.service';

function serializeCustomer<T extends { creditLimit: { toFixed: (d: number) => string } }>(c: T) {
  return {
    ...c,
    creditLimit: c.creditLimit.toFixed(2),
  };
}

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly branchScope: BranchScopeService,
  ) {}

  async list(rawQuery: Record<string, unknown>, user: AuthenticatedUser, req: Request & { requestId?: string }) {
    const query = paginationQuerySchema.parse(rawQuery);
    const allowedBranches = this.branchScope.getAllowedBranchFilter(user);
    const requestedBranchId = typeof rawQuery.branchId === 'string' && rawQuery.branchId ? rawQuery.branchId : undefined;
    const customerType = typeof rawQuery.customerType === 'string' && rawQuery.customerType ? rawQuery.customerType : undefined;

    if (requestedBranchId) {
      await this.branchScope.assertBranchAccess(user, requestedBranchId, {
        entityType: 'CustomerList',
        ipAddress: req.ip,
        requestId: req.requestId,
      });
    }

    const where = {
      ...(user.effectiveDataScope === 'ALL_COMPANIES' ? {} : { companyId: user.companyId }),
      ...(requestedBranchId
        ? { branchId: requestedBranchId }
        : allowedBranches !== null
          ? { branchId: { in: allowedBranches } }
          : {}),
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(customerType ? { customerType: customerType as never } : {}),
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
      this.prisma.customer.count({ where }),
      this.prisma.customer.findMany({
        where,
        include: { branch: { select: { id: true, code: true, nameTh: true } } },
        orderBy: { createdAt: query.sortOrder },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return {
      items: items.map(serializeCustomer),
      meta: buildPaginationMeta(total, query.page, query.limit),
    };
  }

  async getById(id: string, user: AuthenticatedUser, req: Request & { requestId?: string }) {
    const customer = await this.prisma.customer.findUnique({
      where: { id },
      include: { branch: { select: { id: true, code: true, nameTh: true } } },
    });
    if (!customer) {
      throw new NotFoundException({ code: 'CUSTOMER_NOT_FOUND', message: 'ไม่พบข้อมูลลูกค้า' });
    }
    await this.branchScope.assertBranchAccess(user, customer.branchId, {
      entityType: 'Customer',
      entityId: customer.id,
      ipAddress: req.ip,
      requestId: req.requestId,
    });
    return serializeCustomer(customer);
  }

  async create(
    dto: ReturnType<typeof createCustomerSchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    await this.branchScope.assertBranchAccess(actor, dto.branchId, {
      entityType: 'Customer',
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.customer.create({
        data: {
          companyId: dto.companyId ?? actor.companyId,
          branchId: dto.branchId,
          code: dto.code,
          nameTh: dto.nameTh,
          nameEn: dto.nameEn || null,
          customerType: dto.customerType,
          taxId: dto.taxId || null,
          phone: dto.phone,
          email: dto.email || null,
          billingAddress: dto.billingAddress,
          shippingAddress: dto.shippingAddress || dto.billingAddress,
          province: dto.province || null,
          creditLimit: dto.creditLimit,
          paymentTermDays: dto.paymentTermDays,
          createdBy: actor.id,
          updatedBy: actor.id,
        },
        include: { branch: { select: { id: true, code: true, nameTh: true } } },
      });

      const serialized = serializeCustomer(created);
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'CREATE',
          entityType: 'Customer',
          entityId: created.id,
          afterJson: serialized,
          ipAddress: req.ip,
          requestId: req.requestId,
        },
        tx,
      );
      return serialized;
    });
  }

  async update(
    id: string,
    dto: ReturnType<typeof updateCustomerSchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    const existing = await this.prisma.customer.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({ code: 'CUSTOMER_NOT_FOUND', message: 'ไม่พบข้อมูลลูกค้า' });
    }
    await this.branchScope.assertBranchAccess(actor, existing.branchId, {
      entityType: 'Customer',
      entityId: id,
      ipAddress: req.ip,
      requestId: req.requestId,
    });
    if (dto.branchId && dto.branchId !== existing.branchId) {
      await this.branchScope.assertBranchAccess(actor, dto.branchId, {
        entityType: 'Customer',
        entityId: id,
        ipAddress: req.ip,
        requestId: req.requestId,
      });
    }

    return this.prisma.$transaction(async (tx) => {
      if (existing.version !== dto.version) {
        throw new ConflictException({
          code: 'OPTIMISTIC_LOCK_CONFLICT',
          message: 'ข้อมูลลูกค้าถูกแก้ไขโดยผู้ใช้อื่นแล้ว กรุณารีเฟรชและลองใหม่',
        });
      }

      const updated = await tx.customer.update({
        where: { id },
        data: {
          ...(dto.branchId !== undefined ? { branchId: dto.branchId } : {}),
          ...(dto.code !== undefined ? { code: dto.code } : {}),
          ...(dto.nameTh !== undefined ? { nameTh: dto.nameTh } : {}),
          ...(dto.nameEn !== undefined ? { nameEn: dto.nameEn || null } : {}),
          ...(dto.customerType !== undefined ? { customerType: dto.customerType } : {}),
          ...(dto.taxId !== undefined ? { taxId: dto.taxId || null } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
          ...(dto.email !== undefined ? { email: dto.email || null } : {}),
          ...(dto.billingAddress !== undefined ? { billingAddress: dto.billingAddress } : {}),
          ...(dto.shippingAddress !== undefined ? { shippingAddress: dto.shippingAddress || null } : {}),
          ...(dto.province !== undefined ? { province: dto.province || null } : {}),
          ...(dto.creditLimit !== undefined ? { creditLimit: dto.creditLimit } : {}),
          ...(dto.paymentTermDays !== undefined ? { paymentTermDays: dto.paymentTermDays } : {}),
          version: { increment: 1 },
          updatedBy: actor.id,
        },
        include: { branch: { select: { id: true, code: true, nameTh: true } } },
      });

      const serialized = serializeCustomer(updated);
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'UPDATE',
          entityType: 'Customer',
          entityId: id,
          beforeJson: serializeCustomer(existing),
          afterJson: serialized,
          ipAddress: req.ip,
          requestId: req.requestId,
        },
        tx,
      );
      return serialized;
    });
  }

  async toggleActive(
    id: string,
    version: number,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    const existing = await this.prisma.customer.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({ code: 'CUSTOMER_NOT_FOUND', message: 'ไม่พบข้อมูลลูกค้า' });
    }
    await this.branchScope.assertBranchAccess(actor, existing.branchId, {
      entityType: 'Customer',
      entityId: id,
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    return this.prisma.$transaction(async (tx) => {
      if (existing.version !== version) {
        throw new ConflictException({
          code: 'OPTIMISTIC_LOCK_CONFLICT',
          message: 'ข้อมูลลูกค้าถูกแก้ไขโดยผู้ใช้อื่นแล้ว',
        });
      }
      const updated = await tx.customer.update({
        where: { id },
        data: { isActive: !existing.isActive, version: { increment: 1 }, updatedBy: actor.id },
      });
      const serialized = serializeCustomer(updated);
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: updated.isActive ? 'REACTIVATE' : 'DEACTIVATE',
          entityType: 'Customer',
          entityId: id,
          beforeJson: serializeCustomer(existing),
          afterJson: serialized,
          ipAddress: req.ip,
          requestId: req.requestId,
        },
        tx,
      );
      return serialized;
    });
  }
}

@ApiTags('Customers')
@Controller('customers')
@UseGuards(SessionAuthGuard, CsrfGuard, PermissionsGuard)
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get()
  @RequirePermissions('customer.read')
  list(
    @Query() query: Record<string, unknown>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.customersService.list(query, user, req);
  }

  @Get(':id')
  @RequirePermissions('customer.read')
  getById(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.customersService.getById(id, user, req);
  }

  @Post()
  @RequirePermissions('customer.create')
  create(
    @Body(new ZodValidationPipe(createCustomerSchema)) body: ReturnType<typeof createCustomerSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.customersService.create(body, user, req);
  }

  @Patch(':id')
  @RequirePermissions('customer.update')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateCustomerSchema)) body: ReturnType<typeof updateCustomerSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.customersService.update(id, body, user, req);
  }

  @Patch(':id/deactivate')
  @RequirePermissions('customer.deactivate')
  deactivate(
    @Param('id') id: string,
    @Body('version') version: number,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.customersService.toggleActive(id, Number(version), user, req);
  }
}

@Module({
  controllers: [CustomersController],
  providers: [CustomersService],
  exports: [CustomersService],
})
export class CustomersModule {}
