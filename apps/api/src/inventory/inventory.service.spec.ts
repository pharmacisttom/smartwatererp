import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma, QcStatus } from '@smartwater/database';
import type { AuthenticatedUser } from '@smartwater/types';
import { InventoryService } from './inventory.service';

const adminUser: AuthenticatedUser = {
  id: 'u-admin',
  email: 'admin@demo.smartwater.local',
  fullName: 'Admin',
  userType: 'EXECUTIVE',
  companyId: 'cmp-1',
  companyName: 'SmartWater',
  roles: [],
  effectiveDataScope: 'ALL_COMPANIES',
  permissions: ['inventory.read', 'inventory.receive', 'inventory.issue', 'inventory.transfer', 'inventory.count'],
  allowedBranchIds: [],
  csrfToken: 'csrf',
};

const dummyReq = { ip: '127.0.0.1', requestId: 'req-1' } as never;

describe('InventoryService Business Integrity Unit Tests', () => {
  function makeService(txOverrides: Record<string, unknown>, topOverrides: Record<string, unknown> = {}) {
    const tx = {
      stockMovement: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation(async ({ data }) => ({
          id: 'mov-1',
          ...data,
          qty: new Prisma.Decimal(data.qty),
          baseQty: new Prisma.Decimal(data.baseQty),
          balanceAfter: new Prisma.Decimal(data.balanceAfter),
        })),
      },
      unitConversion: { findUnique: jest.fn().mockResolvedValue(null) },
      stockLot: { findUnique: jest.fn(), upsert: jest.fn() },
      stockBalance: {
        findUnique: jest.fn(),
        update: jest.fn().mockImplementation(async ({ data }) => ({
          id: 'bal-1',
          qtyOnHand: new Prisma.Decimal(data.qtyOnHand),
        })),
        upsert: jest.fn(),
      },
      stockCount: { update: jest.fn() },
      ...txOverrides,
    };

    const prisma = {
      warehouse: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'wh-1',
          companyId: 'cmp-1',
          branchId: 'br-1',
          code: 'WH-FG-BKK',
          isActive: true,
        }),
      },
      product: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'prod-1',
          sku: 'SW-PET-600',
          baseUnitId: 'uom-btl',
          standardCost: new Prisma.Decimal('3.10'),
          isActive: true,
        }),
      },
      stockCount: { findUnique: jest.fn() },
      $transaction: jest.fn().mockImplementation(async (cb: (t: typeof tx) => Promise<unknown>) => cb(tx)),
      ...topOverrides,
    };

    const auditService = { recordAudit: jest.fn().mockResolvedValue(undefined) };
    const branchScope = {
      getAllowedBranchFilter: jest.fn().mockReturnValue(null),
      assertBranchAccess: jest.fn().mockResolvedValue(undefined),
    };

    return {
      service: new InventoryService(prisma as never, auditService as never, branchScope as never),
      tx,
      prisma,
      auditService,
    };
  }

  it('blocks issuing a QUARANTINED or RECALLED lot', async () => {
    const { service } = makeService({
      stockLot: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'lot-quar',
          productId: 'prod-1',
          lotNumber: 'LOT-QUAR',
          qcStatus: QcStatus.QUARANTINED,
          expiresAt: null,
        }),
      },
    });

    await expect(
      service.issueStock(
        {
          warehouseId: 'wh-1',
          productId: 'prod-1',
          lotId: 'lot-quar',
          qty: '10',
          idempotencyKey: 'idem-quar-1',
        },
        adminUser,
        dummyReq,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks issuing an expired lot', async () => {
    const { service } = makeService({
      stockLot: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'lot-exp',
          productId: 'prod-1',
          lotNumber: 'LOT-EXP',
          qcStatus: QcStatus.RELEASED,
          expiresAt: new Date('2020-01-01T00:00:00.000Z'),
        }),
      },
    });

    await expect(
      service.issueStock(
        {
          warehouseId: 'wh-1',
          productId: 'prod-1',
          lotId: 'lot-exp',
          qty: '5',
          idempotencyKey: 'idem-exp-1',
        },
        adminUser,
        dummyReq,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('prevents negative stock when issuing more than available balance', async () => {
    const { service } = makeService({
      stockLot: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'lot-rel',
          productId: 'prod-1',
          lotNumber: 'LOT-REL',
          qcStatus: QcStatus.RELEASED,
          expiresAt: new Date('2030-01-01T00:00:00.000Z'),
        }),
      },
      stockBalance: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'bal-1',
          qtyOnHand: new Prisma.Decimal('20.0000'),
          qtyReserved: new Prisma.Decimal('5.0000'), // available = 15
        }),
      },
    });

    await expect(
      service.issueStock(
        {
          warehouseId: 'wh-1',
          productId: 'prod-1',
          lotId: 'lot-rel',
          qty: '16',
          idempotencyKey: 'idem-neg-1',
        },
        adminUser,
        dummyReq,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects duplicate idempotencyKey with 409 Conflict', async () => {
    const { service } = makeService({
      stockMovement: {
        findUnique: jest.fn().mockResolvedValue({ id: 'mov-existing', movementNo: 'RCV-001' }),
      },
    });

    await expect(
      service.receiveStock(
        {
          warehouseId: 'wh-1',
          productId: 'prod-1',
          lotNumber: 'LOT-1',
          qty: '100',
          unitCost: '3.00',
          qcStatus: 'RELEASED',
          idempotencyKey: 'idem-dup-key',
        },
        adminUser,
        dummyReq,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('prevents re-posting an already POSTED stock count', async () => {
    const { service } = makeService(
      {},
      {
        stockCount: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'cnt-1',
            status: 'POSTED',
            warehouse: { branchId: 'br-1' },
            lines: [],
          }),
        },
      },
    );

    await expect(service.postCount('cnt-1', adminUser, dummyReq)).rejects.toThrow(ConflictException);
  });
});
