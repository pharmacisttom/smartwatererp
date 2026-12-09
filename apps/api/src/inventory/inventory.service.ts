import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { Request } from 'express';
import { Prisma, QcStatus, StockCountStatus, StockMovementType } from '@smartwater/database';
import type { AuthenticatedUser } from '@smartwater/types';
import { buildPaginationMeta } from '@smartwater/utils';
import {
  createStockCountSchema,
  paginationQuerySchema,
  stockIssueSchema,
  stockReceiveSchema,
  stockTransferSchema,
} from '@smartwater/validation';
import { PrismaService } from '../prisma/prisma.module';
import { AuditService } from '../audit/audit.service';
import { BranchScopeService } from '../rbac/branch-scope.service';

function makeDocNo(prefix: string): string {
  const ts = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
  const rand = randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${ts}-${rand}`;
}

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly branchScope: BranchScopeService,
  ) {}

  private async resolveBaseQty(
    tx: Prisma.TransactionClient,
    product: { id: string; baseUnitId: string },
    unitId: string | undefined,
    rawQty: string,
  ): Promise<{ unitId: string; qty: Prisma.Decimal; baseQty: Prisma.Decimal }> {
    const qty = new Prisma.Decimal(rawQty);
    const effectiveUnitId = unitId || product.baseUnitId;
    if (effectiveUnitId === product.baseUnitId) {
      return { unitId: effectiveUnitId, qty, baseQty: qty };
    }
    const conv = await tx.unitConversion.findUnique({
      where: {
        fromUnitId_toUnitId: {
          fromUnitId: effectiveUnitId,
          toUnitId: product.baseUnitId,
        },
      },
    });
    if (!conv || !conv.isActive) {
      throw new BadRequestException({
        code: 'UNIT_CONVERSION_NOT_FOUND',
        message: 'ไม่พบอัตราแปลงหน่วยนับไปยังหน่วยหลักของสินค้า',
      });
    }
    return { unitId: effectiveUnitId, qty, baseQty: qty.mul(conv.factor) };
  }

  private async assertNoDuplicateIdempotency(
    tx: Prisma.TransactionClient,
    idempotencyKey: string,
  ): Promise<void> {
    const existing = await tx.stockMovement.findUnique({
      where: { idempotencyKey },
      select: { id: true, movementNo: true },
    });
    if (existing) {
      throw new ConflictException({
        code: 'DUPLICATE_IDEMPOTENCY_KEY',
        message: `คำขอนี้ถูกประมวลผลแล้ว (${existing.movementNo})`,
      });
    }
  }

  async listBalances(rawQuery: Record<string, unknown>, user: AuthenticatedUser) {
    const query = paginationQuerySchema.parse(rawQuery);
    const allowedBranches = this.branchScope.getAllowedBranchFilter(user);
    const warehouseId = typeof rawQuery.warehouseId === 'string' && rawQuery.warehouseId ? rawQuery.warehouseId : undefined;
    const productId = typeof rawQuery.productId === 'string' && rawQuery.productId ? rawQuery.productId : undefined;
    const qcStatus = typeof rawQuery.qcStatus === 'string' && rawQuery.qcStatus ? rawQuery.qcStatus : undefined;

    const where: Prisma.StockBalanceWhereInput = {
      warehouse: {
        ...(user.effectiveDataScope === 'ALL_COMPANIES' ? {} : { companyId: user.companyId }),
        ...(allowedBranches !== null ? { branchId: { in: allowedBranches } } : {}),
      },
      ...(warehouseId ? { warehouseId } : {}),
      ...(productId ? { productId } : {}),
      ...(qcStatus ? { lot: { qcStatus: qcStatus as QcStatus } } : {}),
      ...(query.search
        ? {
            OR: [
              { product: { sku: { contains: query.search } } },
              { product: { nameTh: { contains: query.search } } },
              { lot: { lotNumber: { contains: query.search } } },
              { warehouse: { code: { contains: query.search } } },
            ],
          }
        : {}),
    };

    const [total, rows] = await Promise.all([
      this.prisma.stockBalance.count({ where }),
      this.prisma.stockBalance.findMany({
        where,
        include: {
          warehouse: { select: { id: true, code: true, nameTh: true, branchId: true, warehouseType: true } },
          product: {
            select: {
              id: true,
              sku: true,
              barcode: true,
              nameTh: true,
              baseUnit: { select: { id: true, code: true, nameTh: true } },
            },
          },
          lot: { select: { id: true, lotNumber: true, barcode: true, qcStatus: true, expiresAt: true } },
        },
        orderBy: { updatedAt: query.sortOrder },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return {
      items: rows.map((r) => {
        const available = r.qtyOnHand.sub(r.qtyReserved);
        return {
          ...r,
          qtyOnHand: r.qtyOnHand.toFixed(4),
          qtyReserved: r.qtyReserved.toFixed(4),
          qtyAvailable: available.toFixed(4),
          reorderPoint: r.reorderPoint.toFixed(4),
          safetyStock: r.safetyStock.toFixed(4),
          isLowStock: r.reorderPoint.gt(0) && available.lte(r.reorderPoint),
        };
      }),
      meta: buildPaginationMeta(total, query.page, query.limit),
    };
  }

  async listLots(rawQuery: Record<string, unknown>, user: AuthenticatedUser) {
    const productId = typeof rawQuery.productId === 'string' && rawQuery.productId ? rawQuery.productId : undefined;
    const qcStatus = typeof rawQuery.qcStatus === 'string' && rawQuery.qcStatus ? rawQuery.qcStatus : undefined;
    return this.prisma.stockLot.findMany({
      where: {
        ...(user.effectiveDataScope === 'ALL_COMPANIES' ? {} : { companyId: user.companyId }),
        ...(productId ? { productId } : {}),
        ...(qcStatus ? { qcStatus: qcStatus as QcStatus } : {}),
      },
      include: { product: { select: { id: true, sku: true, nameTh: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async lookupBarcode(code: string, user: AuthenticatedUser) {
    const allowedBranches = this.branchScope.getAllowedBranchFilter(user);
    const cleaned = code.trim();
    const lot = await this.prisma.stockLot.findFirst({
      where: {
        ...(user.effectiveDataScope === 'ALL_COMPANIES' ? {} : { companyId: user.companyId }),
        OR: [{ barcode: cleaned }, { lotNumber: cleaned }],
      },
      include: {
        product: { include: { baseUnit: true } },
        stockBalances: {
          where: {
            warehouse: allowedBranches !== null ? { branchId: { in: allowedBranches } } : undefined,
          },
          include: { warehouse: { select: { id: true, code: true, nameTh: true } } },
        },
      },
    });
    if (lot) {
      return {
        matchType: 'LOT',
        lot,
        product: lot.product,
        balances: lot.stockBalances.map((b) => ({
          ...b,
          qtyOnHand: b.qtyOnHand.toFixed(4),
          qtyReserved: b.qtyReserved.toFixed(4),
          qtyAvailable: b.qtyOnHand.sub(b.qtyReserved).toFixed(4),
        })),
      };
    }

    const product = await this.prisma.product.findFirst({
      where: {
        ...(user.effectiveDataScope === 'ALL_COMPANIES' ? {} : { companyId: user.companyId }),
        OR: [{ barcode: cleaned }, { sku: cleaned }],
      },
      include: {
        baseUnit: true,
        stockBalances: {
          where: {
            warehouse: allowedBranches !== null ? { branchId: { in: allowedBranches } } : undefined,
          },
          include: {
            warehouse: { select: { id: true, code: true, nameTh: true } },
            lot: { select: { id: true, lotNumber: true, qcStatus: true, expiresAt: true } },
          },
        },
      },
    });
    if (!product) {
      throw new NotFoundException({ code: 'BARCODE_NOT_FOUND', message: `ไม่พบสินค้าหรือ Lot จากรหัส ${cleaned}` });
    }
    return {
      matchType: 'PRODUCT',
      product,
      balances: product.stockBalances.map((b) => ({
        ...b,
        qtyOnHand: b.qtyOnHand.toFixed(4),
        qtyReserved: b.qtyReserved.toFixed(4),
        qtyAvailable: b.qtyOnHand.sub(b.qtyReserved).toFixed(4),
      })),
    };
  }

  async listLedger(rawQuery: Record<string, unknown>, user: AuthenticatedUser) {
    const query = paginationQuerySchema.parse(rawQuery);
    const allowedBranches = this.branchScope.getAllowedBranchFilter(user);
    const warehouseId = typeof rawQuery.warehouseId === 'string' && rawQuery.warehouseId ? rawQuery.warehouseId : undefined;
    const movementType =
      typeof rawQuery.movementType === 'string' && rawQuery.movementType ? rawQuery.movementType : undefined;

    const where: Prisma.StockMovementWhereInput = {
      warehouse: {
        ...(user.effectiveDataScope === 'ALL_COMPANIES' ? {} : { companyId: user.companyId }),
        ...(allowedBranches !== null ? { branchId: { in: allowedBranches } } : {}),
      },
      ...(warehouseId ? { warehouseId } : {}),
      ...(movementType ? { movementType: movementType as StockMovementType } : {}),
      ...(query.search
        ? {
            OR: [
              { movementNo: { contains: query.search } },
              { referenceNo: { contains: query.search } },
              { product: { sku: { contains: query.search } } },
              { lot: { lotNumber: { contains: query.search } } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.stockMovement.count({ where }),
      this.prisma.stockMovement.findMany({
        where,
        include: {
          warehouse: { select: { id: true, code: true, nameTh: true } },
          product: { select: { id: true, sku: true, nameTh: true } },
          lot: { select: { id: true, lotNumber: true, qcStatus: true } },
          unit: { select: { id: true, code: true, nameTh: true } },
        },
        orderBy: { createdAt: query.sortOrder },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return {
      items: items.map((m) => ({
        ...m,
        qty: m.qty.toFixed(4),
        baseQty: m.baseQty.toFixed(4),
        unitCost: m.unitCost.toFixed(2),
        totalCost: m.totalCost.toFixed(2),
        balanceAfter: m.balanceAfter.toFixed(4),
      })),
      meta: buildPaginationMeta(total, query.page, query.limit),
    };
  }

  async receiveStock(
    dto: ReturnType<typeof stockReceiveSchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    const warehouse = await this.prisma.warehouse.findUnique({ where: { id: dto.warehouseId } });
    if (!warehouse || !warehouse.isActive) {
      throw new NotFoundException({ code: 'WAREHOUSE_NOT_FOUND', message: 'ไม่พบคลังสินค้าหรือคลังถูกปิดใช้งาน' });
    }
    await this.branchScope.assertBranchAccess(actor, warehouse.branchId, {
      entityType: 'StockReceive',
      entityId: warehouse.id,
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    const product = await this.prisma.product.findUnique({ where: { id: dto.productId } });
    if (!product || !product.isActive) {
      throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND', message: 'ไม่พบสินค้าหรือสินค้าถูกปิดใช้งาน' });
    }

    return this.prisma.$transaction(async (tx) => {
      await this.assertNoDuplicateIdempotency(tx, dto.idempotencyKey);
      const { unitId, qty, baseQty } = await this.resolveBaseQty(tx, product, dto.unitId, dto.qty);

      const lot = await tx.stockLot.upsert({
        where: {
          companyId_productId_lotNumber: {
            companyId: warehouse.companyId,
            productId: product.id,
            lotNumber: dto.lotNumber,
          },
        },
        update: {},
        create: {
          companyId: warehouse.companyId,
          productId: product.id,
          lotNumber: dto.lotNumber,
          barcode: dto.barcode || null,
          qcStatus: dto.qcStatus,
          manufacturedAt: dto.manufacturedAt ? new Date(dto.manufacturedAt) : null,
          expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
          createdBy: actor.id,
        },
      });

      const currentBal = await tx.stockBalance.findUnique({
        where: {
          warehouseId_productId_lotId: {
            warehouseId: warehouse.id,
            productId: product.id,
            lotId: lot.id,
          },
        },
      });

      const nextQtyOnHand = (currentBal ? currentBal.qtyOnHand : new Prisma.Decimal(0)).add(baseQty);
      const balance = await tx.stockBalance.upsert({
        where: {
          warehouseId_productId_lotId: {
            warehouseId: warehouse.id,
            productId: product.id,
            lotId: lot.id,
          },
        },
        update: { qtyOnHand: nextQtyOnHand, version: { increment: 1 } },
        create: {
          warehouseId: warehouse.id,
          productId: product.id,
          lotId: lot.id,
          qtyOnHand: nextQtyOnHand,
          qtyReserved: '0.0000',
        },
      });

      const unitCost = new Prisma.Decimal(dto.unitCost);
      const movement = await tx.stockMovement.create({
        data: {
          companyId: warehouse.companyId,
          movementNo: makeDocNo('RCV'),
          movementType: StockMovementType.RECEIVE,
          warehouseId: warehouse.id,
          productId: product.id,
          lotId: lot.id,
          unitId,
          qty,
          baseQty,
          unitCost,
          totalCost: unitCost.mul(qty),
          balanceAfter: nextQtyOnHand,
          referenceNo: dto.referenceNo || null,
          notes: dto.notes || null,
          idempotencyKey: dto.idempotencyKey,
          createdBy: actor.id,
        },
      });

      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'STOCK_RECEIVE',
          entityType: 'StockMovement',
          entityId: movement.id,
          afterJson: {
            movementNo: movement.movementNo,
            warehouseCode: warehouse.code,
            sku: product.sku,
            lotNumber: lot.lotNumber,
            baseQty: baseQty.toFixed(4),
            balanceAfter: nextQtyOnHand.toFixed(4),
          },
          ipAddress: req.ip,
          requestId: req.requestId,
        },
        tx,
      );

      return {
        movement: { ...movement, qty: movement.qty.toFixed(4), baseQty: movement.baseQty.toFixed(4), balanceAfter: movement.balanceAfter.toFixed(4) },
        balance: { ...balance, qtyOnHand: balance.qtyOnHand.toFixed(4) },
        lot,
      };
    });
  }

  async issueStock(
    dto: ReturnType<typeof stockIssueSchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    const warehouse = await this.prisma.warehouse.findUnique({ where: { id: dto.warehouseId } });
    if (!warehouse || !warehouse.isActive) {
      throw new NotFoundException({ code: 'WAREHOUSE_NOT_FOUND', message: 'ไม่พบคลังสินค้า' });
    }
    await this.branchScope.assertBranchAccess(actor, warehouse.branchId, {
      entityType: 'StockIssue',
      entityId: warehouse.id,
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    const product = await this.prisma.product.findUnique({ where: { id: dto.productId } });
    if (!product) {
      throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND', message: 'ไม่พบข้อมูลสินค้า' });
    }

    return this.prisma.$transaction(async (tx) => {
      await this.assertNoDuplicateIdempotency(tx, dto.idempotencyKey);
      const lot = await tx.stockLot.findUnique({ where: { id: dto.lotId } });
      if (!lot || lot.productId !== product.id) {
        throw new NotFoundException({ code: 'LOT_NOT_FOUND', message: 'ไม่พบ Lot สินค้าที่ระบุ' });
      }
      if (lot.qcStatus !== QcStatus.RELEASED) {
        throw new BadRequestException({
          code: 'LOT_NOT_RELEASED',
          message: `ห้ามเบิกจ่าย Lot สถานะ ${lot.qcStatus} (ต้องผ่าน QA RELEASED ก่อน)`,
        });
      }
      if (lot.expiresAt && lot.expiresAt.getTime() <= Date.now()) {
        throw new BadRequestException({
          code: 'LOT_EXPIRED',
          message: `ห้ามเบิกจ่าย Lot ${lot.lotNumber} เนื่องจากหมดอายุแล้ว`,
        });
      }

      const { unitId, qty, baseQty } = await this.resolveBaseQty(tx, product, dto.unitId, dto.qty);
      const balance = await tx.stockBalance.findUnique({
        where: {
          warehouseId_productId_lotId: {
            warehouseId: warehouse.id,
            productId: product.id,
            lotId: lot.id,
          },
        },
      });

      const available = balance ? balance.qtyOnHand.sub(balance.qtyReserved) : new Prisma.Decimal(0);
      if (available.lt(baseQty)) {
        throw new BadRequestException({
          code: 'INSUFFICIENT_STOCK',
          message: `สต็อกคงเหลือไม่เพียงพอ (คงเหลือพร้อมใช้ ${available.toFixed(4)}, ต้องการเบิก ${baseQty.toFixed(4)})`,
        });
      }

      const nextQtyOnHand = balance!.qtyOnHand.sub(baseQty);
      const updatedBalance = await tx.stockBalance.update({
        where: { id: balance!.id },
        data: { qtyOnHand: nextQtyOnHand, version: { increment: 1 } },
      });

      const movement = await tx.stockMovement.create({
        data: {
          companyId: warehouse.companyId,
          movementNo: makeDocNo('ISS'),
          movementType: StockMovementType.ISSUE,
          warehouseId: warehouse.id,
          productId: product.id,
          lotId: lot.id,
          unitId,
          qty,
          baseQty,
          unitCost: product.standardCost,
          totalCost: product.standardCost.mul(qty),
          balanceAfter: nextQtyOnHand,
          referenceNo: dto.referenceNo || null,
          notes: dto.notes || null,
          idempotencyKey: dto.idempotencyKey,
          createdBy: actor.id,
        },
      });

      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'STOCK_ISSUE',
          entityType: 'StockMovement',
          entityId: movement.id,
          afterJson: {
            movementNo: movement.movementNo,
            warehouseCode: warehouse.code,
            sku: product.sku,
            lotNumber: lot.lotNumber,
            baseQty: baseQty.toFixed(4),
            balanceAfter: nextQtyOnHand.toFixed(4),
          },
          ipAddress: req.ip,
          requestId: req.requestId,
        },
        tx,
      );

      return {
        movement: { ...movement, qty: movement.qty.toFixed(4), baseQty: movement.baseQty.toFixed(4), balanceAfter: movement.balanceAfter.toFixed(4) },
        balance: { ...updatedBalance, qtyOnHand: updatedBalance.qtyOnHand.toFixed(4) },
      };
    });
  }

  async transferStock(
    dto: ReturnType<typeof stockTransferSchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    const [fromWh, toWh, product] = await Promise.all([
      this.prisma.warehouse.findUnique({ where: { id: dto.fromWarehouseId } }),
      this.prisma.warehouse.findUnique({ where: { id: dto.toWarehouseId } }),
      this.prisma.product.findUnique({ where: { id: dto.productId } }),
    ]);
    if (!fromWh || !toWh) {
      throw new NotFoundException({ code: 'WAREHOUSE_NOT_FOUND', message: 'ไม่พบคลังต้นทางหรือปลายทาง' });
    }
    if (!product) {
      throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND', message: 'ไม่พบข้อมูลสินค้า' });
    }
    await this.branchScope.assertBranchAccess(actor, fromWh.branchId, {
      entityType: 'StockTransferFrom',
      entityId: fromWh.id,
      ipAddress: req.ip,
      requestId: req.requestId,
    });
    await this.branchScope.assertBranchAccess(actor, toWh.branchId, {
      entityType: 'StockTransferTo',
      entityId: toWh.id,
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    return this.prisma.$transaction(async (tx) => {
      await this.assertNoDuplicateIdempotency(tx, dto.idempotencyKey);
      const lot = await tx.stockLot.findUnique({ where: { id: dto.lotId } });
      if (!lot || lot.productId !== product.id) {
        throw new NotFoundException({ code: 'LOT_NOT_FOUND', message: 'ไม่พบ Lot สินค้า' });
      }
      if (lot.qcStatus === QcStatus.RECALLED || lot.qcStatus === QcStatus.REJECTED) {
        throw new BadRequestException({
          code: 'LOT_NOT_TRANSFERABLE',
          message: `ไม่อนุญาตให้โอนย้าย Lot สถานะ ${lot.qcStatus}`,
        });
      }

      const { unitId, qty, baseQty } = await this.resolveBaseQty(tx, product, dto.unitId, dto.qty);
      const srcBal = await tx.stockBalance.findUnique({
        where: {
          warehouseId_productId_lotId: {
            warehouseId: fromWh.id,
            productId: product.id,
            lotId: lot.id,
          },
        },
      });
      const available = srcBal ? srcBal.qtyOnHand.sub(srcBal.qtyReserved) : new Prisma.Decimal(0);
      if (available.lt(baseQty)) {
        throw new BadRequestException({
          code: 'INSUFFICIENT_STOCK',
          message: `สต็อกคลังต้นทางไม่เพียงพอ (คงเหลือ ${available.toFixed(4)})`,
        });
      }

      const nextSrcQty = srcBal!.qtyOnHand.sub(baseQty);
      await tx.stockBalance.update({
        where: { id: srcBal!.id },
        data: { qtyOnHand: nextSrcQty, version: { increment: 1 } },
      });

      const dstBal = await tx.stockBalance.findUnique({
        where: {
          warehouseId_productId_lotId: {
            warehouseId: toWh.id,
            productId: product.id,
            lotId: lot.id,
          },
        },
      });
      const nextDstQty = (dstBal ? dstBal.qtyOnHand : new Prisma.Decimal(0)).add(baseQty);
      await tx.stockBalance.upsert({
        where: {
          warehouseId_productId_lotId: {
            warehouseId: toWh.id,
            productId: product.id,
            lotId: lot.id,
          },
        },
        update: { qtyOnHand: nextDstQty, version: { increment: 1 } },
        create: {
          warehouseId: toWh.id,
          productId: product.id,
          lotId: lot.id,
          qtyOnHand: nextDstQty,
          qtyReserved: '0.0000',
        },
      });

      const docBase = makeDocNo('TRF');
      const outMove = await tx.stockMovement.create({
        data: {
          companyId: fromWh.companyId,
          movementNo: `${docBase}-OUT`,
          movementType: StockMovementType.TRANSFER_OUT,
          warehouseId: fromWh.id,
          relatedWarehouseId: toWh.id,
          productId: product.id,
          lotId: lot.id,
          unitId,
          qty,
          baseQty,
          unitCost: product.standardCost,
          totalCost: product.standardCost.mul(qty),
          balanceAfter: nextSrcQty,
          referenceNo: dto.referenceNo || docBase,
          notes: dto.notes || null,
          idempotencyKey: dto.idempotencyKey,
          createdBy: actor.id,
        },
      });

      const inMove = await tx.stockMovement.create({
        data: {
          companyId: toWh.companyId,
          movementNo: `${docBase}-IN`,
          movementType: StockMovementType.TRANSFER_IN,
          warehouseId: toWh.id,
          relatedWarehouseId: fromWh.id,
          productId: product.id,
          lotId: lot.id,
          unitId,
          qty,
          baseQty,
          unitCost: product.standardCost,
          totalCost: product.standardCost.mul(qty),
          balanceAfter: nextDstQty,
          referenceNo: dto.referenceNo || docBase,
          notes: dto.notes || null,
          idempotencyKey: `${dto.idempotencyKey}:IN`,
          createdBy: actor.id,
        },
      });

      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'STOCK_TRANSFER',
          entityType: 'StockMovement',
          entityId: outMove.id,
          afterJson: {
            docNo: docBase,
            from: fromWh.code,
            to: toWh.code,
            sku: product.sku,
            lotNumber: lot.lotNumber,
            baseQty: baseQty.toFixed(4),
          },
          ipAddress: req.ip,
          requestId: req.requestId,
        },
        tx,
      );

      return { outMovement: outMove, inMovement: inMove };
    });
  }

  async listCounts(rawQuery: Record<string, unknown>, user: AuthenticatedUser) {
    const query = paginationQuerySchema.parse(rawQuery);
    const allowedBranches = this.branchScope.getAllowedBranchFilter(user);
    const where: Prisma.StockCountWhereInput = {
      warehouse: {
        ...(user.effectiveDataScope === 'ALL_COMPANIES' ? {} : { companyId: user.companyId }),
        ...(allowedBranches !== null ? { branchId: { in: allowedBranches } } : {}),
      },
    };
    const [total, items] = await Promise.all([
      this.prisma.stockCount.count({ where }),
      this.prisma.stockCount.findMany({
        where,
        include: {
          warehouse: { select: { id: true, code: true, nameTh: true } },
          lines: {
            include: {
              product: { select: { id: true, sku: true, nameTh: true } },
              lot: { select: { id: true, lotNumber: true } },
            },
          },
        },
        orderBy: { countedAt: query.sortOrder },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return {
      items: items.map((c) => ({
        ...c,
        lines: c.lines.map((l) => ({
          ...l,
          systemQty: l.systemQty.toFixed(4),
          countedQty: l.countedQty.toFixed(4),
          varianceQty: l.varianceQty.toFixed(4),
        })),
      })),
      meta: buildPaginationMeta(total, query.page, query.limit),
    };
  }

  async createCount(
    dto: ReturnType<typeof createStockCountSchema.parse>,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    const warehouse = await this.prisma.warehouse.findUnique({ where: { id: dto.warehouseId } });
    if (!warehouse) {
      throw new NotFoundException({ code: 'WAREHOUSE_NOT_FOUND', message: 'ไม่พบคลังสินค้า' });
    }
    await this.branchScope.assertBranchAccess(actor, warehouse.branchId, {
      entityType: 'StockCount',
      entityId: warehouse.id,
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    return this.prisma.$transaction(async (tx) => {
      const lineInputs = [];
      for (const line of dto.lines) {
        const bal = await tx.stockBalance.findUnique({
          where: {
            warehouseId_productId_lotId: {
              warehouseId: warehouse.id,
              productId: line.productId,
              lotId: line.lotId,
            },
          },
        });
        const systemQty = bal ? bal.qtyOnHand : new Prisma.Decimal(0);
        const countedQty = new Prisma.Decimal(line.countedQty);
        lineInputs.push({
          productId: line.productId,
          lotId: line.lotId,
          systemQty,
          countedQty,
          varianceQty: countedQty.sub(systemQty),
        });
      }

      const created = await tx.stockCount.create({
        data: {
          companyId: warehouse.companyId,
          countNo: makeDocNo('CNT'),
          warehouseId: warehouse.id,
          status: StockCountStatus.DRAFT,
          notes: dto.notes || null,
          createdBy: actor.id,
          lines: { create: lineInputs },
        },
        include: { lines: true, warehouse: { select: { id: true, code: true, nameTh: true } } },
      });

      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'CREATE',
          entityType: 'StockCount',
          entityId: created.id,
          afterJson: { countNo: created.countNo, lineCount: created.lines.length },
          ipAddress: req.ip,
          requestId: req.requestId,
        },
        tx,
      );
      return created;
    });
  }

  async postCount(
    id: string,
    actor: AuthenticatedUser,
    req: Request & { requestId?: string },
  ) {
    const count = await this.prisma.stockCount.findUnique({
      where: { id },
      include: { warehouse: true, lines: { include: { product: true } } },
    });
    if (!count) {
      throw new NotFoundException({ code: 'STOCK_COUNT_NOT_FOUND', message: 'ไม่พบใบตรวจนับสต็อก' });
    }
    await this.branchScope.assertBranchAccess(actor, count.warehouse.branchId, {
      entityType: 'StockCount',
      entityId: count.id,
      ipAddress: req.ip,
      requestId: req.requestId,
    });
    if (count.status !== StockCountStatus.DRAFT) {
      throw new ConflictException({
        code: 'STOCK_COUNT_ALREADY_POSTED',
        message: 'ใบตรวจนับนี้ถูกบันทึกปรับยอดหรือยกเลิกไปแล้ว',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      for (const line of count.lines) {
        if (line.varianceQty.eq(0)) continue;
        const bal = await tx.stockBalance.findUnique({
          where: {
            warehouseId_productId_lotId: {
              warehouseId: count.warehouseId,
              productId: line.productId,
              lotId: line.lotId,
            },
          },
        });
        const current = bal ? bal.qtyOnHand : new Prisma.Decimal(0);
        const nextQty = current.add(line.varianceQty);
        if (nextQty.lt(0)) {
          throw new BadRequestException({
            code: 'NEGATIVE_BALANCE_FORBIDDEN',
            message: 'ยอดปรับปรุงไม่สามารถทำให้สต็อกติดลบได้',
          });
        }
        await tx.stockBalance.upsert({
          where: {
            warehouseId_productId_lotId: {
              warehouseId: count.warehouseId,
              productId: line.productId,
              lotId: line.lotId,
            },
          },
          update: { qtyOnHand: nextQty, version: { increment: 1 } },
          create: {
            warehouseId: count.warehouseId,
            productId: line.productId,
            lotId: line.lotId,
            qtyOnHand: nextQty,
            qtyReserved: '0.0000',
          },
        });

        const isGain = line.varianceQty.gt(0);
        const absQty = line.varianceQty.abs();
        await tx.stockMovement.create({
          data: {
            companyId: count.companyId,
            movementNo: makeDocNo('ADJ'),
            movementType: isGain ? StockMovementType.ADJUSTMENT_IN : StockMovementType.ADJUSTMENT_OUT,
            warehouseId: count.warehouseId,
            productId: line.productId,
            lotId: line.lotId,
            unitId: line.product.baseUnitId,
            qty: absQty,
            baseQty: absQty,
            unitCost: line.product.standardCost,
            totalCost: line.product.standardCost.mul(absQty),
            balanceAfter: nextQty,
            referenceNo: count.countNo,
            notes: 'ปรับยอดจากการตรวจนับสต็อก',
            idempotencyKey: `POST-COUNT-${count.id}-${line.id}`,
            createdBy: actor.id,
          },
        });
      }

      const posted = await tx.stockCount.update({
        where: { id: count.id },
        data: {
          status: StockCountStatus.POSTED,
          postedAt: new Date(),
          postedBy: actor.id,
          version: { increment: 1 },
        },
      });

      await this.auditService.recordAudit(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'POST_STOCK_COUNT',
          entityType: 'StockCount',
          entityId: count.id,
          afterJson: { countNo: count.countNo, status: StockCountStatus.POSTED },
          ipAddress: req.ip,
          requestId: req.requestId,
        },
        tx,
      );

      return posted;
    });
  }
}
