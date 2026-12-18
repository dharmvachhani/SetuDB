import { test, expect } from '@playwright/test';
test('desktop navigation, readiness feedback and persisted theme', async ({ page }) => {
  await page.route('**/api/ready', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"ready"}' }),
  );
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Check connection' }).click();
  await expect(page.getByRole('status')).toHaveText('Ready');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByLabel('Color theme').selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});
test('mobile menu and unauthenticated workspaces', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/v1/workspaces', (r) =>
    r.fulfill({
      status: 401,
      contentType: 'application/json',
      body: '{"error":"unauthenticated"}',
    }),
  );
  await page.goto('/');
  await page.getByRole('button', { name: 'Toggle navigation' }).click();
  await page.getByRole('button', { name: 'Workspaces', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Sign in');
  await expect(page.getByRole('button', { name: 'Toggle navigation' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});
