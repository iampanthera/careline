import { expect, test, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { login } from './login';

async function removePatient(page: Page, name: string) {
  await page.getByRole('button', { name: 'Delete ' + name }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByRole('button', { name: 'Delete patient' }).click();
  await expect(dialog).toBeHidden();
}

test('logout needs confirmation and can be retried after a failed request', async ({ page }) => {
  await login(page, 'Viewer');
  const logout = page.getByRole('button', { name: 'Logout' });
  for (const failure of ['connection', 'error', 'unexpected reply']) {
    await page.route(
      '**/api/auth/logout',
      (route) => {
        if (failure === 'connection') return route.abort();
        if (failure === 'error')
          return route.fulfill({ status: 503, json: { message: 'Unavailable' } });
        return route.fulfill({ status: 200, json: { ok: false } });
      },
      { times: 1 },
    );
    await logout.click();
    await expect(page.getByText('Logout failed')).toBeVisible();
    await expect(page.getByText(/Your session may still be active/)).toBeVisible();
    await expect(page).toHaveURL(/\/patients/);
    await expect(logout).toBeEnabled();
    await page.reload();
    await expect(logout).toBeVisible();
  }
  await logout.click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto('/patients');
  await expect(page).toHaveURL(/\/login/);
});

test('a pending search preserves a newer sort in the URL and the table', async ({ page }) => {
  await login(page, 'Viewer');
  const sort = page.getByRole('button', { name: 'Added' });
  await expect(sort).toBeVisible();
  await page.getByRole('textbox', { name: 'Search patients' }).fill('olivia');
  await sort.click();
  await expect(page).toHaveURL(
    (url) =>
      url.searchParams.get('search') === 'olivia' && url.searchParams.get('sortBy') === 'createdAt',
  );
  await expect(page.getByRole('columnheader', { name: 'Added' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
  await expect(page.locator('tbody tr')).toHaveCount(1);
});

test('a saved row survives failed reads and can be opened and removed from the last page', async ({
  page,
}) => {
  await login(page, 'Admin');
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('button', { name: 'Add patient' }).click();
  const dialog = page.getByRole('dialog');
  const email = randomUUID() + '@example.com';
  await dialog.getByLabel('First name').fill('Tina');
  await dialog.getByLabel('Last name').fill('Wilsonford');
  await dialog.getByLabel('Email address').fill(email);
  await dialog.getByLabel('Phone number').fill('4155550124');
  await dialog.getByLabel('Date of birth').fill('1992-06-13');
  await page.route('**/api/patients?*', (route) =>
    route.fulfill({ status: 503, json: { message: 'Unavailable' } }),
  );
  await dialog.getByRole('button', { name: 'Create patient' }).click();
  await expect(page.getByText(/Couldn’t refresh records/)).toBeVisible();
  await page.route('**/api/patients/*', (route) =>
    route.fulfill({ status: 503, json: { message: 'Unavailable' } }),
  );
  await page.getByRole('button', { name: 'View Tina Wilsonford' }).click();
  await expect(dialog).toContainText(email);
  await expect(dialog.getByText(/may be out of date/)).toBeVisible();
  const edit = dialog.getByRole('button', { name: 'Edit patient' });
  await expect(edit).toBeDisabled();
  await page.unroute('**/api/patients/*');
  await dialog.getByRole('button', { name: 'Retry' }).click();
  await expect(edit).toBeEnabled();
  await page.keyboard.press('Escape');
  await page.unroute('**/api/patients?*');
  // The seed includes Aisha Wilson, who sorts before the new row.
  await page.goto('/patients?search=Wilson&page=2&limit=1');
  await removePatient(page, 'Tina Wilsonford');
  await expect(page).toHaveURL(/page=1/);
  await expect(page.getByRole('button', { name: 'View Aisha Wilson' })).toBeVisible();
});

test('two tabs must review a conflict before merging their edits', async ({ page, context }) => {
  await login(page, 'Admin');
  const email = randomUUID() + '@example.com';
  const result = await page.request.post('/api/patients', {
    headers: { 'x-careline': '1' },
    data: {
      firstName: 'Tess',
      lastName: 'Caretest',
      email,
      phoneNumber: '4155550124',
      dob: '1992-06-13',
    },
  });
  expect(result.status()).toBe(201);
  const other = await context.newPage();
  for (const tab of [page, other]) {
    await tab.goto('/patients?search=' + encodeURIComponent(email));
    await tab.getByRole('button', { name: 'Edit Tess Caretest' }).click();
  }
  const first = page.getByRole('dialog');
  const second = other.getByRole('dialog');
  await first.getByLabel('Phone number').fill('4155550100');
  await second.getByLabel('First name').fill('Sarah');
  await first.getByRole('button', { name: 'Save changes' }).click();
  await expect(first).toBeHidden();
  const save = second.getByRole('button', { name: 'Save changes' });
  await save.click();
  await expect(second.getByText(/Someone else updated this patient/)).toBeVisible();
  await expect(save).toBeDisabled();
  await expect(second.getByLabel('First name')).toHaveValue('Sarah');
  await second.getByRole('button', { name: 'Review latest' }).click();
  await expect(second.getByLabel('Phone number')).toHaveValue('4155550100');
  await expect(second.getByLabel('First name')).toHaveValue('Sarah');
  await save.click();
  await expect(second).toBeHidden();
  await page.reload();
  await expect(page.locator('tbody')).toContainText('(415) 555-0100');
  await removePatient(page, 'Sarah Caretest');
});

test('offline drafts can be cancelled and are never sent on reconnect', async ({
  page,
  context,
}) => {
  await login(page, 'Admin');
  await page.getByRole('button', { name: 'Edit Olivia Adams' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('First name').fill('Draft');
  let writes = 0;
  await page.route('**/api/patients/*', (route) => {
    if (route.request().method() !== 'PUT') return route.continue();
    writes++;
    return route.fulfill({ status: 503 });
  });
  await context.setOffline(true);
  await expect(dialog.getByText(/You’re offline/)).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await context.setOffline(false);
  const refreshed = page.waitForResponse(
    (response) => response.url().includes('/api/patients?') && response.ok(),
  );
  await page.getByRole('button', { name: 'Refresh patients' }).click();
  await refreshed;
  expect(writes).toBe(0);
});
