import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('home', () => {
  test('hero shows name, role and CTAs @smoke', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Thiago Pivatto' })).toBeVisible();
    await expect(page.getByText('Senior QA Engineer').first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Download CV/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Get in touch|Fale comigo|Contactar/i }).first()).toBeVisible();
  });

  test('CV download returns PDF', async ({ request }) => {
    const res = await request.get('/cv/Thiago_Pivatto_Senior_QA_Engineer.pdf');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type'] || '').toContain('pdf');
  });

  test('locale switcher sets lang @smoke', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'PT', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
    await page.getByRole('button', { name: 'ES', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  });

  test('axe has zero violations @a11y', async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const results = await new AxeBuilder({ page }).analyze();
    await testInfo.attach('axe-violations', {
      body: Buffer.from(String(results.violations.length)),
      contentType: 'text/plain',
    });
    expect(results.violations).toEqual([]);
  });
});
