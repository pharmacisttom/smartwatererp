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
import { createProductSchema, paginationQuerySchema, updateProductSchema } from '@smartwater/validation';
import { PrismaService } from '../prisma/prisma.module';
import { AuditService } from '../audit/audit.module';
import { CurrentUser, RequirePermissions } from '../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CsrfGuard, PermissionsGuard, SessionAuthGuard } from '../rbac/rbac.guards';

function serializeProduct<T extends { standardPrice: { toFixed: (d: number) => string }; standardCost: { toFixed: (d: number) => string } }>(p: T) {
  return {
    ...p,
    standardPrice: p.standardPrice.toFixed(2),
    standardCost: p.standardCost.toFixed(2),
  };
}

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async lookups() {
    const [categories, brands, units] = await Promise.all([
      this.prisma.productCategory.findMany({ where: { isActive: true }, orderBy: { code: 'asc' } }),
      this.prisma.brand.findMany({ where: { isActive: true }, orderBy: { code: 'asc' } }),
      this.prisma.unitOfMeasure.findMany({ where: { isActive: true }, orderBy: { code: 'asc' } }),
    ]);
    return { categories, brands, units };
  }

  async list(rawQuery: Record<string, unknown>, user: AuthenticatedUser) {
    const query = paginationQuerySchema.parse(rawQuery);
    const categoryId = typeof rawQuery.categoryId === 'string' && rawQuery.categoryId ? rawQuery.categoryId : undefined;
    const brandId = typeof rawQuery.brandId === 'string' && rawQuery.brandId ? rawQuery.brandId : undefined;
    const productType = typeof rawQuery.productType === 'string' && rawQuery.productType ? rawQuery.productType : undefined;

    const where = {
      ...(user.effectiveDataScope === 'ALL_COMPANIES' ? {} : { companyId: user.companyId }),
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(brandId ? { brandId } : {}),
      ...(productType ? { productType: productType as never } : {}),
      ...(query.search
        ? {
            OR: [
              { sku: { contains: query.search } },
              { barcode: { contains: query.search } },
              { nameTh: { contains: query.search } },
              { nameEn: { contains: query.search } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        include: {
          category: { select: { id: true, code: true, nameTh: true } },
          brand: { select: { id: true, code: true, nameTh: true, isOemBrand: true } },
          baseUnit: { select: { id: true, code: true, nameTh: true } },
        },
        orderBy: { createdAt: query.sortOrder },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return {
      items: items.map(serializeProduct),
      meta: buildPaginationMeta(total, query.page, query.limit),
    };
  }

  async getById(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: { category: true, brand: true, baseUnit: true },
    });
    if (!product) {
      throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND', message: 'ไม่พบข้อมูลสินค้า' });
    }
    return serializeProduct(product);
  }

  async create(
    dto: ReturnType<typeof createProductSchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          companyId: dto.companyId ?? actor.companyId,
          sku: dto.sku,
          barcode: dto.barcode || null,
          nameTh: dto.nameTh,
          nameEn: dto.nameEn,
          categoryId: dto.categoryId,
          brandId: dto.brandId,
          baseUnitId: dto.baseUnitId,
          productType: dto.productType,
          volumeMl: dto.volumeMl ?? null,
          standardPrice: dto.standardPrice,
          standardCost: dto.standardCost,
          fdaRegNo: dto.fdaRegNo || null,
          isReturnable: dto.isReturnable,
          shelfLifeDays: dto.shelfLifeDays,
          createdBy: actor.id,
          updatedBy: actor.id,
        },
        include: { category: true, brand: true, baseUnit: true },
      });

      const serialized = serializeProduct(created);
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'CREATE',
          entityType: 'Product',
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
    dto: ReturnType<typeof updateProductSchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND', message: 'ไม่พบข้อมูลสินค้า' });
      }
      if (existing.version !== dto.version) {
        throw new ConflictException({
          code: 'OPTIMISTIC_LOCK_CONFLICT',
          message: 'ข้อมูลสินค้าถูกแก้ไขโดยผู้ใช้อื่นแล้ว กรุณารีเฟรชและลองใหม่',
        });
      }

      const updated = await tx.product.update({
        where: { id },
        data: {
          ...(dto.sku !== undefined ? { sku: dto.sku } : {}),
          ...(dto.barcode !== undefined ? { barcode: dto.barcode || null } : {}),
          ...(dto.nameTh !== undefined ? { nameTh: dto.nameTh } : {}),
          ...(dto.nameEn !== undefined ? { nameEn: dto.nameEn } : {}),
          ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
          ...(dto.brandId !== undefined ? { brandId: dto.brandId } : {}),
          ...(dto.baseUnitId !== undefined ? { baseUnitId: dto.baseUnitId } : {}),
          ...(dto.productType !== undefined ? { productType: dto.productType } : {}),
          ...(dto.volumeMl !== undefined ? { volumeMl: dto.volumeMl } : {}),
          ...(dto.standardPrice !== undefined ? { standardPrice: dto.standardPrice } : {}),
          ...(dto.standardCost !== undefined ? { standardCost: dto.standardCost } : {}),
          ...(dto.fdaRegNo !== undefined ? { fdaRegNo: dto.fdaRegNo || null } : {}),
          ...(dto.isReturnable !== undefined ? { isReturnable: dto.isReturnable } : {}),
          ...(dto.shelfLifeDays !== undefined ? { shelfLifeDays: dto.shelfLifeDays } : {}),
          version: { increment: 1 },
          updatedBy: actor.id,
        },
        include: { category: true, brand: true, baseUnit: true },
      });

      const serialized = serializeProduct(updated);
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'UPDATE',
          entityType: 'Product',
          entityId: id,
          beforeJson: serializeProduct(existing),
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
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND', message: 'ไม่พบข้อมูลสินค้า' });
      }
      if (existing.version !== version) {
        throw new ConflictException({
          code: 'OPTIMISTIC_LOCK_CONFLICT',
          message: 'ข้อมูลสินค้าถูกแก้ไขโดยผู้ใช้อื่นแล้ว',
        });
      }
      const updated = await tx.product.update({
        where: { id },
        data: { isActive: !existing.isActive, version: { increment: 1 }, updatedBy: actor.id },
      });
      const serialized = serializeProduct(updated);
      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: updated.isActive ? 'REACTIVATE' : 'DEACTIVATE',
          entityType: 'Product',
          entityId: id,
          beforeJson: serializeProduct(existing),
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

@ApiTags('Products')
@Controller('products')
@UseGuards(SessionAuthGuard, CsrfGuard, PermissionsGuard)
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get('lookups')
  @RequirePermissions('product.read')
  lookups() {
    return this.productsService.lookups();
  }

  @Get()
  @RequirePermissions('product.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.productsService.list(query, user);
  }

  @Get(':id')
  @RequirePermissions('product.read')
  getById(@Param('id') id: string) {
    return this.productsService.getById(id);
  }

  @Post()
  @RequirePermissions('product.create')
  create(
    @Body(new ZodValidationPipe(createProductSchema)) body: ReturnType<typeof createProductSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.productsService.create(body, user, req);
  }

  @Patch(':id')
  @RequirePermissions('product.update')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateProductSchema)) body: ReturnType<typeof updateProductSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.productsService.update(id, body, user, req);
  }

  @Patch(':id/deactivate')
  @RequirePermissions('product.deactivate')
  deactivate(
    @Param('id') id: string,
    @Body('version') version: number,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.productsService.toggleActive(id, Number(version), user, req);
  }
}

@Module({
  controllers: [ProductsController],
  providers: [ProductsService],
  exports: [ProductsService],
})
export class ProductsModule {}
