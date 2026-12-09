import { test, expect, type Page } from '@playwright/test';

async function loginAsAdmin(page: Page) {
  await page.goto('/login');
  await page.getByLabel('อีเมลผู้ใช้งาน').fill('admin@demo.smartwater.local');
  await page.getByLabel('รหัสผ่าน').fill('DemoAdmin#2026!');
  await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
}

test.describe('SmartWater ERP Phase 01 Master Data & Inventory E2E', () => {
  test('navigates Suppliers, Warehouses, Stock Balances, Ledger, and Counts', async ({ page }) => {
    await loginAsAdmin(page);

    await page.goto('/procurement/suppliers');
    await expect(page.getByText('SUP-PET-001')).toBeVisible();

    await page.goto('/inventory/warehouses');
    await expect(page.getByText('WH-FG-BKK')).toBeVisible();

    await page.goto('/inventory/stock');
    await expect(page.getByText('LOT-600-261201-REL')).toBeVisible();

    await page.goto('/inventory/ledger');
    await expect(page.getByText('MOV-LOT-600-261201-REL')).toBeVisible();

    await page.goto('/inventory/counts');
    await expect(page.getByText('ตรวจนับและปรับยอดสต็อก (Stock Counts)')).toBeVisible();
  });
});
