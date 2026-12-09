import { describe, expect, it } from 'vitest';
import {
  createBranchSchema,
  createCustomerSchema,
  createProductSchema,
  createRoleSchema,
  loginSchema,
} from '../index';

describe('@smartwater/validation', () => {
  it('validates login input', () => {
    expect(loginSchema.safeParse({ email: 'admin@demo.smartwater.local', password: 'DemoAdmin#2026!' }).success).toBe(true);
    expect(loginSchema.safeParse({ email: 'bad-email', password: '123' }).success).toBe(false);
  });

  it('enforces uppercase role codes and valid 5-digit branch tax codes', () => {
    expect(createRoleSchema.safeParse({ code: 'qa_viewer', nameTh: 'ก', nameEn: 'a' }).success).toBe(false);
    expect(createBranchSchema.safeParse({
      companyId: 'cmp-1',
      code: 'HQ-BKK',
      branchNo: '00000',
      nameTh: 'สำนักงานใหญ่',
      nameEn: 'Head Office',
    }).success).toBe(true);
    expect(createBranchSchema.safeParse({
      companyId: 'cmp-1',
      code: 'HQ-BKK',
      branchNo: '123',
      nameTh: 'สำนักงานใหญ่',
      nameEn: 'Head Office',
    }).success).toBe(false);
  });

  it('rejects negative product prices and invalid customer tax IDs', () => {
    expect(createProductSchema.safeParse({
      sku: 'SW-600',
      nameTh: 'น้ำดื่ม 600 มล.',
      nameEn: 'Drinking Water 600ml',
      categoryId: 'cat-1',
      brandId: 'brd-1',
      baseUnitId: 'uom-1',
      productType: 'BOTTLED_WATER',
      standardPrice: '-5.00',
      standardCost: '2.00',
    }).success).toBe(false);

    expect(createCustomerSchema.safeParse({
      branchId: 'br-1',
      code: 'CUST-001',
      nameTh: 'บริษัท เดโม จำกัด [DEMO]',
      customerType: 'CORPORATE',
      taxId: '12345',
      phone: '02-000-0000',
      billingAddress: 'Bangkok 10110',
    }).success).toBe(false);
  });
});
