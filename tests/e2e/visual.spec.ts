import fs from 'node:fs';
import path from 'node:path';
import { test, expect, type Page } from '@playwright/test';

async function prepare(page: Page, theme: 'light' | 'dark') {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme });
  await page.addInitScript((value) => {
    localStorage.setItem('theme', value);
  }, theme);
  await page.route(/\/_vercel\//, (route) => route.abort());
}

test.describe('visual regression', () => {
  test.beforeEach(async ({}, testInfo) => {
    testInfo.skip(
      !['chromium', 'Pixel 7'].includes(testInfo.project.name),
      'Visual baselines are maintained for desktop Chromium and Pixel 7.',
    );
    if (process.env.CI && process.platform === 'linux' && testInfo.config.updateSnapshots !== 'all') {
      const linuxBaseline = path.join(
        path.dirname(testInfo.file),
        'visual.spec.ts-snapshots',
        `hero-dark-${testInfo.project.name}-linux.png`,
      );
      testInfo.skip(
        !fs.existsSync(linuxBaseline),
        'Linux baselines have not been generated; the Windows CI job runs the visual regression tests.',
      );
    }
  });

  for (const theme of ['dark', 'light'] as const) {
    test(`home hero in ${theme} theme @visual`, async ({ page }) => {
      await prepare(page, theme);
      await page.goto('/');
      await expect(page.locator('html')).toHaveClass(new RegExp(theme));
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('.hero-card img')).toBeVisible();
      await expect(page.locator('.hero-card')).toHaveScreenshot(`hero-${theme}.png`, {
        animations: 'disabled',
        maxDiffPixelRatio: 0.02,
      });
    });
  }

  test('recommendations section @visual', async ({ page }) => {
    await prepare(page, 'dark');
    await page.goto('/pt-br');
    const section = page.locator('#testimonials');
    await section.scrollIntoViewIfNeeded();
    await page.evaluate(() => document.fonts.ready);
    await expect(section).toHaveScreenshot('testimonials-dark.png', {
      animations: 'disabled',
      maxDiffPixelRatio: 0.02,
    });
  });
});
