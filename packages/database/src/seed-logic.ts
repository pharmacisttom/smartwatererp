import {
  PrismaClient,
  DataScope,
  UserType,
  ProductType,
  CustomerType,
  SupplierType,
  WarehouseType,
  QcStatus,
  StockMovementType,
} from '@prisma/client';
import * as argon2 from 'argon2';

function assertSafeSeedEnvironment(): void {
  const nodeEnv = (process.env.NODE_ENV ?? '').toLowerCase();
  const appEnv = (process.env.APP_ENV ?? '').toLowerCase();
  const allowDemoSeed = (process.env.ALLOW_DEMO_SEED ?? '').toLowerCase() === 'true';
  const dbUrl = (process.env.DATABASE_URL ?? '').toLowerCase();

  if (appEnv === 'production' || dbUrl.includes('prod')) {
    throw new Error('BLOCKED: Refusing to run synthetic seed against production environment or database.');
  }
  if (nodeEnv === 'production' && !(appEnv === 'staging' && allowDemoSeed)) {
    throw new Error(
      'BLOCKED: Refusing to run synthetic seed when NODE_ENV=production unless APP_ENV=staging and ALLOW_DEMO_SEED=true.',
    );
  }
}

export const PERMISSION_DEFINITIONS = [
  { code: 'dashboard.read', module: 'dashboard', page: 'overview', action: 'read', description: 'View dashboard KPIs' },
  { code: 'company.read', module: 'master', page: 'companies', action: 'read', description: 'View companies' },
  { code: 'company.create', module: 'master', page: 'companies', action: 'create', description: 'Create company' },
  { code: 'company.update', module: 'master', page: 'companies', action: 'update', description: 'Update company' },
  { code: 'company.deactivate', module: 'master', page: 'companies', action: 'deactivate', description: 'Deactivate company' },
  { code: 'branch.read', module: 'master', page: 'branches', action: 'read', description: 'View branches' },
  { code: 'branch.create', module: 'master', page: 'branches', action: 'create', description: 'Create branch' },
  { code: 'branch.update', module: 'master', page: 'branches', action: 'update', description: 'Update branch' },
  { code: 'branch.deactivate', module: 'master', page: 'branches', action: 'deactivate', description: 'Deactivate branch' },
  { code: 'factory.read', module: 'master', page: 'factories', action: 'read', description: 'View factories' },
  { code: 'factory.create', module: 'master', page: 'factories', action: 'create', description: 'Create factory' },
  { code: 'factory.update', module: 'master', page: 'factories', action: 'update', description: 'Update factory' },
  { code: 'factory.deactivate', module: 'master', page: 'factories', action: 'deactivate', description: 'Deactivate factory' },
  { code: 'department.read', module: 'master', page: 'departments', action: 'read', description: 'View departments' },
  { code: 'department.create', module: 'master', page: 'departments', action: 'create', description: 'Create department' },
  { code: 'department.update', module: 'master', page: 'departments', action: 'update', description: 'Update department' },
  { code: 'department.deactivate', module: 'master', page: 'departments', action: 'deactivate', description: 'Deactivate department' },
  { code: 'uom.read', module: 'master', page: 'units', action: 'read', description: 'View units & conversions' },
  { code: 'uom.manage', module: 'master', page: 'units', action: 'manage', description: 'Manage units & conversions' },
  { code: 'supplier.read', module: 'procurement', page: 'suppliers', action: 'read', description: 'View suppliers' },
  { code: 'supplier.create', module: 'procurement', page: 'suppliers', action: 'create', description: 'Create supplier' },
  { code: 'supplier.update', module: 'procurement', page: 'suppliers', action: 'update', description: 'Update supplier' },
  { code: 'supplier.deactivate', module: 'procurement', page: 'suppliers', action: 'deactivate', description: 'Deactivate supplier' },
  { code: 'warehouse.read', module: 'inventory', page: 'warehouses', action: 'read', description: 'View warehouses' },
  { code: 'warehouse.create', module: 'inventory', page: 'warehouses', action: 'create', description: 'Create warehouse' },
  { code: 'warehouse.update', module: 'inventory', page: 'warehouses', action: 'update', description: 'Update warehouse' },
  { code: 'warehouse.deactivate', module: 'inventory', page: 'warehouses', action: 'deactivate', description: 'Deactivate warehouse' },
  { code: 'inventory.read', module: 'inventory', page: 'stock', action: 'read', description: 'View stock balances & ledger' },
  { code: 'inventory.receive', module: 'inventory', page: 'stock', action: 'receive', description: 'Receive stock' },
  { code: 'inventory.issue', module: 'inventory', page: 'stock', action: 'issue', description: 'Issue stock' },
  { code: 'inventory.transfer', module: 'inventory', page: 'stock', action: 'transfer', description: 'Transfer stock' },
  { code: 'inventory.count', module: 'inventory', page: 'counts', action: 'count', description: 'Create & post stock counts' },
  { code: 'inventory.adjust', module: 'inventory', page: 'stock', action: 'adjust', description: 'Adjust stock' },
  { code: 'role.read', module: 'admin', page: 'roles', action: 'read', description: 'View roles & permissions' },
  { code: 'role.create', module: 'admin', page: 'roles', action: 'create', description: 'Create role' },
  { code: 'role.update', module: 'admin', page: 'roles', action: 'update', description: 'Update role' },
  { code: 'role.deactivate', module: 'admin', page: 'roles', action: 'deactivate', description: 'Deactivate role' },
  { code: 'role.permissions.update', module: 'admin', page: 'roles', action: 'permissions', description: 'Assign role permissions' },
  { code: 'product.read', module: 'master', page: 'products', action: 'read', description: 'View products' },
  { code: 'product.create', module: 'master', page: 'products', action: 'create', description: 'Create product' },
  { code: 'product.update', module: 'master', page: 'products', action: 'update', description: 'Update product' },
  { code: 'product.deactivate', module: 'master', page: 'products', action: 'deactivate', description: 'Deactivate product' },
  { code: 'product.export', module: 'master', page: 'products', action: 'export', description: 'Export product CSV' },
  { code: 'customer.read', module: 'sales', page: 'customers', action: 'read', description: 'View customers' },
  { code: 'customer.create', module: 'sales', page: 'customers', action: 'create', description: 'Create customer' },
  { code: 'customer.update', module: 'sales', page: 'customers', action: 'update', description: 'Update customer' },
  { code: 'customer.deactivate', module: 'sales', page: 'customers', action: 'deactivate', description: 'Deactivate customer' },
  { code: 'customer.export', module: 'sales', page: 'customers', action: 'export', description: 'Export customer CSV' },
  { code: 'audit.read', module: 'admin', page: 'audit-logs', action: 'read', description: 'View audit & security logs' },
  { code: 'system.health', module: 'admin', page: 'system-health', action: 'read', description: 'View system health' },
] as const;

export async function seedDatabase(prisma: PrismaClient): Promise<void> {
  assertSafeSeedEnvironment();

  // 1. Company
  const company = await prisma.company.upsert({
    where: { code: 'SW-DEMO' },
    update: {},
    create: {
      code: 'SW-DEMO',
      nameTh: 'บริษัท สมาร์ทวอเตอร์ เบฟเวอเรจ จำกัด [DEMO]',
      nameEn: 'SmartWater Beverage Co., Ltd. [DEMO]',
      taxId: '0105568000123',
      phone: '02-000-8400',
      email: 'contact@demo.smartwater.local',
      address: '99/1 นิคมอุตสาหกรรมลาดกระบัง แขวงลำปลาทิว เขตลาดกระบัง กรุงเทพมหานคร 10520 [DEMO]',
      createdBy: 'SEED',
      updatedBy: 'SEED',
    },
  });

  // 2. Branches
  const branchHq = await prisma.branch.upsert({
    where: { companyId_code: { companyId: company.id, code: 'HQ-BKK' } },
    update: {},
    create: {
      companyId: company.id,
      code: 'HQ-BKK',
      branchNo: '00000',
      nameTh: 'สำนักงานใหญ่ และโรงงานลาดกระบัง [DEMO]',
      nameEn: 'Head Office & Lat Krabang Plant [DEMO]',
      isHeadOffice: true,
      province: 'กรุงเทพมหานคร',
      phone: '02-000-8401',
      address: '99/1 ลาดกระบัง กรุงเทพมหานคร 10520 [DEMO]',
      createdBy: 'SEED',
      updatedBy: 'SEED',
    },
  });

  const branchCnx = await prisma.branch.upsert({
    where: { companyId_code: { companyId: company.id, code: 'BR-CNX' } },
    update: {},
    create: {
      companyId: company.id,
      code: 'BR-CNX',
      branchNo: '00001',
      nameTh: 'ศูนย์กระจายสินค้าเชียงใหม่ [DEMO]',
      nameEn: 'Chiang Mai Distribution Branch [DEMO]',
      isHeadOffice: false,
      province: 'เชียงใหม่',
      phone: '053-000-8402',
      address: '188 ถนนซุปเปอร์ไฮเวย์ ต.หนองป่าครั่ง อ.เมือง จ.เชียงใหม่ 50000 [DEMO]',
      createdBy: 'SEED',
      updatedBy: 'SEED',
    },
  });

  // 3. Factory & Departments
  await prisma.factory.upsert({
    where: { companyId_code: { companyId: company.id, code: 'FAC-BKK-01' } },
    update: {},
    create: {
      companyId: company.id,
      branchId: branchHq.id,
      code: 'FAC-BKK-01',
      nameTh: 'โรงงานผลิตน้ำดื่มลาดกระบัง สาย 1-3 [DEMO]',
      nameEn: 'Lat Krabang Bottling Plant [DEMO]',
      fdaLicenseNo: 'DEMO-อย-10-1-00000',
      createdBy: 'SEED',
      updatedBy: 'SEED',
    },
  });

  const departments = [
    { code: 'DEPT-PROD', nameTh: 'ฝ่ายผลิตและซ่อมบำรุง [DEMO]', nameEn: 'Production & Maintenance [DEMO]' },
    { code: 'DEPT-QA', nameTh: 'ฝ่ายควบคุมคุณภาพและ GMP [DEMO]', nameEn: 'Quality & GMP [DEMO]' },
    { code: 'DEPT-SALES', nameTh: 'ฝ่ายขายและลูกค้าสัมพันธ์ [DEMO]', nameEn: 'Sales & CRM [DEMO]' },
    { code: 'DEPT-FIN', nameTh: 'ฝ่ายบัญชีและการเงิน [DEMO]', nameEn: 'Finance & Accounting [DEMO]' },
  ];
  for (const dept of departments) {
    await prisma.department.upsert({
      where: { companyId_code: { companyId: company.id, code: dept.code } },
      update: {},
      create: { companyId: company.id, ...dept, createdBy: 'SEED', updatedBy: 'SEED' },
    });
  }

  // 4. Permissions
  const permMap = new Map<string, string>();
  for (const p of PERMISSION_DEFINITIONS) {
    const row = await prisma.permission.upsert({
      where: { code: p.code },
      update: { module: p.module, page: p.page, action: p.action, description: p.description },
      create: p,
    });
    permMap.set(p.code, row.id);
  }

  // 5. Roles
  const roleDefs: Array<{
    code: string;
    nameTh: string;
    nameEn: string;
    description: string;
    dataScope: DataScope;
    isSystem: boolean;
    perms: string[];
  }> = [
    {
      code: 'SYSTEM_ADMIN',
      nameTh: 'ผู้ดูแลระบบสูงสุด [DEMO]',
      nameEn: 'System Administrator [DEMO]',
      description: 'สิทธิ์เข้าถึงทุกโมดูลและทุกบริษัทในระบบ',
      dataScope: DataScope.ALL_COMPANIES,
      isSystem: true,
      perms: PERMISSION_DEFINITIONS.map((p) => p.code),
    },
    {
      code: 'BRANCH_MANAGER',
      nameTh: 'ผู้จัดการสาขา [DEMO]',
      nameEn: 'Branch Manager [DEMO]',
      description: 'จัดการข้อมูลลูกค้าและสินค้าภายในสาขาที่ได้รับมอบหมาย',
      dataScope: DataScope.ASSIGNED_BRANCHES,
      isSystem: false,
      perms: [
        'dashboard.read',
        'company.read',
        'branch.read',
        'factory.read',
        'department.read',
        'uom.read',
        'product.read',
        'product.create',
        'product.update',
        'product.export',
        'supplier.read',
        'warehouse.read',
        'inventory.read',
        'inventory.receive',
        'inventory.issue',
        'inventory.transfer',
        'inventory.count',
        'customer.read',
        'customer.create',
        'customer.update',
        'customer.deactivate',
        'customer.export',
      ],
    },
    {
      code: 'QA_VIEWER',
      nameTh: 'ผู้ตรวจสอบคุณภาพ (อ่านอย่างเดียว) [DEMO]',
      nameEn: 'QA Viewer (Read-only) [DEMO]',
      description: 'ดูข้อมูลหลักและประวัติ Audit Log โดยไม่สามารถแก้ไขข้อมูลได้',
      dataScope: DataScope.COMPANY,
      isSystem: false,
      perms: [
        'dashboard.read',
        'company.read',
        'branch.read',
        'factory.read',
        'uom.read',
        'product.read',
        'supplier.read',
        'warehouse.read',
        'inventory.read',
        'customer.read',
        'audit.read',
      ],
    },
    {
      code: 'SALES_BRANCH_B',
      nameTh: 'พนักงานขายสาขาเชียงใหม่ [DEMO]',
      nameEn: 'Chiang Mai Branch Sales [DEMO]',
      description: 'เข้าถึงและจัดการเฉพาะลูกค้าของสาขาเชียงใหม่ (BR-CNX)',
      dataScope: DataScope.ASSIGNED_BRANCHES,
      isSystem: false,
      perms: [
        'dashboard.read',
        'branch.read',
        'product.read',
        'warehouse.read',
        'inventory.read',
        'customer.read',
        'customer.create',
        'customer.update',
      ],
    },
  ];

  const roleMap = new Map<string, string>();
  for (const r of roleDefs) {
    const role = await prisma.role.upsert({
      where: { code: r.code },
      update: {},
      create: {
        code: r.code,
        nameTh: r.nameTh,
        nameEn: r.nameEn,
        description: r.description,
        dataScope: r.dataScope,
        isSystem: r.isSystem,
        createdBy: 'SEED',
        updatedBy: 'SEED',
      },
    });
    roleMap.set(r.code, role.id);

    for (const code of r.perms) {
      const permId = permMap.get(code);
      if (permId) {
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId: permId } },
          update: {},
          create: { roleId: role.id, permissionId: permId },
        });
      }
    }
  }

  // 6. Demo Users (Argon2id hashes)
  const usersSeed = [
    {
      email: 'admin@demo.smartwater.local',
      password: 'DemoAdmin#2026!',
      fullName: 'คุณสมชาย ผู้ดูแลระบบ [DEMO]',
      userType: UserType.EXECUTIVE,
      roleCode: 'SYSTEM_ADMIN',
      branchIds: [branchHq.id, branchCnx.id],
    },
    {
      email: 'manager@demo.smartwater.local',
      password: 'DemoManager#2026!',
      fullName: 'คุณวิภา ผู้จัดการสาขากรุงเทพฯ [DEMO]',
      userType: UserType.OFFICE,
      roleCode: 'BRANCH_MANAGER',
      branchIds: [branchHq.id],
    },
    {
      email: 'viewer@demo.smartwater.local',
      password: 'DemoViewer#2026!',
      fullName: 'คุณธนา ผู้ตรวจสอบคุณภาพ [DEMO]',
      userType: UserType.PRODUCTION,
      roleCode: 'QA_VIEWER',
      branchIds: [branchHq.id, branchCnx.id],
    },
    {
      email: 'sales.cnx@demo.smartwater.local',
      password: 'DemoSalesB#2026!',
      fullName: 'คุณนภา ฝ่ายขายเชียงใหม่ [DEMO]',
      userType: UserType.OFFICE,
      roleCode: 'SALES_BRANCH_B',
      branchIds: [branchCnx.id],
    },
  ];

  for (const u of usersSeed) {
    const hash = await argon2.hash(u.password, { type: argon2.argon2id });
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        companyId: company.id,
        email: u.email,
        passwordHash: hash,
        fullName: u.fullName,
        userType: u.userType,
        createdBy: 'SEED',
        updatedBy: 'SEED',
      },
    });

    const roleId = roleMap.get(u.roleCode);
    if (roleId) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId } },
        update: {},
        create: { userId: user.id, roleId },
      });
    }

    for (const branchId of u.branchIds) {
      await prisma.userBranchScope.upsert({
        where: { userId_branchId: { userId: user.id, branchId } },
        update: {},
        create: { userId: user.id, branchId, createdBy: 'SEED' },
      });
    }
  }

  // 7. Units of Measure, Categories, Brands
  const uoms = [
    { code: 'BTL', nameTh: 'ขวด', nameEn: 'Bottle' },
    { code: 'PACK', nameTh: 'แพ็ก', nameEn: 'Pack' },
    { code: 'CASE', nameTh: 'ลัง', nameEn: 'Case' },
    { code: 'JUG20L', nameTh: 'ถัง 20 ลิตร', nameEn: '20L Jug' },
    { code: 'PALLET', nameTh: 'พาเลท', nameEn: 'Pallet' },
  ];
  const uomMap = new Map<string, string>();
  for (const u of uoms) {
    const row = await prisma.unitOfMeasure.upsert({ where: { code: u.code }, update: {}, create: u });
    uomMap.set(u.code, row.id);
  }

  const categories = [
    { code: 'CAT-PET', nameTh: 'น้ำดื่มบรรจุขวด PET', nameEn: 'PET Bottled Water' },
    { code: 'CAT-JUG', nameTh: 'น้ำดื่มถังหมุนเวียน 20 ลิตร', nameEn: '20L Returnable Jug' },
    { code: 'CAT-CUP', nameTh: 'น้ำดื่มบรรจุถ้วย', nameEn: 'Cup Water' },
    { code: 'CAT-OEM', nameTh: 'น้ำดื่มรับจ้างผลิต OEM', nameEn: 'OEM Private Label' },
  ];
  const catMap = new Map<string, string>();
  for (const c of categories) {
    const row = await prisma.productCategory.upsert({ where: { code: c.code }, update: {}, create: c });
    catMap.set(c.code, row.id);
  }

  const brands = [
    { code: 'BRD-SW', nameTh: 'สมาร์ทวอเตอร์ [DEMO]', nameEn: 'SmartWater [DEMO]', isOemBrand: false },
    { code: 'BRD-ALP', nameTh: 'อควาเพียว [DEMO]', nameEn: 'AquaPure [DEMO]', isOemBrand: false },
    { code: 'BRD-OEM-HOTEL', nameTh: 'โรงแรมแกรนด์รีสอร์ท (OEM) [DEMO]', nameEn: 'Grand Resort OEM [DEMO]', isOemBrand: true },
  ];
  const brandMap = new Map<string, string>();
  for (const b of brands) {
    const row = await prisma.brand.upsert({ where: { code: b.code }, update: {}, create: b });
    brandMap.set(b.code, row.id);
  }

  // 8. Products
  const products = [
    {
      sku: 'SW-PET-350',
      barcode: '8859000003501',
      nameTh: 'น้ำดื่มสมาร์ทวอเตอร์ 350 มล. [DEMO]',
      nameEn: 'SmartWater 350ml PET [DEMO]',
      categoryCode: 'CAT-PET',
      brandCode: 'BRD-SW',
      uomCode: 'BTL',
      productType: ProductType.BOTTLED_WATER,
      volumeMl: 350,
      standardPrice: '5.50',
      standardCost: '2.40',
      fdaRegNo: 'DEMO-10-1-00001',
      isReturnable: false,
    },
    {
      sku: 'SW-PET-600',
      barcode: '8859000006007',
      nameTh: 'น้ำดื่มสมาร์ทวอเตอร์ 600 มล. [DEMO]',
      nameEn: 'SmartWater 600ml PET [DEMO]',
      categoryCode: 'CAT-PET',
      brandCode: 'BRD-SW',
      uomCode: 'BTL',
      productType: ProductType.BOTTLED_WATER,
      volumeMl: 600,
      standardPrice: '7.00',
      standardCost: '3.10',
      fdaRegNo: 'DEMO-10-1-00002',
      isReturnable: false,
    },
    {
      sku: 'SW-PET-1500',
      barcode: '8859000015009',
      nameTh: 'น้ำดื่มสมาร์ทวอเตอร์ 1,500 มล. [DEMO]',
      nameEn: 'SmartWater 1500ml PET [DEMO]',
      categoryCode: 'CAT-PET',
      brandCode: 'BRD-SW',
      uomCode: 'BTL',
      productType: ProductType.BOTTLED_WATER,
      volumeMl: 1500,
      standardPrice: '12.00',
      standardCost: '5.20',
      fdaRegNo: 'DEMO-10-1-00003',
      isReturnable: false,
    },
    {
      sku: 'SW-PACK-600X12',
      barcode: '8859000060120',
      nameTh: 'น้ำดื่มสมาร์ทวอเตอร์ 600 มล. แพ็ก 12 ขวด [DEMO]',
      nameEn: 'SmartWater 600ml Pack 12 [DEMO]',
      categoryCode: 'CAT-PET',
      brandCode: 'BRD-SW',
      uomCode: 'PACK',
      productType: ProductType.BOTTLED_WATER,
      volumeMl: 7200,
      standardPrice: '55.00',
      standardCost: '36.00',
      fdaRegNo: 'DEMO-10-1-00002',
      isReturnable: false,
    },
    {
      sku: 'SW-JUG-20L',
      barcode: '8859000020003',
      nameTh: 'น้ำดื่มถังหมุนเวียน 20 ลิตร (ถัง PC) [DEMO]',
      nameEn: 'SmartWater 20L Returnable Jug [DEMO]',
      categoryCode: 'CAT-JUG',
      brandCode: 'BRD-SW',
      uomCode: 'JUG20L',
      productType: ProductType.RETURNABLE_JUG,
      volumeMl: 20000,
      standardPrice: '20.00',
      standardCost: '6.50',
      fdaRegNo: 'DEMO-10-1-00004',
      isReturnable: true,
    },
    {
      sku: 'AP-PET-500',
      barcode: '8859000050008',
      nameTh: 'น้ำดื่มอควาเพียว 500 มล. [DEMO]',
      nameEn: 'AquaPure 500ml PET [DEMO]',
      categoryCode: 'CAT-PET',
      brandCode: 'BRD-ALP',
      uomCode: 'BTL',
      productType: ProductType.BOTTLED_WATER,
      volumeMl: 500,
      standardPrice: '6.50',
      standardCost: '2.95',
      fdaRegNo: 'DEMO-10-1-00005',
      isReturnable: false,
    },
    {
      sku: 'SW-CUP-220',
      barcode: '8859000022007',
      nameTh: 'น้ำดื่มบรรจุถ้วย 220 มล. ลัง 48 ถ้วย [DEMO]',
      nameEn: 'SmartWater 220ml Cup Case 48 [DEMO]',
      categoryCode: 'CAT-CUP',
      brandCode: 'BRD-SW',
      uomCode: 'CASE',
      productType: ProductType.BOTTLED_WATER,
      volumeMl: 10560,
      standardPrice: '95.00',
      standardCost: '58.00',
      fdaRegNo: 'DEMO-10-1-00006',
      isReturnable: false,
    },
    {
      sku: 'OEM-GR-350',
      barcode: '8859000099011',
      nameTh: 'น้ำดื่มแกรนด์รีสอร์ท 350 มล. (OEM) [DEMO]',
      nameEn: 'Grand Resort 350ml OEM [DEMO]',
      categoryCode: 'CAT-OEM',
      brandCode: 'BRD-OEM-HOTEL',
      uomCode: 'CASE',
      productType: ProductType.OEM_PRODUCT,
      volumeMl: 8400,
      standardPrice: '110.00',
      standardCost: '64.00',
      fdaRegNo: 'DEMO-10-1-00007',
      isReturnable: false,
    },
  ];

  for (const p of products) {
    await prisma.product.upsert({
      where: { sku: p.sku },
      update: {},
      create: {
        companyId: company.id,
        sku: p.sku,
        barcode: p.barcode,
        nameTh: p.nameTh,
        nameEn: p.nameEn,
        categoryId: catMap.get(p.categoryCode)!,
        brandId: brandMap.get(p.brandCode)!,
        baseUnitId: uomMap.get(p.uomCode)!,
        productType: p.productType,
        volumeMl: p.volumeMl,
        standardPrice: p.standardPrice,
        standardCost: p.standardCost,
        fdaRegNo: p.fdaRegNo,
        isReturnable: p.isReturnable,
        createdBy: 'SEED',
        updatedBy: 'SEED',
      },
    });
  }

  // 9. Customers (3 in HQ-BKK, 3 in BR-CNX for branch-scope verification)
  const customers = [
    {
      branchId: branchHq.id,
      code: 'CUST-BKK-001',
      nameTh: 'บริษัท สุขุมวิท ซุปเปอร์มาร์เก็ต จำกัด [DEMO]',
      nameEn: 'Sukhumvit Supermarket Co., Ltd. [DEMO]',
      customerType: CustomerType.CORPORATE,
      taxId: '0105560001001',
      phone: '02-111-0001',
      email: 'ap@demo-bkk1.local',
      billingAddress: '123 ถนนสุขุมวิท เขตวัฒนา กรุงเทพมหานคร 10110 [DEMO]',
      province: 'กรุงเทพมหานคร',
      creditLimit: '150000.00',
      paymentTermDays: 30,
    },
    {
      branchId: branchHq.id,
      code: 'CUST-BKK-002',
      nameTh: 'โรงแรมแกรนด์รีสอร์ท กรุงเทพ [DEMO]',
      nameEn: 'Grand Resort Bangkok [DEMO]',
      customerType: CustomerType.OEM,
      taxId: '0105560001002',
      phone: '02-111-0002',
      email: 'purchasing@demo-bkk2.local',
      billingAddress: '456 ถนนพระราม 4 เขตคลองเตย กรุงเทพมหานคร 10110 [DEMO]',
      province: 'กรุงเทพมหานคร',
      creditLimit: '300000.00',
      paymentTermDays: 45,
    },
    {
      branchId: branchHq.id,
      code: 'CUST-BKK-003',
      nameTh: 'ร้านค้าปลีกบางนา มินิมาร์ท [DEMO]',
      nameEn: 'Bangna Minimart [DEMO]',
      customerType: CustomerType.INDIVIDUAL,
      phone: '081-000-0003',
      billingAddress: '78 ซอยบางนา-ตราด 21 เขตบางนา กรุงเทพมหานคร 10260 [DEMO]',
      province: 'กรุงเทพมหานคร',
      creditLimit: '0.00',
      paymentTermDays: 0,
    },
    {
      branchId: branchCnx.id,
      code: 'CUST-CNX-001',
      nameTh: 'หจก. ล้านนา ดิสทริบิวชั่น [DEMO]',
      nameEn: 'Lanna Distribution Ltd., Part. [DEMO]',
      customerType: CustomerType.DISTRIBUTOR,
      taxId: '0503560002001',
      phone: '053-222-0001',
      email: 'order@demo-cnx1.local',
      billingAddress: '88 ถนนนิมมานเหมินท์ ต.สุเทพ อ.เมือง จ.เชียงใหม่ 50200 [DEMO]',
      province: 'เชียงใหม่',
      creditLimit: '200000.00',
      paymentTermDays: 30,
    },
    {
      branchId: branchCnx.id,
      code: 'CUST-CNX-002',
      nameTh: 'บริษัท เชียงใหม่ รีสอร์ท กรุ๊ป จำกัด [DEMO]',
      nameEn: 'Chiang Mai Resort Group [DEMO]',
      customerType: CustomerType.CORPORATE,
      taxId: '0505560002002',
      phone: '053-222-0002',
      billingAddress: '200 ถนนห้วยแก้ว ต.ช้างเผือก อ.เมือง จ.เชียงใหม่ 50300 [DEMO]',
      province: 'เชียงใหม่',
      creditLimit: '120000.00',
      paymentTermDays: 30,
    },
    {
      branchId: branchCnx.id,
      code: 'CUST-CNX-003',
      nameTh: 'ร้านน้ำดื่มแม่ริม [DEMO]',
      nameEn: 'Mae Rim Water Shop [DEMO]',
      customerType: CustomerType.INDIVIDUAL,
      phone: '089-000-0006',
      billingAddress: '55 หมู่ 2 ต.ริมใต้ อ.แม่ริม จ.เชียงใหม่ 50180 [DEMO]',
      province: 'เชียงใหม่',
      creditLimit: '10000.00',
      paymentTermDays: 7,
    },
  ];

  for (const c of customers) {
    await prisma.customer.upsert({
      where: { companyId_code: { companyId: company.id, code: c.code } },
      update: {},
      create: {
        companyId: company.id,
        branchId: c.branchId,
        code: c.code,
        nameTh: c.nameTh,
        nameEn: c.nameEn,
        customerType: c.customerType,
        taxId: c.taxId,
        phone: c.phone,
        email: c.email,
        billingAddress: c.billingAddress,
        shippingAddress: c.billingAddress,
        province: c.province,
        creditLimit: c.creditLimit,
        paymentTermDays: c.paymentTermDays,
        createdBy: 'SEED',
        updatedBy: 'SEED',
      },
    });
  }

  // 10. Effective-dated Tax Rates & System Configs
  await prisma.taxRate.upsert({
    where: { code: 'VAT7' },
    update: {},
    create: {
      companyId: company.id,
      code: 'VAT7',
      nameTh: 'ภาษีมูลค่าเพิ่ม 7% [DEMO]',
      nameEn: 'VAT 7% [DEMO]',
      ratePercent: '7.0000',
      effectiveFrom: new Date('2025-01-01T00:00:00.000Z'),
    },
  });

  await prisma.taxRate.upsert({
    where: { code: 'VAT0' },
    update: {},
    create: {
      companyId: company.id,
      code: 'VAT0',
      nameTh: 'ภาษีมูลค่าเพิ่ม 0% [DEMO]',
      nameEn: 'VAT 0% [DEMO]',
      ratePercent: '0.0000',
      effectiveFrom: new Date('2025-01-01T00:00:00.000Z'),
    },
  });

  await prisma.systemConfig.upsert({
    where: { configKey: 'FDA_REGULATION_REF' },
    update: {},
    create: {
      configKey: 'FDA_REGULATION_REF',
      configValue: 'MOPH Notification No. 462 B.E. 2568 & GMP 420 (Pending QA Verification)',
      description: 'Active regulatory reference for sealed drinking water quality specifications',
      updatedBy: 'SEED',
    },
  });

  // 11. Phase 01: Unit Conversions
  const unitConversions = [
    { from: 'PACK', to: 'BTL', factor: '12.0000' },
    { from: 'CASE', to: 'BTL', factor: '24.0000' },
    { from: 'PALLET', to: 'PACK', factor: '60.0000' },
  ];
  for (const uc of unitConversions) {
    const fromId = uomMap.get(uc.from);
    const toId = uomMap.get(uc.to);
    if (fromId && toId) {
      await prisma.unitConversion.upsert({
        where: { fromUnitId_toUnitId: { fromUnitId: fromId, toUnitId: toId } },
        update: {},
        create: { fromUnitId: fromId, toUnitId: toId, factor: uc.factor },
      });
    }
  }

  // 12. Phase 01: Suppliers [DEMO]
  const suppliers = [
    {
      code: 'SUP-PET-001',
      nameTh: 'บริษัท ไทยพลาสติก พรีฟอร์ม จำกัด [DEMO]',
      nameEn: 'Thai Plastic Preform Co., Ltd. [DEMO]',
      supplierType: SupplierType.PACKAGING,
      taxId: '0105560009001',
      phone: '02-333-9001',
      email: 'sales@demo-preform.local',
      address: '111 นิคมอุตสาหกรรมบางพลี จ.สมุทรปราการ 10540 [DEMO]',
      paymentTermDays: 30,
    },
    {
      code: 'SUP-LBL-002',
      nameTh: 'หจก. สยามการพิมพ์ฉลาก [DEMO]',
      nameEn: 'Siam Label Printing [DEMO]',
      supplierType: SupplierType.PACKAGING,
      taxId: '0103560009002',
      phone: '02-333-9002',
      email: 'order@demo-label.local',
      address: '222 ถนนพระราม 2 เขตบางขุนเทียน กรุงเทพมหานคร 10150 [DEMO]',
      paymentTermDays: 30,
    },
    {
      code: 'SUP-RO-003',
      nameTh: 'บริษัท อควา เทคโนโลยี เอ็นจิเนียริ่ง จำกัด [DEMO]',
      nameEn: 'Aqua Technology Engineering [DEMO]',
      supplierType: SupplierType.EQUIPMENT,
      taxId: '0105560009003',
      phone: '02-333-9003',
      email: 'service@demo-aquatech.local',
      address: '333 ถนนวิภาวดีรังสิต เขตจตุจักร กรุงเทพมหานคร 10900 [DEMO]',
      paymentTermDays: 45,
    },
  ];
  for (const s of suppliers) {
    await prisma.supplier.upsert({
      where: { companyId_code: { companyId: company.id, code: s.code } },
      update: {},
      create: { companyId: company.id, ...s, createdBy: 'SEED', updatedBy: 'SEED' },
    });
  }

  // 13. Phase 01: Warehouses [DEMO]
  const warehousesDef = [
    { code: 'WH-RAW-BKK', branchId: branchHq.id, nameTh: 'คลังวัตถุดิบและเคมีภัณฑ์ (กทม.) [DEMO]', nameEn: 'Raw Material Warehouse BKK [DEMO]', warehouseType: WarehouseType.RAW_MATERIAL },
    { code: 'WH-PKG-BKK', branchId: branchHq.id, nameTh: 'คลังบรรจุภัณฑ์ ขวด/ฝา/ฉลาก (กทม.) [DEMO]', nameEn: 'Packaging Warehouse BKK [DEMO]', warehouseType: WarehouseType.PACKAGING },
    { code: 'WH-FG-BKK', branchId: branchHq.id, nameTh: 'คลังสินค้าสำเร็จรูป กรุงเทพฯ [DEMO]', nameEn: 'Finished Goods Warehouse BKK [DEMO]', warehouseType: WarehouseType.FINISHED_GOODS },
    { code: 'WH-JUG-BKK', branchId: branchHq.id, nameTh: 'คลังถังหมุนเวียน 20 ลิตร (กทม.) [DEMO]', nameEn: 'Returnable 20L Jug Warehouse BKK [DEMO]', warehouseType: WarehouseType.RETURNABLE_CONTAINER },
    { code: 'WH-FG-CNX', branchId: branchCnx.id, nameTh: 'คลังสินค้าสำเร็จรูป เชียงใหม่ [DEMO]', nameEn: 'Finished Goods Warehouse CNX [DEMO]', warehouseType: WarehouseType.FINISHED_GOODS },
  ];
  const whMap = new Map<string, string>();
  for (const w of warehousesDef) {
    const row = await prisma.warehouse.upsert({
      where: { companyId_code: { companyId: company.id, code: w.code } },
      update: {},
      create: { companyId: company.id, ...w, createdBy: 'SEED', updatedBy: 'SEED' },
    });
    whMap.set(w.code, row.id);
  }

  // 14. Phase 01: Initial Stock Lots, Balances & Ledger [DEMO]
  const prod600 = await prisma.product.findUnique({ where: { sku: 'SW-PET-600' } });
  const prodJug = await prisma.product.findUnique({ where: { sku: 'SW-JUG-20L' } });
  const whFgBkk = whMap.get('WH-FG-BKK');
  const whJugBkk = whMap.get('WH-JUG-BKK');
  const whFgCnx = whMap.get('WH-FG-CNX');

  if (prod600 && prodJug && whFgBkk && whJugBkk && whFgCnx) {
    const lotSeedDefs = [
      {
        product: prod600,
        warehouseId: whFgBkk,
        lotNumber: 'LOT-600-261201-REL',
        barcode: 'LOT8859000006001',
        qcStatus: QcStatus.RELEASED,
        expiresAt: new Date('2027-12-01T00:00:00.000Z'),
        qty: '2400.0000',
        reorderPoint: '500.0000',
        safetyStock: '200.0000',
        idem: 'SEED-RCV-LOT-600-REL',
      },
      {
        product: prod600,
        warehouseId: whFgBkk,
        lotNumber: 'LOT-600-261202-QUAR',
        barcode: 'LOT8859000006002',
        qcStatus: QcStatus.QUARANTINED,
        expiresAt: new Date('2027-12-02T00:00:00.000Z'),
        qty: '300.0000',
        reorderPoint: '0.0000',
        safetyStock: '0.0000',
        idem: 'SEED-RCV-LOT-600-QUAR',
      },
      {
        product: prod600,
        warehouseId: whFgCnx,
        lotNumber: 'LOT-600-261201-CNX',
        barcode: 'LOT8859000006003',
        qcStatus: QcStatus.RELEASED,
        expiresAt: new Date('2027-12-01T00:00:00.000Z'),
        qty: '960.0000',
        reorderPoint: '300.0000',
        safetyStock: '120.0000',
        idem: 'SEED-RCV-LOT-600-CNX',
      },
      {
        product: prodJug,
        warehouseId: whJugBkk,
        lotNumber: 'LOT-JUG-261201-REL',
        barcode: 'LOT8859000020001',
        qcStatus: QcStatus.RELEASED,
        expiresAt: new Date('2027-06-01T00:00:00.000Z'),
        qty: '450.0000',
        reorderPoint: '100.0000',
        safetyStock: '50.0000',
        idem: 'SEED-RCV-LOT-JUG-REL',
      },
    ];

    for (const item of lotSeedDefs) {
      const lot = await prisma.stockLot.upsert({
        where: {
          companyId_productId_lotNumber: {
            companyId: company.id,
            productId: item.product.id,
            lotNumber: item.lotNumber,
          },
        },
        update: {},
        create: {
          companyId: company.id,
          productId: item.product.id,
          lotNumber: item.lotNumber,
          barcode: item.barcode,
          qcStatus: item.qcStatus,
          manufacturedAt: new Date('2026-12-01T00:00:00.000Z'),
          expiresAt: item.expiresAt,
          createdBy: 'SEED',
        },
      });

      const existingMovement = await prisma.stockMovement.findUnique({
        where: { idempotencyKey: item.idem },
      });
      if (!existingMovement) {
        await prisma.stockBalance.upsert({
          where: {
            warehouseId_productId_lotId: {
              warehouseId: item.warehouseId,
              productId: item.product.id,
              lotId: lot.id,
            },
          },
          update: {},
          create: {
            warehouseId: item.warehouseId,
            productId: item.product.id,
            lotId: lot.id,
            qtyOnHand: item.qty,
            qtyReserved: '0.0000',
            reorderPoint: item.reorderPoint,
            safetyStock: item.safetyStock,
          },
        });

        await prisma.stockMovement.create({
          data: {
            companyId: company.id,
            movementNo: `MOV-${item.lotNumber}`,
            movementType: StockMovementType.RECEIVE,
            warehouseId: item.warehouseId,
            productId: item.product.id,
            lotId: lot.id,
            unitId: item.product.baseUnitId,
            qty: item.qty,
            baseQty: item.qty,
            unitCost: item.product.standardCost,
            totalCost: (Number(item.qty) * Number(item.product.standardCost)).toFixed(2),
            balanceAfter: item.qty,
            referenceNo: 'INIT-SEED-DEMO',
            notes: 'ยอดตั้งต้นระบบ [DEMO]',
            idempotencyKey: item.idem,
            createdBy: 'SEED',
          },
        });
      }
    }
  }
}
