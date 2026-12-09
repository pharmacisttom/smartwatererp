"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.PERMISSION_DEFINITIONS = void 0;
exports.seedDatabase = seedDatabase;
const client_1 = require("@prisma/client");
const argon2 = __importStar(require("argon2"));
function assertSafeSeedEnvironment() {
    const nodeEnv = (process.env.NODE_ENV ?? '').toLowerCase();
    const dbUrl = (process.env.DATABASE_URL ?? '').toLowerCase();
    if (nodeEnv === 'production' || dbUrl.includes('prod')) {
        throw new Error('BLOCKED: Refusing to run synthetic seed against production environment or database.');
    }
}
exports.PERMISSION_DEFINITIONS = [
    { code: 'dashboard.read', module: 'dashboard', page: 'overview', action: 'read', description: 'View dashboard KPIs' },
    { code: 'company.read', module: 'master', page: 'companies', action: 'read', description: 'View companies' },
    { code: 'company.create', module: 'master', page: 'companies', action: 'create', description: 'Create company' },
    { code: 'company.update', module: 'master', page: 'companies', action: 'update', description: 'Update company' },
    { code: 'company.deactivate', module: 'master', page: 'companies', action: 'deactivate', description: 'Deactivate company' },
    { code: 'branch.read', module: 'master', page: 'branches', action: 'read', description: 'View branches' },
    { code: 'branch.create', module: 'master', page: 'branches', action: 'create', description: 'Create branch' },
    { code: 'branch.update', module: 'master', page: 'branches', action: 'update', description: 'Update branch' },
    { code: 'branch.deactivate', module: 'master', page: 'branches', action: 'deactivate', description: 'Deactivate branch' },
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
];
async function seedDatabase(prisma) {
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
    const permMap = new Map();
    for (const p of exports.PERMISSION_DEFINITIONS) {
        const row = await prisma.permission.upsert({
            where: { code: p.code },
            update: { module: p.module, page: p.page, action: p.action, description: p.description },
            create: p,
        });
        permMap.set(p.code, row.id);
    }
    // 5. Roles
    const roleDefs = [
        {
            code: 'SYSTEM_ADMIN',
            nameTh: 'ผู้ดูแลระบบสูงสุด [DEMO]',
            nameEn: 'System Administrator [DEMO]',
            description: 'สิทธิ์เข้าถึงทุกโมดูลและทุกบริษัทในระบบ',
            dataScope: client_1.DataScope.ALL_COMPANIES,
            isSystem: true,
            perms: exports.PERMISSION_DEFINITIONS.map((p) => p.code),
        },
        {
            code: 'BRANCH_MANAGER',
            nameTh: 'ผู้จัดการสาขา [DEMO]',
            nameEn: 'Branch Manager [DEMO]',
            description: 'จัดการข้อมูลลูกค้าและสินค้าภายในสาขาที่ได้รับมอบหมาย',
            dataScope: client_1.DataScope.ASSIGNED_BRANCHES,
            isSystem: false,
            perms: [
                'dashboard.read',
                'company.read',
                'branch.read',
                'product.read',
                'product.create',
                'product.update',
                'product.export',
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
            dataScope: client_1.DataScope.COMPANY,
            isSystem: false,
            perms: ['dashboard.read', 'company.read', 'branch.read', 'product.read', 'customer.read', 'audit.read'],
        },
        {
            code: 'SALES_BRANCH_B',
            nameTh: 'พนักงานขายสาขาเชียงใหม่ [DEMO]',
            nameEn: 'Chiang Mai Branch Sales [DEMO]',
            description: 'เข้าถึงและจัดการเฉพาะลูกค้าของสาขาเชียงใหม่ (BR-CNX)',
            dataScope: client_1.DataScope.ASSIGNED_BRANCHES,
            isSystem: false,
            perms: ['dashboard.read', 'branch.read', 'product.read', 'customer.read', 'customer.create', 'customer.update'],
        },
    ];
    const roleMap = new Map();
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
            userType: client_1.UserType.EXECUTIVE,
            roleCode: 'SYSTEM_ADMIN',
            branchIds: [branchHq.id, branchCnx.id],
        },
        {
            email: 'manager@demo.smartwater.local',
            password: 'DemoManager#2026!',
            fullName: 'คุณวิภา ผู้จัดการสาขากรุงเทพฯ [DEMO]',
            userType: client_1.UserType.OFFICE,
            roleCode: 'BRANCH_MANAGER',
            branchIds: [branchHq.id],
        },
        {
            email: 'viewer@demo.smartwater.local',
            password: 'DemoViewer#2026!',
            fullName: 'คุณธนา ผู้ตรวจสอบคุณภาพ [DEMO]',
            userType: client_1.UserType.PRODUCTION,
            roleCode: 'QA_VIEWER',
            branchIds: [branchHq.id, branchCnx.id],
        },
        {
            email: 'sales.cnx@demo.smartwater.local',
            password: 'DemoSalesB#2026!',
            fullName: 'คุณนภา ฝ่ายขายเชียงใหม่ [DEMO]',
            userType: client_1.UserType.OFFICE,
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
    const uomMap = new Map();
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
    const catMap = new Map();
    for (const c of categories) {
        const row = await prisma.productCategory.upsert({ where: { code: c.code }, update: {}, create: c });
        catMap.set(c.code, row.id);
    }
    const brands = [
        { code: 'BRD-SW', nameTh: 'สมาร์ทวอเตอร์ [DEMO]', nameEn: 'SmartWater [DEMO]', isOemBrand: false },
        { code: 'BRD-ALP', nameTh: 'อควาเพียว [DEMO]', nameEn: 'AquaPure [DEMO]', isOemBrand: false },
        { code: 'BRD-OEM-HOTEL', nameTh: 'โรงแรมแกรนด์รีสอร์ท (OEM) [DEMO]', nameEn: 'Grand Resort OEM [DEMO]', isOemBrand: true },
    ];
    const brandMap = new Map();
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
            productType: client_1.ProductType.BOTTLED_WATER,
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
            productType: client_1.ProductType.BOTTLED_WATER,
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
            productType: client_1.ProductType.BOTTLED_WATER,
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
            productType: client_1.ProductType.BOTTLED_WATER,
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
            productType: client_1.ProductType.RETURNABLE_JUG,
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
            productType: client_1.ProductType.BOTTLED_WATER,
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
            productType: client_1.ProductType.BOTTLED_WATER,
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
            productType: client_1.ProductType.OEM_PRODUCT,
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
                categoryId: catMap.get(p.categoryCode),
                brandId: brandMap.get(p.brandCode),
                baseUnitId: uomMap.get(p.uomCode),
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
            customerType: client_1.CustomerType.CORPORATE,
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
            customerType: client_1.CustomerType.OEM,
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
            customerType: client_1.CustomerType.INDIVIDUAL,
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
            customerType: client_1.CustomerType.DISTRIBUTOR,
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
            customerType: client_1.CustomerType.CORPORATE,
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
            customerType: client_1.CustomerType.INDIVIDUAL,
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
}
async function main() {
    if (process.argv.includes('--test') && process.env.TEST_DATABASE_URL) {
        process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    }
    const prisma = new client_1.PrismaClient();
    try {
        await seedDatabase(prisma);
        console.log('SmartWater ERP [DEMO] seed completed successfully.');
    }
    finally {
        await prisma.$disconnect();
    }
}
if (require.main === module) {
    main().catch((err) => {
        console.error(err);
        process.exit(1);
    });
}
//# sourceMappingURL=seed.js.map