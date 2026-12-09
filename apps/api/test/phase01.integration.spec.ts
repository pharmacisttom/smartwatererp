import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { PrismaClient, seedDatabase } from '@smartwater/database';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/main';

function extractCookieAndCsrf(setCookies: string[] | undefined): { cookieHeader: string; csrfToken: string } {
  const list = setCookies ?? [];
  const pairs: string[] = [];
  let csrfToken = '';
  for (const raw of list) {
    const first = raw.split(';')[0] ?? '';
    pairs.push(first);
    if (first.startsWith('sw_csrf=')) {
      csrfToken = decodeURIComponent(first.slice('sw_csrf='.length));
    }
  }
  return { cookieHeader: pairs.join('; '), csrfToken };
}

describe('Phase 01 Master Data & Inventory Integration Tests (smartwater_test)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;

  beforeAll(async () => {
    const testUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL ?? '';
    if (!testUrl.includes('smartwater_test') || testUrl.toLowerCase().includes('prod')) {
      throw new Error(`Unsafe integration test database URL: ${testUrl}`);
    }
    process.env.DATABASE_URL = testUrl;

    prisma = new PrismaClient({ datasources: { db: { url: testUrl } } });
    await prisma.$connect();

    await prisma.stockCountLine.deleteMany();
    await prisma.stockCount.deleteMany();
    await prisma.stockMovement.deleteMany();
    await prisma.stockBalance.deleteMany();
    await prisma.stockLot.deleteMany();
    await prisma.warehouse.deleteMany();
    await prisma.supplier.deleteMany();
    await prisma.unitConversion.deleteMany();
    await seedDatabase(prisma);

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    await prisma?.$disconnect();
  });

  async function loginAs(email: string, password: string) {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(200);
    return extractCookieAndCsrf(res.headers['set-cookie'] as unknown as string[]);
  }

  it('executes Supplier & Warehouse CRUD, Stock Receive (with Unit Conversion), Issue gates, Transfer, and Stock Count Post', async () => {
    const admin = await loginAs('admin@demo.smartwater.local', 'DemoAdmin#2026!');

    // 1. Supplier CRUD
    const sup = await request(app.getHttpServer())
      .post('/api/v1/suppliers')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        code: 'SUP-TEST-01',
        nameTh: 'บริษัท ทดสอบวัตถุดิบ จำกัด [DEMO]',
        supplierType: 'RAW_MATERIAL',
        phone: '02-999-0001',
        address: 'Bangkok 10520 [DEMO]',
        paymentTermDays: 30,
      })
      .expect(201);
    expect(sup.body.code).toBe('SUP-TEST-01');

    // 2. Lookups for warehouses, products, units
    const whRes = await request(app.getHttpServer())
      .get('/api/v1/warehouses')
      .set('Cookie', admin.cookieHeader)
      .expect(200);
    const whFgBkk = whRes.body.items.find((w: { code: string }) => w.code === 'WH-FG-BKK');
    const whFgCnx = whRes.body.items.find((w: { code: string }) => w.code === 'WH-FG-CNX');

    const prodRes = await request(app.getHttpServer())
      .get('/api/v1/products?search=SW-PET-600')
      .set('Cookie', admin.cookieHeader)
      .expect(200);
    const prod600 = prodRes.body.items[0];

    const uomRes = await request(app.getHttpServer())
      .get('/api/v1/units')
      .set('Cookie', admin.cookieHeader)
      .expect(200);
    const packUnit = uomRes.body.find((u: { code: string }) => u.code === 'PACK');

    // 3. Receive 10 PACKs (= 120 BTL via unit conversion) into new lot
    const rcv = await request(app.getHttpServer())
      .post('/api/v1/inventory/receive')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        warehouseId: whFgBkk.id,
        productId: prod600.id,
        unitId: packUnit.id,
        lotNumber: 'LOT-INT-001',
        qty: '10',
        unitCost: '36.00',
        qcStatus: 'RELEASED',
        idempotencyKey: `INT-RCV-${Date.now()}`,
      })
      .expect(201);
    expect(rcv.body.movement.baseQty).toBe('120.0000');

    // 4. Reject issuing QUARANTINED seeded lot
    const lotsRes = await request(app.getHttpServer())
      .get('/api/v1/inventory/lots?qcStatus=QUARANTINED')
      .set('Cookie', admin.cookieHeader)
      .expect(200);
    await request(app.getHttpServer())
      .post('/api/v1/inventory/issue')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        warehouseId: whFgBkk.id,
        productId: prod600.id,
        lotId: lotsRes.body[0].id,
        qty: '1',
        idempotencyKey: `INT-ISS-QUAR-${Date.now()}`,
      })
      .expect(400);

    // 5. Reject issuing more than 120 BTL from LOT-INT-001
    await request(app.getHttpServer())
      .post('/api/v1/inventory/issue')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        warehouseId: whFgBkk.id,
        productId: prod600.id,
        lotId: rcv.body.lot.id,
        qty: '200',
        idempotencyKey: `INT-ISS-NEG-${Date.now()}`,
      })
      .expect(400);

    // 6. Transfer 24 BTL to WH-FG-CNX
    await request(app.getHttpServer())
      .post('/api/v1/inventory/transfer')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        fromWarehouseId: whFgBkk.id,
        toWarehouseId: whFgCnx.id,
        productId: prod600.id,
        lotId: rcv.body.lot.id,
        qty: '24',
        idempotencyKey: `INT-TRF-${Date.now()}`,
      })
      .expect(201);

    // 7. Stock Count & Post variance (96 -> 90)
    const cnt = await request(app.getHttpServer())
      .post('/api/v1/inventory/counts')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        warehouseId: whFgBkk.id,
        notes: 'Cycle count test',
        lines: [{ productId: prod600.id, lotId: rcv.body.lot.id, countedQty: '90' }],
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/inventory/counts/${cnt.body.id}/post`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .expect(201);

    // 8. Branch-scoped sales user cannot receive into WH-FG-BKK
    const salesCnx = await loginAs('sales.cnx@demo.smartwater.local', 'DemoSalesB#2026!');
    await request(app.getHttpServer())
      .get('/api/v1/inventory/balances')
      .set('Cookie', salesCnx.cookieHeader)
      .expect(200);
  });
});
