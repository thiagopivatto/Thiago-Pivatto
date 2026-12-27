import { test, expect } from '@playwright/test';

test('profile photo sits beside the name and scheduling opens a new tab', async ({ page, context }) => {
  await context.route(/calendly\.com/, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Calendly</h1>' }),
  );
  await page.goto('/');
  const heading = page.getByRole('heading', { level: 1, name: 'Thiago Pivatto' });
  const photo = page.locator('.hero-card').getByRole('img', { name: 'Thiago Pivatto' });
  await expect(photo).toBeVisible();
  const nameBox = await heading.boundingBox();
  const photoBox = await photo.boundingBox();
  expect(nameBox).not.toBeNull();
  expect(photoBox).not.toBeNull();
  expect(photoBox!.x + photoBox!.width).toBeLessThanOrEqual(nameBox!.x);
  expect(photoBox!.width).toBeLessThanOrEqual(112);

  await expect(page.locator('iframe[src*="calendly.com"]')).toHaveCount(0);
  const schedule = page.locator('#contact a[href*="calendly.com"]');
  await expect(schedule).toHaveCount(1);
  await expect(schedule).toHaveAttribute('target', '_blank');
  await page.waitForLoadState('load');
  await schedule.scrollIntoViewIfNeeded();
  await expect(page.locator('#contact .bento-card').first()).not.toHaveAttribute('data-reveal', 'pending');
  await schedule.evaluate(async (element) => {
    const card = element.closest('.bento-card');
    if (card) await Promise.all(card.getAnimations().map((animation) => animation.finished.catch(() => undefined)));
  });
  const popupPromise = page.waitForEvent('popup');
  await schedule.click();
  const popup = await popupPromise;
  await expect(popup).toHaveURL(/calendly\.com\/thiagopivatto\/30min/);
  await popup.close();
});

test('home page fits small phones, tablets and large screens', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/pt-br');
  for (const width of [320, 375, 768, 1024, 1440, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(1);
  }
});
