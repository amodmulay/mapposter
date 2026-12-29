import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { today } from '../../src/lib/admin/stats';
import { sampleStats } from '../sampleStats';
import { mockNetwork } from './mocks';

type Event = Record<string, unknown> & { name: string };

async function recordEvents(page: Page) {
  const events: Event[] = [];
  await page.route('**/api/events', (route) => {
    events.push(route.request().postDataJSON());
    return route.fulfill({ status: 204 });
  });
  return events;
}

async function openApp(page: Page, path = '/') {
  await page.goto(path);
  // The opening screen, if this version of the app has one.
  const start = page.getByRole('button', { name: 'Start', exact: true });
  if (await start.isVisible()) await start.click();
  await expect(page.locator('.maplibregl-marker')).toBeVisible();
}

test('counts a visit without storing anything until the visitor agrees', async ({ page }) => {
  await mockNetwork(page);
  const events = await recordEvents(page);
  await page.route('**/api/geocode?*', (route) =>
    route.fulfill({ json: [{ id: 1, name: 'Via Privata 5, Rome, Italy', lat: 41.9, lng: 12.5, area: { name: 'Rome', country: 'IT' } }] }));
  await openApp(page, '/?utm_source=newsletter');
  await expect.poll(() => events.map(({ name }) => name)).toEqual(['visit']);
  expect(events[0]).toMatchObject({ utmSource: 'newsletter', visitorId: null });
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);

  await page.getByRole('button', { name: 'Allow' }).click();
  await expect(page.getByRole('region', { name: 'Statistics' })).toBeHidden();
  await page.getByRole('searchbox').fill('Via Privata 5');
  await page.getByRole('searchbox').press('Enter');
  await page.getByRole('button', { name: /Via Privata/ }).click();
  await page.getByRole('button', { name: 'Midnight', exact: true }).click();
  await page.getByRole('button', { name: 'Parchment', exact: true }).click();
  const download = page.waitForEvent('download', { timeout: 60_000 });
  await page.getByRole('button', { name: 'Get poster' }).click();
  await download;

  await expect.poll(() => events.map(({ name }) => name)).toEqual(['visit', 'search', 'place', 'design', 'export_start', 'export']);
  expect(events[5]).toMatchObject({ theme: 'parchment', size: 'a4', format: 'png', area: { name: 'Rome', country: 'IT' } });
  expect(events[5].visitorId).toMatch(/^[0-9a-f-]{36}$/);
  expect(new Set(events.map(({ visitId }) => visitId)).size).toBe(1);
  expect(JSON.stringify(events)).not.toContain('Privata');

  // Saying no on the privacy page deletes the number.
  await page.goto('/privacy');
  await page.getByRole('button', { name: 'No thanks' }).click();
  expect(await page.evaluate(() => ({ ...localStorage }))).toEqual({ 'mapposter.statistics': 'no' });
  await openApp(page);
  await expect(page.getByRole('region', { name: 'Statistics' })).toBeHidden();
  await expect.poll(() => events.at(-1)).toMatchObject({ name: 'visit', visitorId: null });
});

test('the dashboard needs a sign-in and shows, filters and exports the figures', async ({ page }) => {
  await mockNetwork(page);
  const calls: Record<string, unknown>[] = [];
  let admin = false;
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  await page.route('https://supabase.test/**', (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (request.url().includes('/auth/v1/token')) {
      if (request.postDataJSON().password !== 'right') {
        return route.fulfill({ status: 400, headers: cors, json: { code: 'invalid_credentials', message: 'Invalid login credentials' } });
      }
      const user = { id: 'a', aud: 'authenticated', email: 'admin@example.com', app_metadata: {}, user_metadata: {}, created_at: '' };
      return route.fulfill({ headers: cors, json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, user } });
    }
    if (request.url().includes('/rpc/mapposter_stats')) {
      calls.push(request.postDataJSON());
      return admin
        ? route.fulfill({ headers: cors, json: sampleStats(today()) })
        : route.fulfill({ status: 403, headers: cors, json: { code: '42501', message: 'not authorised' } });
    }
    return route.fulfill({ status: 204, headers: cors });
  });

  await page.goto('/admin');
  await page.getByLabel('Email').fill('admin@example.com');
  await page.getByLabel('Password').fill('wrong');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Invalid login credentials')).toBeVisible();
  expect(calls).toEqual([]);

  await page.getByLabel('Password').fill('right');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('This account is not an admin.')).toBeVisible();

  admin = true;
  await page.getByRole('button', { name: '7 days' }).click();
  await expect(page.getByRole('region', { name: 'Countries', exact: true })).toContainText('Germany');
  await expect(page.getByRole('region', { name: 'Overview' })).toContainText('▲ +100%');

  await page.getByLabel('Country').selectOption({ label: 'Italy' });
  await expect.poll(() => calls.at(-1)).toMatchObject({ p_country: 'IT', p_device: null });

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download report (CSV)' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^mapposter-audience-.*\.csv$/);
  expect(await readFile(await download.path(), 'utf8')).toContain('Places picked,"Rome, Italy",picks,70');

  // An admin's own visits are not counted.
  const events = await recordEvents(page);
  await openApp(page);
  await page.getByRole('button', { name: 'Midnight', exact: true }).click();
  await page.waitForTimeout(500);
  expect(events).toEqual([]);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/admin');
  await expect(page.getByRole('region', { name: 'When people visit' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});
