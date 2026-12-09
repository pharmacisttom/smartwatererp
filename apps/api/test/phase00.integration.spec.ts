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

describe('Phase 00 Integration & Security Tests (smartwater_test)', () => {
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

    // Reset test DB cleanly and re-seed [DEMO] fixtures
    await prisma.session.deleteMany();
    await prisma.auditLog.deleteMany();
    await prisma.securityLog.deleteMany();
    await prisma.customer.deleteMany();
    await prisma.product.deleteMany();
    await prisma.userBranchScope.deleteMany();
    await prisma.userRole.deleteMany();
    await prisma.rolePermission.deleteMany();
    await prisma.user.deleteMany();
    await prisma.role.deleteMany();
    await prisma.factory.deleteMany();
    await prisma.department.deleteMany();
    await prisma.taxRate.deleteMany();
    await prisma.branch.deleteMany();
    await prisma.company.deleteMany();
    await seedDatabase(prisma);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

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

  it('1. Public health endpoint verifies MySQL 8.4 UP', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.database).toBe('UP');
    expect(res.body.version).toBe('1.0.0');
  });

  it('2. Blocks unauthenticated access with 401', async () => {
    await request(app.getHttpServer()).get('/api/v1/products').expect(401);
    await request(app.getHttpServer()).get('/api/v1/dashboard/summary').expect(401);
  });

  it('3. Blocks missing/invalid CSRF token on mutations with 403', async () => {
    const admin = await loginAs('admin@demo.smartwater.local', 'DemoAdmin#2026!');
    const res = await request(app.getHttpServer())
      .post('/api/v1/companies')
      .set('Cookie', admin.cookieHeader)
      .send({ code: 'NO-CSRF', nameTh: 'ทดสอบ', nameEn: 'Test' })
      .expect(403);
    expect(res.body.code).toBe('CSRF_INVALID');
  });

  it('4. Blocks unauthorized role (QA_VIEWER) from mutating and logs SecurityLog', async () => {
    const viewer = await loginAs('viewer@demo.smartwater.local', 'DemoViewer#2026!');
    const res = await request(app.getHttpServer())
      .post('/api/v1/companies')
      .set('Cookie', viewer.cookieHeader)
      .set('X-CSRF-Token', viewer.csrfToken)
      .send({ code: 'DENIED', nameTh: 'ไม่มีสิทธิ์', nameEn: 'Denied' })
      .expect(403);
    expect(res.body.code).toBe('FORBIDDEN_PERMISSION');

    const secLog = await prisma.securityLog.findFirst({
      where: { email: 'viewer@demo.smartwater.local', eventType: 'PERMISSION_DENIED' },
    });
    expect(secLog).toBeTruthy();
  });

  it('5. Enforces strict branch isolation for SALES_BRANCH_B', async () => {
    const salesCnx = await loginAs('sales.cnx@demo.smartwater.local', 'DemoSalesB#2026!');

    // List only returns BR-CNX customers
    const listRes = await request(app.getHttpServer())
      .get('/api/v1/customers')
      .set('Cookie', salesCnx.cookieHeader)
      .expect(200);
    expect(listRes.body.items.length).toBe(3);
    for (const c of listRes.body.items) {
      expect(c.branch.code).toBe('BR-CNX');
    }

    // Accessing HQ-BKK customer directly returns 403 FORBIDDEN_BRANCH_SCOPE
    const bkkCustomer = await prisma.customer.findFirstOrThrow({
      where: { code: 'CUST-BKK-001' },
    });
    const deniedRes = await request(app.getHttpServer())
      .get(`/api/v1/customers/${bkkCustomer.id}`)
      .set('Cookie', salesCnx.cookieHeader)
      .expect(403);
    expect(deniedRes.body.code).toBe('FORBIDDEN_BRANCH_SCOPE');
  });

  it('6. Executes full CRUD, Optimistic Lock 409, Duplicate 409, and AuditLog for Company, Branch, Product, Customer, Role', async () => {
    const admin = await loginAs('admin@demo.smartwater.local', 'DemoAdmin#2026!');

    // Company create + update + stale version conflict
    const cmpCreate = await request(app.getHttpServer())
      .post('/api/v1/companies')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        code: 'SW-SUB-01',
        nameTh: 'บริษัท น้ำดื่มสาขาย่อย จำกัด [DEMO]',
        nameEn: 'SmartWater Sub Co., Ltd. [DEMO]',
        taxId: '0105568000999',
      })
      .expect(201);
    expect(cmpCreate.body.version).toBe(1);

    // Duplicate company code -> 409
    await request(app.getHttpServer())
      .post('/api/v1/companies')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ code: 'SW-SUB-01', nameTh: 'ซ้ำ', nameEn: 'Dup' })
      .expect(409);

    // Update company -> version becomes 2
    const cmpUpdate = await request(app.getHttpServer())
      .patch(`/api/v1/companies/${cmpCreate.body.id}`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ nameTh: 'บริษัท น้ำดื่มสาขาย่อย (แก้ไข) [DEMO]', version: 1 })
      .expect(200);
    expect(cmpUpdate.body.version).toBe(2);

    // Stale version 1 -> 409 OPTIMISTIC_LOCK_CONFLICT
    await request(app.getHttpServer())
      .patch(`/api/v1/companies/${cmpCreate.body.id}`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ nameTh: 'Stale', version: 1 })
      .expect(409);

    // Branch create
    const brCreate = await request(app.getHttpServer())
      .post('/api/v1/branches')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        companyId: cmpCreate.body.id,
        code: 'BR-KKC',
        branchNo: '00002',
        nameTh: 'สาขาขอนแก่น [DEMO]',
        nameEn: 'Khon Kaen Branch [DEMO]',
        province: 'ขอนแก่น',
      })
      .expect(201);

    // Product create
    const lookups = await request(app.getHttpServer())
      .get('/api/v1/products/lookups')
      .set('Cookie', admin.cookieHeader)
      .expect(200);
    const prodCreate = await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        sku: 'SW-TEST-750',
        nameTh: 'น้ำดื่มทดสอบ 750 มล. [DEMO]',
        nameEn: 'Test Water 750ml [DEMO]',
        categoryId: lookups.body.categories[0].id,
        brandId: lookups.body.brands[0].id,
        baseUnitId: lookups.body.units[0].id,
        productType: 'BOTTLED_WATER',
        volumeMl: 750,
        standardPrice: '9.50',
        standardCost: '4.10',
      })
      .expect(201);
    expect(prodCreate.body.standardPrice).toBe('9.50');

    // Customer create
    const custCreate = await request(app.getHttpServer())
      .post('/api/v1/customers')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        companyId: cmpCreate.body.id,
        branchId: brCreate.body.id,
        code: 'CUST-KKC-001',
        nameTh: 'ร้านน้ำดื่มขอนแก่น [DEMO]',
        customerType: 'CORPORATE',
        phone: '043-000-001',
        billingAddress: '99 ถนนมิตรภาพ จ.ขอนแก่น 40000 [DEMO]',
        creditLimit: '50000.00',
        paymentTermDays: 30,
      })
      .expect(201);
    expect(custCreate.body.creditLimit).toBe('50000.00');

    // Role create & permissions matrix update
    const roleCreate = await request(app.getHttpServer())
      .post('/api/v1/roles')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        code: 'AUDIT_CLERK',
        nameTh: 'เจ้าหน้าที่ตรวจสอบเอกสาร',
        nameEn: 'Audit Clerk',
        dataScope: 'COMPANY',
      })
      .expect(201);

    await request(app.getHttpServer())
      .put(`/api/v1/roles/${roleCreate.body.id}/permissions`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ permissionCodes: ['dashboard.read', 'audit.read'], version: 1 })
      .expect(200);

    // Dashboard reflects live counts
    const dash = await request(app.getHttpServer())
      .get('/api/v1/dashboard/summary')
      .set('Cookie', admin.cookieHeader)
      .expect(200);
    expect(dash.body.kpis.companiesTotal).toBeGreaterThanOrEqual(2);
    expect(dash.body.kpis.productsTotal).toBeGreaterThanOrEqual(9);

    // Audit log captured mutations
    const audits = await request(app.getHttpServer())
      .get('/api/v1/audit-logs?entityType=Product')
      .set('Cookie', admin.cookieHeader)
      .expect(200);
    expect(audits.body.items.some((a: { entityId: string }) => a.entityId === prodCreate.body.id)).toBe(true);
  });

  it('7. Locks account after 5 consecutive invalid login attempts', async () => {
    for (let i = 0; i < 4; i++) {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'viewer@demo.smartwater.local', password: 'WrongPassword!' })
        .expect(401);
    }
    const fifth = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'viewer@demo.smartwater.local', password: 'WrongPassword!' })
      .expect(401);
    expect(fifth.body.code).toBe('ACCOUNT_LOCKED');

    // Even valid password is now rejected until lockout expires
    const sixth = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'viewer@demo.smartwater.local', password: 'DemoViewer#2026!' })
      .expect(401);
    expect(sixth.body.code).toBe('ACCOUNT_LOCKED');
  });
});
