import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const shots = 'docs/screenshots/experiments-v2';
mkdirSync(shots, { recursive: true });

async function plays(video: import('@playwright/test').Locator) {
  await expect(video).toBeVisible();
  const result = await video.evaluate(async (element: HTMLVideoElement) => {
    await new Promise<void>((resolve, reject) => {
      if (element.readyState >= 1) return resolve();
      element.addEventListener('loadedmetadata', () => resolve(), { once: true });
      element.addEventListener('error', () => reject(new Error('video error')), { once: true });
      setTimeout(() => reject(new Error('metadata timeout')), 12000);
    });
    await element.play();
    await new Promise(resolve => setTimeout(resolve, 650));
    return { duration: element.duration, time: element.currentTime, ready: element.readyState };
  });
  expect(result.duration).toBeGreaterThan(5);
  expect(result.time).toBeGreaterThan(0);
  expect(result.ready).toBeGreaterThanOrEqual(2);
}

test('published experiment remains separate and its original MP4 plays', async ({ page, request }) => {
  const response = await request.get('/api/experiments');
  expect(response.status()).toBe(200);
  const published = (await response.json()).data;
  expect(published.length).toBeGreaterThan(0);
  await page.goto('/experiments');
  await expect(page.locator('.exv2-card')).toHaveCount(published.length);
  await expect(page.locator('.exv2-demo-content')).toHaveCount(0);
  await expect(page.locator('.exv2-hero-bottles img')).toHaveCount(3);
  for (const image of await page.locator('.exv2-hero-bottles img').all()) expect(await image.getAttribute('src')).toMatch(/^\/assets\/products-redesign\/bottles\//);
  await expect(page.locator('.exv2-manage')).toHaveCount(0);
  await page.locator('.exv2-video-button').click();
  await plays(page.locator('.exv2-player video'));
  await page.getByRole('textbox', { name: 'Search experiments…' }).fill('not-a-real-experiment');
  await expect(page.locator('.exv2-card')).toHaveCount(0);
  await page.getByRole('textbox', { name: 'Search experiments…' }).fill('');
  await expect(page.locator('.exv2-card')).toHaveCount(published.length);
  expect((await request.get('/api/admin/experiments')).status()).toBe(401);
});

test('both supplied schematic clips play only in explicitly enabled local preview', async ({ page, request }) => {
  await page.goto('/experiments?demo=1');
  await expect(page.locator('.exv2-demo-content')).toBeVisible();
  await expect(page.locator('.exv2-card')).toHaveCount(1);
  await expect(page.locator('.exv2-demo-list button')).toHaveCount(2);
  await plays(page.locator('.exv2-demo-detail video'));
  await page.locator('.exv2-demo-list button').last().click();
  await plays(page.locator('.exv2-demo-detail video'));
  for (const name of ['burger.mp4', 'chili.mp4']) {
    const response = await request.get(`/__dev/experiments-v2/${name}`, { headers: { Range: 'bytes=0-1023' } });
    expect(response.status()).toBe(206);
    expect((await response.body()).length).toBe(1024);
  }
  await page.getByRole('button', { name: 'Hide demo recipes' }).click();
  await expect(page.locator('.exv2-demo-content')).toHaveCount(0);
});

for (const [lang, width, height, name] of [['ar', 1672, 940, 'arabic-desktop'], ['en', 1672, 940, 'english-desktop'], ['en', 390, 844, 'english-mobile']] as const) {
  test(`${name} layout and screenshot`, async ({ page }) => {
    await page.addInitScript(value => localStorage.setItem('saucelab.language', value), lang);
    await page.setViewportSize({ width, height });
    await page.goto('/experiments?demo=1');
    await expect(page.locator('.exv2-card')).toHaveCount(1);
    await expect(page.locator('.exv2-demo-list button')).toHaveCount(2);
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
  });
}

test('YouTube records keep the embedded player and direct fallback', async ({ page }) => {
  await page.route('**/api/experiments', async route => {
    const original = await route.fetch();
    const body = await original.json();
    const record = structuredClone(body.data[0]);
    record.localVideo = null; record.youtubeId = 'dQw4w9WgXcQ';
    await route.fulfill({ json: { data: [record] } });
  });
  await page.goto('/experiments');
  await expect(page.locator('.exv2-card')).toHaveCount(1);
  await page.locator('.exv2-video-button').click();
  await expect(page.locator('.exv2-player iframe')).toHaveAttribute('src', /youtube-nocookie.com\/embed\//);
  await expect(page.locator('.exv2-youtube')).toHaveAttribute('href', /youtube.com\/watch\?v=/);
});
