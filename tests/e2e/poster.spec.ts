import { readFile, writeFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { mockNetwork } from './mocks';

const poster = (page: Page) => page.getByTestId('poster');
const preview = (page: Page) => page.getByRole('img', { name: /^Poster preview/ });
const marker = (page: Page) => page.locator('.maplibregl-marker');

async function openApp(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(marker(page)).toBeVisible();
  await expect(page.getByText('Loading the map…')).toHaveCount(0);
  await page.waitForTimeout(1500);
}

async function exportFile(page: Page, format: string) {
  await page.getByRole('button', { name: format, exact: true }).click();
  const downloading = page.waitForEvent('download', { timeout: 60_000 });
  const failed = page.getByText(/Please try again\.$/).waitFor({ timeout: 60_000 }).then(async () => {
    throw new Error(`Export failed: ${await page.getByText(/Please try again\.$/).textContent()}`);
  });
  failed.catch(() => {});
  await page.getByRole('button', { name: 'Get poster' }).click();
  const download = await Promise.race([downloading, failed]);
  return { name: download.suggestedFilename(), data: await readFile(await download.path()) };
}

/** Share of pixels that clearly differ once both images are scaled to the same small size. */
function difference(page: Page, first: Buffer, second: Buffer) {
  return page.evaluate(
    async (sources) => {
      const [a, b] = await Promise.all(
        sources.map(async (source) => {
          const image = new Image();
          image.src = source;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = 300;
          canvas.height = Math.round((300 * image.height) / image.width);
          const ctx = canvas.getContext('2d')!;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
          return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        }),
      );
      let changed = 0;
      for (let i = 0; i < a.length; i += 4) {
        if (Math.max(...[0, 1, 2].map((c) => Math.abs(a[i + c] - (b[i + c] ?? 999)))) > 24) changed++;
      }
      return changed / (a.length / 4);
    },
    [first, second].map((png) => `data:image/png;base64,${png.toString('base64')}`),
  );
}

for (const { size, width, height, layout, theme, font } of [
  { size: /^A4/, width: 2480, height: 3508, layout: /^Classic Standard/, theme: 'Coral', font: 'Elegant' },
  { size: /^A3/, width: 3508, height: 4960, layout: /^Minimal Edgeless/, theme: 'Parchment', font: 'Impact' },
  { size: /^Square/, width: 3000, height: 3000, layout: /^Framed/, theme: 'Midnight', font: 'Modern' },
]) {
  test(`export matches the preview: ${width} x ${height}`, async ({ page }) => {
    await mockNetwork(page);
    await openApp(page);
    await page.getByRole('button', { name: size }).click();
    await page.getByRole('button', { name: layout }).click();
    await page.getByRole('button', { name: theme, exact: true }).click();
    await page.getByRole('button', { name: font, exact: true }).click();
    await page.getByLabel('Show Kiesel on the poster').check();
    await expect(preview(page)).toHaveAccessibleName(/Kiesel the pebble$/);
    for (const [name, value] of [
      ['Title size', '200'], ['Title letter spacing', '40'], ['Subtitle size', '90'],
      ['Subtitle letter spacing', '0'], ['Coordinates size', '70'], ['Coordinates letter spacing', '12'],
    ]) {
      await page.getByRole('slider', { name, exact: true }).fill(value);
    }
    await page.waitForTimeout(2000);

    const shown = await poster(page).screenshot({ path: test.info().outputPath('preview.png') });
    const { name, data } = await exportFile(page, 'png');
    await writeFile(test.info().outputPath('export.png'), data);
    expect(name).toBe('map-poster-lochhausen.png');
    await expect(page.getByText('Your poster is ready.')).toBeVisible();
    expect([data.readUInt32BE(16), data.readUInt32BE(20)]).toEqual([width, height]);
    // Smoothing along edges accounts for up to 5%. A different map area changes about half the squares.
    expect(await difference(page, shown, data)).toBeLessThan(0.07);
  });
}

test('PDF is A4 and the chosen font loads', async ({ page }) => {
  await mockNetwork(page);
  await openApp(page);
  await page.getByRole('button', { name: 'Elegant', exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => [...document.fonts].some((f) => f.family.includes('Playfair Display') && f.status === 'loaded')))
    .toBe(true);
  const { data } = await exportFile(page, 'pdf');
  const [width, height] = data.toString('latin1').match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/)!.slice(1).map(Number);
  expect((width / 72) * 25.4).toBeCloseTo(210, 1);
  expect((height / 72) * 25.4).toBeCloseTo(297, 1);
});

test('the pin and coordinates stay on the place when the map moves', async ({ page }) => {
  await mockNetwork(page);
  await openApp(page);
  const before = (await marker(page).boundingBox())!;
  const map = (await page.getByTestId('poster-map').boundingBox())!;
  const [x, y] = [map.x + map.width / 2, map.y + map.height * 0.75];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 100, y, { steps: 10 });
  // Hold still so that the map does not keep gliding.
  await page.waitForTimeout(300);
  await page.mouse.up();
  await page.waitForTimeout(500);

  const after = (await marker(page).boundingBox())!;
  expect(after.x - before.x).toBeGreaterThan(80);
  await expect(preview(page)).toHaveAccessibleName(/48\.1802° N \/ 11\.4058° E/);

  await page.getByRole('button', { name: 'Move place to map centre' }).click();
  await expect(preview(page)).not.toHaveAccessibleName(/11\.4058° E/);
});

test('search runs on Enter, works from the keyboard and reports problems', async ({ page }) => {
  await mockNetwork(page);
  const queries: string[] = [];
  await page.route('**/api/geocode?*', (route) => {
    const query = new URL(route.request().url()).searchParams.get('q')!;
    queries.push(query);
    if (query === 'broken') return route.fulfill({ status: 502, json: {} });
    return route.fulfill({ json: query === 'nowhere' ? [] : [{ id: 1, name: 'Rio de Janeiro, Brazil', lat: -22.9068, lng: -43.1729 }] });
  });
  await openApp(page);
  const input = page.getByRole('searchbox');

  await input.pressSequentially('broken');
  await page.waitForTimeout(800);
  expect(queries).toEqual([]);
  await input.press('Enter');
  await expect(page.getByText('Search is not available right now')).toBeVisible();

  await input.fill('nowhere');
  await input.press('Enter');
  await expect(page.getByText('No places found')).toBeVisible();

  await input.fill('Rio');
  await input.press('Enter');
  await expect(page.getByRole('button', { name: /Rio de Janeiro/ })).toBeVisible();
  await input.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(preview(page)).toHaveAccessibleName('Poster preview: RIO DE JANEIRO, BRAZIL, 22.9068° S / 43.1729° W');
});

test('a failed map tile stops the export with a message', async ({ page }) => {
  await mockNetwork(page, { failTiles: true });
  await openApp(page);
  await page.getByRole('button', { name: 'Get poster' }).click();
  await expect(page.getByText('Part of the map could not be loaded.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Get poster' })).toBeEnabled();
  await expect(page.locator('body > .maplibregl-map')).toHaveCount(0);
});

test('security headers allow everything the app needs', async ({ page }) => {
  const unexpected = await mockNetwork(page);
  const blocked: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) blocked.push(message.text());
  });
  const response = await page.goto('/');
  expect(response!.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(response!.headers()['x-content-type-options']).toBe('nosniff');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(marker(page)).toBeVisible();
  await exportFile(page, 'pdf');
  expect(blocked).toEqual([]);
  expect(unexpected).toEqual([]);
  expect((await page.request.get('/_next/image?url=%2Ffavicon.ico&w=64&q=75')).status()).toBe(404);
});

test('the interface uses its own font', async ({ page }) => {
  await mockNetwork(page);
  await openApp(page);
  await expect(page.getByRole('heading', { name: 'MapPoster' })).toHaveCSS('font-family', /^"?Geist/);
  await expect
    .poll(() => page.evaluate(() => [...document.fonts].some((f) => /^"?Geist"?$/.test(f.family) && f.status === 'loaded')))
    .toBe(true);
});

test('the opening screen introduces the app and stays until Start is pressed', async ({ page }) => {
  await mockNetwork(page);
  const intro = page.getByRole('dialog', { name: 'MapPoster' });
  await page.goto('/');
  await expect(intro).toContainText('turn its map into a poster');
  await expect(intro.locator('[data-kiesel]')).not.toHaveCSS('animation-name', 'none');
  await expect(page.locator('dialog:modal')).toBeVisible();
  for (let press = 0; press < 3; press++) await page.keyboard.press('Escape');
  await page.mouse.click(5, 5);
  await page.waitForTimeout(6000);
  await expect(page.locator('dialog:modal')).toBeVisible();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(intro.locator('[data-kiesel]')).toHaveCSS('animation-name', 'none');
  await intro.getByRole('button', { name: 'Start' }).click();
  await expect(intro).toHaveCount(0);
  await expect(page.getByRole('searchbox')).toBeVisible();
});

test('fits a phone screen', async ({ page }) => {
  await mockNetwork(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await openApp(page);
  const box = (await poster(page).boundingBox())!;
  expect(box.height).toBeGreaterThan(250);
  await expect(page.getByRole('button', { name: 'Get poster' })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
