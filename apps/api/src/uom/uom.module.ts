import {
  Body,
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
import {
  createUnitConversionSchema,
  createUomSchema,
  updateUomSchema,
} from '@smartwater/validation';
import { PrismaService } from '../prisma/prisma.module';
import { AuditService } from '../audit/audit.service';
import { CurrentUser, RequirePermissions } from '../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CsrfGuard, PermissionsGuard, SessionAuthGuard } from '../rbac/rbac.guards';

@Injectable()
export class UomService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async listUnits(includeInactive = false) {
    return this.prisma.unitOfMeasure.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: { code: 'asc' },
    });
  }

  async createUnit(
    dto: ReturnType<typeof createUomSchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.unitOfMeasure.create({
        data: { code: dto.code, nameTh: dto.nameTh, nameEn: dto.nameEn },
      });
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'CREATE',
          entityType: 'UnitOfMeasure',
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

  async updateUnit(
    id: string,
    dto: ReturnType<typeof updateUomSchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.unitOfMeasure.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundException({ code: 'UOM_NOT_FOUND', message: 'ไม่พบหน่วยนับ' });
      }
      const updated = await tx.unitOfMeasure.update({
        where: { id },
        data: {
          ...(dto.code !== undefined ? { code: dto.code } : {}),
          ...(dto.nameTh !== undefined ? { nameTh: dto.nameTh } : {}),
          ...(dto.nameEn !== undefined ? { nameEn: dto.nameEn } : {}),
        },
      });
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'UPDATE',
          entityType: 'UnitOfMeasure',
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

  async listConversions() {
    const rows = await this.prisma.unitConversion.findMany({
      include: {
        fromUnit: { select: { id: true, code: true, nameTh: true } },
        toUnit: { select: { id: true, code: true, nameTh: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => ({ ...r, factor: r.factor.toFixed(4) }));
  }

  async createConversion(
    dto: ReturnType<typeof createUnitConversionSchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.unitConversion.create({
        data: {
          fromUnitId: dto.fromUnitId,
          toUnitId: dto.toUnitId,
          factor: dto.factor,
        },
        include: {
          fromUnit: { select: { id: true, code: true, nameTh: true } },
          toUnit: { select: { id: true, code: true, nameTh: true } },
        },
      });
      const serialized = { ...created, factor: created.factor.toFixed(4) };
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'CREATE',
          entityType: 'UnitConversion',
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

  async toggleConversionActive(
    id: string,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.unitConversion.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundException({ code: 'CONVERSION_NOT_FOUND', message: 'ไม่พบอัตราแปลงหน่วย' });
      }
      const updated = await tx.unitConversion.update({
        where: { id },
        data: { isActive: !existing.isActive },
      });
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: updated.isActive ? 'REACTIVATE' : 'DEACTIVATE',
          entityType: 'UnitConversion',
          entityId: id,
          beforeJson: existing,
          afterJson: updated,
          ipAddress: req.ip,
          requestId: req.requestId,
        },
        tx,
      );
      return { ...updated, factor: updated.factor.toFixed(4) };
    });
  }
}

@ApiTags('UOM')
@Controller()
@UseGuards(SessionAuthGuard, CsrfGuard, PermissionsGuard)
export class UomController {
  constructor(private readonly uomService: UomService) {}

  @Get('units')
  @RequirePermissions('uom.read')
  listUnits(@Query('includeInactive') includeInactive?: string) {
    return this.uomService.listUnits(includeInactive === 'true');
  }

  @Post('units')
  @RequirePermissions('uom.manage')
  createUnit(
    @Body(new ZodValidationPipe(createUomSchema)) body: ReturnType<typeof createUomSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.uomService.createUnit(body, user, req);
  }

  @Patch('units/:id')
  @RequirePermissions('uom.manage')
  updateUnit(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateUomSchema)) body: ReturnType<typeof updateUomSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.uomService.updateUnit(id, body, user, req);
  }

  @Get('unit-conversions')
  @RequirePermissions('uom.read')
  listConversions() {
    return this.uomService.listConversions();
  }

  @Post('unit-conversions')
  @RequirePermissions('uom.manage')
  createConversion(
    @Body(new ZodValidationPipe(createUnitConversionSchema))
    body: ReturnType<typeof createUnitConversionSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.uomService.createConversion(body, user, req);
  }

  @Patch('unit-conversions/:id/deactivate')
  @RequirePermissions('uom.manage')
  toggleConversion(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.uomService.toggleConversionActive(id, user, req);
  }
}

@Module({
  controllers: [UomController],
  providers: [UomService],
  exports: [UomService],
})
export class UomModule {}
