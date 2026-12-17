import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { login } from './login';

test('requires a login and restricts the viewer, including direct writes', async ({ page }) => {
  await page.goto('/patients');
  await expect(page).toHaveURL(/\/login/);
  await login(page, 'Viewer');
  const header = page.getByRole('banner');
  await expect(header.getByText(/Viewer|Read Only/)).toHaveCount(0);
  await expect(header.getByRole('button', { name: 'Toggle theme' })).toHaveCount(0);
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole('button', { name: 'View Olivia Adams' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Actions' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Add patient|Edit |Delete / })).toHaveCount(0);
  }
  const write = await page.request.post('/api/patients', {
    headers: { 'x-careline': '1' },
    data: {},
  });
  expect(write.status()).toBe(403);
  await page.getByRole('button', { name: 'View Olivia Adams' }).click();
  await expect(page.getByRole('dialog')).toContainText('olivia.adams@example.com');
  await expect(page.getByRole('button', { name: 'Edit patient' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Logout' }).click();
  await expect(page).toHaveURL(/\/login/);
});

test('admin can navigate, search, create, edit from details and delete', async ({ page }) => {
  await login(page, 'Admin');
  const search = page.getByRole('textbox', { name: 'Search patients' });
  await page.getByRole('button', { name: 'Last Name' }).click();
  await expect(page.getByRole('columnheader', { name: 'Last Name' })).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page).toHaveURL(/page=2/);
  await page.goBack();
  await expect(page).toHaveURL(/page=1/);
  for (const name of ['Olivia Adams', 'Adams, Olivia']) {
    await search.fill(name);
    await expect(page).toHaveURL((url) => url.searchParams.get('search') === name);
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'View Olivia Adams' })).toBeVisible();
  }
  await expect(search).toBeFocused();
  await page.getByRole('button', { name: 'Clear search' }).click();
  await page.getByRole('button', { name: 'Add patient' }).click();
  const email = randomUUID() + '@example.com';
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('First name').fill('Alicia');
  await dialog.getByLabel('Last name').fill('Caretest');
  await dialog.getByLabel('Email address').fill(email);
  await dialog.getByLabel('Phone number').fill('4155550124');
  await dialog.getByLabel('Date of birth').fill('1992-06-13');
  await dialog.getByRole('button', { name: 'Create patient' }).click();
  await expect(dialog).toBeHidden();
  await search.fill(email);
  await page.getByRole('button', { name: 'View Alicia Caretest' }).click();
  await expect(dialog).toContainText('(415) 555-0124');
  await dialog.getByRole('button', { name: 'Edit patient' }).click();
  await dialog.getByLabel('First name').fill('Alina');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'Delete Alina Caretest' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete patient' }).click();
  await expect(page.getByRole('alertdialog')).toBeHidden();
  await expect(page.getByText('No matches for this search')).toBeVisible();
});
test('a real five-second token expires and clears the session', async ({ page }) => {
  await page.setExtraHTTPHeaders({ 'x-short-lived': 'true', 'x-no-chaos': 'true' });
  await login(page, 'Viewer');
  await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
  await expect(page.getByText('Session expired')).toBeVisible();
  expect((await page.context().cookies()).some((c) => c.name === 'careline_session')).toBe(false);
});
test('a persistent outage offers a working retry', async ({ page }) => {
  await page.route('**/api/patients?*', (route) =>
    route.fulfill({ status: 503, json: { message: 'Offline' } }),
  );
  await login(page, 'Viewer');
  await expect(page.getByText('Unable to load patients')).toBeVisible();
  await page.unroute('**/api/patients?*');
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('button', { name: 'View Olivia Adams' })).toBeVisible();
});
test('accessible responsive views and keyboard-operated dialog', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await login(page, 'Admin');
  const first = page.getByRole('button', { name: 'View Olivia Adams' });
  await expect(first).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const name of ['Add patient', 'Edit Olivia Adams', 'Delete Olivia Adams']) {
      await expect(page.getByRole('button', { name })).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    const results = await new AxeBuilder({ page }).analyze();
    expect(
      results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious'),
    ).toEqual([]);
  }
  await first.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(first).toBeFocused();
  const header = page.getByRole('banner');
  await expect(header.getByText(/Admin|Full Access/)).toHaveCount(0);
  await expect(header.getByRole('button', { name: 'Toggle theme' })).toHaveCount(0);
  await header.getByRole('button', { name: 'Logout' }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
});

test('keeps edits after a failed write and rolls the row back', async ({ page }) => {
  await login(page, 'Admin');
  await page.getByRole('button', { name: 'Edit Olivia Adams' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('First name').fill('Draft');
  await dialog.getByLabel('Email address').fill('james.anderson@example.com');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog.getByText('A patient with this email already exists')).toBeVisible();
  await dialog.getByLabel('Email address').fill('olivia.adams@example.com');
  let release!: () => void;
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/patients/*', async (route) => {
    if (route.request().method() !== 'PUT') return route.continue();
    await blocked;
    await route.fulfill({ status: 503, json: { message: 'Temporary interruption' } });
  });
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  try {
    await expect(page.locator('tbody')).toContainText('Draft');
  } finally {
    release();
  }
  await expect(dialog.getByText(/unable to save/i)).toBeVisible();
  await expect(dialog.getByLabel('First name')).toHaveValue('Draft');
  await expect(page.locator('tbody')).toContainText('Olivia');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('button', { name: 'View Olivia Adams' })).toBeVisible();
});

test('clears the session when the API returns 401 before the timer', async ({ page }) => {
  await login(page, 'Viewer');
  await expect(page.getByRole('button', { name: 'View Olivia Adams' })).toBeVisible();
  await page.route('**/api/patients?*', (route) =>
    route.fulfill({ status: 401, json: { message: 'Expired' } }),
  );
  await page.getByRole('button', { name: 'Refresh patients' }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText('Session expired')).toBeVisible();
});
