import { expect, type Page } from '@playwright/test';

export async function login(page: Page, role: 'Admin' | 'Viewer') {
  await page.goto('/login');
  await page.getByRole('button', { name: new RegExp(role) }).click();
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Patients', exact: true })).toBeVisible();
}
