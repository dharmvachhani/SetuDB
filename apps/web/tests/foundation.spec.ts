import { test, expect } from '@playwright/test';
test('real first-owner setup, login, workspace creation, logout and recovery', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Set up your gateway' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('setup.png'), fullPage: true });
  await page.getByLabel('Setup token').fill('test-only-setup-token-'.repeat(4));
  await page.getByLabel('Owner name').fill('Test owner');
  await page.getByLabel('Email', { exact: true }).fill('owner@example.test');
  await page.getByLabel('Password', { exact: true }).fill('test-password-12345');
  await page.getByRole('button', { name: 'Create owner', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to SetuDB' })).toBeVisible();
  await page.getByLabel('Email', { exact: true }).fill('owner@example.test');
  await page.getByLabel('Password', { exact: true }).fill('test-password-12345');
  await page.getByLabel('Password', { exact: true }).fill('wrong-password-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Sign-in failed');
  await page.getByLabel('Password', { exact: true }).fill('test-password-12345');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Check connection' }).click();
  await expect(page.getByRole('status')).toHaveText('Ready');
  await page.getByRole('button', { name: 'Workspaces', exact: true }).click();
  await page.getByLabel('Workspace name').fill('My workspace');
  await page.getByRole('button', { name: 'Create workspace', exact: true }).click();
  await expect(page.getByText('My workspace', { exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('workspace.png'), fullPage: true });
  await page.getByRole('button', { name: 'Connections', exact: true }).click();
  await page.getByRole('button', { name: 'Add connection' }).click();
  await page.getByLabel('Connection name').fill('Demo');
  await page.getByLabel('Connection method').selectOption('sqlite');
  await page.getByLabel('SQLite filename').fill('example.db');
  await page.getByRole('button', { name: 'Save connection' }).click();
  await page.getByRole('button', { name: 'Test', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Connection successful.');
  await page.getByRole('button', { name: 'Sync schema' }).click();
  await expect(page.getByRole('status')).toHaveText('Schema synchronized.');
  await page.getByRole('button', { name: 'Explore schema' }).click();
  await page.getByLabel('Search tables').fill('missing');
  await expect(page.getByText('No matching tables.')).toBeVisible();
  await page.getByLabel('Search tables').fill('events');
  await page.getByText('main.events', { exact: true }).first().click();
  await expect(page.getByRole('cell', { name: 'INTEGER', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Open Context Studio' }).click();
  await page.getByRole('button', { name: 'Generate descriptions and relationships' }).click();
  await expect(page.getByRole('textbox', { name: 'Column descriptions', exact: true })).toHaveValue(
    /events.*id/,
  );
  await page.getByLabel('Business description', { exact: true }).fill('Operations reporting');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText('Version 1 · draft')).toBeVisible();
  await page.getByRole('button', { name: 'Approve version' }).click();
  await expect(page.getByText('Version 2 · approved')).toBeVisible();
  await page.getByRole('button', { name: 'Previous version' }).click();
  await expect(page.getByText('Version 1 · draft')).toBeVisible();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Connection name').fill('Updated');
  await page.getByRole('button', { name: 'Save connection' }).click();
  await expect(page.getByRole('heading', { name: 'Updated' })).toBeVisible();
  await page.getByRole('button', { name: 'Disable', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Test', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Enable', exact: true }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm deletion' }).click();
  await expect(page.getByRole('status')).toHaveText('Connection deleted.');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to SetuDB' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Sign in to SetuDB' })).toBeVisible();
  const reclaim = await page.request.post('/api/setup', {
    headers: { origin: 'http://127.0.0.1:4410' },
    data: {},
  });
  expect(reclaim.status()).toBe(409);
});
