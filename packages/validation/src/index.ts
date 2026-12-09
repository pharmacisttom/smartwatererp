import { z } from 'zod';
import { PERMISSION_CODES } from '@smartwater/types';

export const thaiTaxIdSchema = z
  .string()
  .trim()
  .regex(/^\d{13}$/, 'เลขประจำตัวผู้เสียภาษีต้องเป็นตัวเลข 13 หลัก')
  .optional()
  .or(z.literal(''));

export const decimalAmountSchema = z
  .union([z.number(), z.string()])
  .transform((v) => (typeof v === 'string' ? v.trim() : v.toFixed(2)))
  .refine((v) => /^\d+(\.\d{1,4})?$/.test(v), 'จำนวนเงิน/มูลค่าต้องเป็นตัวเลขไม่ติดลบ')
  .refine((v) => Number(v) >= 0, 'ต้องมีค่ามากกว่าหรือเท่ากับ 0');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  sortBy: z.string().trim().max(50).optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  isActive: z
    .enum(['true', 'false', 'all'])
    .optional()
    .transform((v) => (v === 'true' ? true : v === 'false' ? false : undefined)),
});

export const loginSchema = z.object({
  email: z.string().trim().email('รูปแบบอีเมลไม่ถูกต้อง'),
  password: z.string().min(6, 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร').max(128),
});

export const dataScopeSchema = z.enum(['ALL_COMPANIES', 'COMPANY', 'ASSIGNED_BRANCHES', 'OWN_ONLY']);

export const createRoleSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[A-Z0-9_]+$/, 'รหัสบทบาทต้องเป็น A-Z, 0-9 หรือ _'),
  nameTh: z.string().trim().min(2).max(120),
  nameEn: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional(),
  dataScope: dataScopeSchema.default('ASSIGNED_BRANCHES'),
});

export const updateRoleSchema = createRoleSchema.partial().extend({
  version: z.coerce.number().int().min(1),
});

export const updateRolePermissionsSchema = z.object({
  permissionCodes: z.array(z.enum(PERMISSION_CODES)),
  version: z.coerce.number().int().min(1),
});

export const createCompanySchema = z.object({
  code: z.string().trim().min(2).max(30),
  nameTh: z.string().trim().min(2).max(200),
  nameEn: z.string().trim().min(2).max(200),
  taxId: thaiTaxIdSchema,
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().email().optional().or(z.literal('')),
  address: z.string().trim().max(500).optional(),
});

export const updateCompanySchema = createCompanySchema.partial().extend({
  version: z.coerce.number().int().min(1),
});

export const createBranchSchema = z.object({
  companyId: z.string().trim().min(1),
  code: z.string().trim().min(2).max(30),
  branchNo: z
    .string()
    .trim()
    .regex(/^\d{5}$/, 'รหัสสาขาทางภาษีต้องมี 5 หลัก เช่น 00000')
    .default('00000'),
  nameTh: z.string().trim().min(2).max(200),
  nameEn: z.string().trim().min(2).max(200),
  isHeadOffice: z.boolean().default(false),
  province: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(40).optional(),
  address: z.string().trim().max(500).optional(),
});

export const updateBranchSchema = createBranchSchema.partial().extend({
  version: z.coerce.number().int().min(1),
});

export const productTypeSchema = z.enum([
  'BOTTLED_WATER',
  'RETURNABLE_JUG',
  'OEM_PRODUCT',
  'PACKAGING',
  'RAW_MATERIAL',
]);

export const createProductSchema = z.object({
  companyId: z.string().trim().min(1).optional(),
  sku: z.string().trim().min(2).max(50),
  barcode: z.string().trim().max(64).optional().or(z.literal('')),
  nameTh: z.string().trim().min(2).max(200),
  nameEn: z.string().trim().min(2).max(200),
  categoryId: z.string().trim().min(1),
  brandId: z.string().trim().min(1),
  baseUnitId: z.string().trim().min(1),
  productType: productTypeSchema,
  volumeMl: z.coerce.number().int().min(0).max(100000).optional(),
  standardPrice: decimalAmountSchema,
  standardCost: decimalAmountSchema,
  fdaRegNo: z.string().trim().max(60).optional().or(z.literal('')),
  isReturnable: z.boolean().default(false),
  shelfLifeDays: z.coerce.number().int().min(1).max(3650).default(365),
});

export const updateProductSchema = createProductSchema.partial().extend({
  version: z.coerce.number().int().min(1),
});

export const customerTypeSchema = z.enum(['INDIVIDUAL', 'CORPORATE', 'DISTRIBUTOR', 'OEM']);

export const createCustomerSchema = z.object({
  companyId: z.string().trim().min(1).optional(),
  branchId: z.string().trim().min(1, 'กรุณาเลือกสาขาที่ดูแล'),
  code: z.string().trim().min(2).max(40),
  nameTh: z.string().trim().min(2).max(200),
  nameEn: z.string().trim().max(200).optional().or(z.literal('')),
  customerType: customerTypeSchema,
  taxId: thaiTaxIdSchema,
  phone: z.string().trim().min(6).max(40),
  email: z.string().trim().email().optional().or(z.literal('')),
  billingAddress: z.string().trim().min(4).max(500),
  shippingAddress: z.string().trim().max(500).optional().or(z.literal('')),
  province: z.string().trim().max(100).optional().or(z.literal('')),
  creditLimit: decimalAmountSchema.default('0.00'),
  paymentTermDays: z.coerce.number().int().min(0).max(365).default(0),
});

export const updateCustomerSchema = createCustomerSchema.partial().extend({
  version: z.coerce.number().int().min(1),
});
