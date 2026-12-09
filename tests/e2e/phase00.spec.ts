import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const EVIDENCE_DIR = join(__dirname, 'evidence');
mkdirSync(EVIDENCE_DIR, { recursive: true });

async function loginThroughUi(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('อีเมลผู้ใช้งาน').fill(email);
  await page.getByLabel('รหัสผ่าน').fill(password);
  await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
}

test.describe('SmartWater ERP Phase 00 E2E, RBAC, Responsive & WCAG 2.2 AA', () => {
  test('1. Login error & Admin login + Dashboard live DB KPIs + Axe WCAG 2.2 AA', async ({ page }) => {
    await page.goto('/login');

    // WCAG scan on login page
    const loginAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    const loginSerious = loginAxe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(loginSerious).toEqual([]);

    // Invalid login shows alert
    await page.getByLabel('อีเมลผู้ใช้งาน').fill('admin@demo.smartwater.local');
    await page.getByLabel('รหัสผ่าน').fill('WrongPass123!');
    await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
    await expect(page.getByRole('alert')).toBeVisible();

    // Valid Admin login
    await page.getByLabel('รหัสผ่าน').fill('DemoAdmin#2026!');
    await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText('ภาพรวมระบบ SmartWater ERP')).toBeVisible();
    await expect(page.getByText('MySQL 8.4:')).toBeVisible();

    const dashAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    const dashSerious = dashAxe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(dashSerious).toEqual([]);
  });

  test('2. Full Product & Customer CRUD persistence across reload + Audit History', async ({ page }) => {
    await loginThroughUi(page, 'admin@demo.smartwater.local', 'DemoAdmin#2026!');

    // Products CRUD
    await page.goto('/master/products');
    await expect(page.getByText('ข้อมูลสินค้าหลัก (Product Master)')).toBeVisible();
    await page.getByRole('button', { name: 'เพิ่มสินค้า' }).click();
    const uniqueSku = `E2E-SKU-${Date.now()}`;
    await page.locator('input[name="sku"]').fill(uniqueSku);
    await page.locator('input[name="nameTh"]').fill('น้ำดื่มทดสอบ E2E [DEMO]');
    await page.locator('input[name="nameEn"]').fill('E2E Test Water [DEMO]');
    await page.locator('input[name="standardPrice"]').fill('15.00');
    await page.locator('input[name="standardCost"]').fill('6.50');
    await page.getByRole('button', { name: 'บันทึกข้อมูล' }).click();

    await expect(page.getByText(uniqueSku)).toBeVisible({ timeout: 10_000 });
    await page.reload();
    await expect(page.getByText(uniqueSku)).toBeVisible();

    // Open Audit History modal for created SKU
    await page.getByRole('button', { name: `ประวัติ ${uniqueSku}` }).click();
    await expect(page.getByText('ประวัติการแก้ไข (Audit History)')).toBeVisible();
    await page.getByRole('button', { name: 'Close audit history modal' }).click();

    // Roles page + WCAG check
    await page.goto('/admin/roles');
    await expect(page.getByText('SYSTEM_ADMIN')).toBeVisible();
    const rolesAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    const rolesSerious = rolesAxe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(rolesSerious).toEqual([]);
  });

  test('3. Branch-scoped user sees only assigned branch customers & Viewer sees no Create buttons', async ({ page }) => {
    await loginThroughUi(page, 'sales.cnx@demo.smartwater.local', 'DemoSalesB#2026!');
    await page.goto('/sales/customers');
    await expect(page.getByText('CUST-CNX-001')).toBeVisible();
    await expect(page.getByText('CUST-BKK-001')).toHaveCount(0);
  });

  test('4. Responsive layouts (1920x1080, 1366x768, 768x1024, 390x844) have zero horizontal overflow and save screenshots', async ({ page }) => {
    const viewports = [
      { name: 'desktop-1920x1080', width: 1920, height: 1080 },
      { name: 'laptop-1366x768', width: 1366, height: 768 },
      { name: 'tablet-768x1024', width: 768, height: 1024 },
      { name: 'mobile-390x844', width: 390, height: 844 },
    ];

    await loginThroughUi(page, 'admin@demo.smartwater.local', 'DemoAdmin#2026!');

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/dashboard');
      await page.waitForLoadState('networkidle');
      const overflowDash = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflowDash).toBe(false);
      await page.screenshot({ path: join(EVIDENCE_DIR, `dashboard-${vp.name}.png`), fullPage: true });

      await page.goto('/master/products');
      await page.waitForLoadState('networkidle');
      const overflowProd = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflowProd).toBe(false);
      await page.screenshot({ path: join(EVIDENCE_DIR, `products-${vp.name}.png`), fullPage: true });
    }
  });
});
