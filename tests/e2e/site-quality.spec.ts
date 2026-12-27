import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const caseStudy = '/case-studies/banking-rounding-defect';

test.describe('site quality', () => {
  test('pages load without browser errors or CSP violations @smoke', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      (window as unknown as { cspViolations: string[] }).cspViolations = [];
      document.addEventListener('securitypolicyviolation', (event) => {
        (window as unknown as { cspViolations: string[] }).cspViolations.push(
          `${event.violatedDirective}: ${event.blockedURI}`,
        );
      });
    });

    const response = await page.goto('/pt-br');
    const csp = response?.headers()['content-security-policy'] ?? '';
    expect(csp).toContain("'nonce-");
    const scriptSrc = csp.split(';').find((d) => d.trim().startsWith('script-src ')) ?? '';
    expect(scriptSrc).not.toContain("'unsafe-inline'");

    await expect(page.getByRole('heading', { level: 1, name: 'Thiago Pivatto' })).toBeVisible();

    const theme = page.getByRole('button', { name: /^Tema:/ });
    await expect(theme).toBeVisible();
    await theme.click();

    const experience = page.locator('#experience article').first();
    await experience.getByRole('button', { name: 'Mostrar mais' }).click();
    await expect(experience.getByRole('button', { name: 'Mostrar menos' })).toBeVisible();

    const violations = await page.evaluate(
      () => (window as unknown as { cspViolations: string[] }).cspViolations,
    );
    expect(violations).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('recommendations expand and privacy page is reachable @smoke', async ({ page }) => {
    await page.goto('/pt-br');
    const section = page.locator('#testimonials');
    await expect(section.getByText('James Liddell')).toBeVisible();
    await expect(section.getByText('Paulo Ferreira')).toBeVisible();

    const first = section.locator('details').first();
    await first.locator('summary').click();
    await expect(first).toHaveAttribute('open', '');
    await expect(first.getByText(/defeito crítico de arredondamento/)).toBeVisible();

    await page.locator('footer').getByRole('link', { name: 'Política de privacidade' }).first().click();
    await expect(page).toHaveURL(/\/pt-br\/privacy$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Política de privacidade');

    await page.getByRole('button', { name: 'ES', exact: true }).click();
    await expect(page).toHaveURL(/\/es\/privacy$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Política de privacidad');
  });

  test('internal pages have unique localized metadata @links', async ({ page, request }) => {
    const titles = new Set<string>();
    for (const prefix of ['', '/pt-br', '/es']) {
      for (const route of [caseStudy, '/quality', '/privacy']) {
        await page.goto(`${prefix}${route}`);
        const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
        expect(canonical).toBe(`https://thiagopivatto.com${prefix}${route}`);
        titles.add(await page.title());
        await expect(page.locator('link[rel="alternate"][hreflang="pt-BR"]')).toHaveAttribute(
          'href',
          `https://thiagopivatto.com/pt-br${route}`,
        );
      }
    }
    expect(titles.size).toBe(9);

    const image = await request.get(`/pt-br${caseStudy}/opengraph-image`);
    expect(image.status()).toBe(200);
    expect(image.headers()['content-type']).toContain('image/png');
  });

  test('internal links and anchors resolve @links', async ({ page, request, baseURL }) => {
    test.skip(test.info().project.name !== 'chromium', 'Link checks run once in Chromium.');
    test.setTimeout(120000);

    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.ok()).toBeTruthy();
    const locations = [...(await sitemap.text()).matchAll(/<loc>(.*?)<\/loc>/g)].map(
      (match) => new URL(match[1]!).pathname,
    );
    expect(locations.length).toBeGreaterThan(0);

    const links = new Set<string>();
    for (const route of locations) {
      await page.goto(route);
      const hrefs = await page.locator('a[href]').evaluateAll((anchors) =>
        anchors.map((a) => (a as HTMLAnchorElement).href),
      );
      for (const href of hrefs) {
        const url = new URL(href);
        if (url.origin === new URL(baseURL!).origin) {
          links.add(url.pathname + url.hash);
        }
      }
    }

    const cache = new Map<string, string>();
    for (const link of links) {
      const [pathname, hash] = link.split('#');
      const key = pathname || '/';
      if (!cache.has(key)) {
        const response = await request.get(key);
        expect(response.status(), `GET ${key}`).toBeLessThan(400);
        const type = response.headers()['content-type'] ?? '';
        cache.set(key, type.includes('text/html') ? await response.text() : '');
      }
      if (hash) {
        const html = cache.get(key)!;
        expect(html, `Missing anchor ${link}`).toContain(`id="${decodeURIComponent(hash)}"`);
      }
    }
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`secondary pages are accessible in ${theme} theme @a11y`, async ({ page }, testInfo) => {
      await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme });
      await page.addInitScript((value) => localStorage.setItem('theme', value), theme);
      let count = 0;
      const violations: unknown[] = [];
      for (const route of ['/pt-br', `/pt-br${caseStudy}`, '/pt-br/privacy', '/pt-br/quality']) {
        await page.goto(route);
        const result = await new AxeBuilder({ page }).analyze();
        count += result.violations.length;
        for (const violation of result.violations) {
          violations.push({
            route,
            id: violation.id,
            targets: violation.nodes.map((node) => node.target),
          });
        }
      }
      await testInfo.attach('axe-violations', {
        body: Buffer.from(String(count)),
        contentType: 'text/plain',
      });
      expect(violations).toEqual([]);
    });
  }

  test('home page stays within performance budget @performance', async ({ page }, testInfo) => {
    test.skip(
      !['chromium', 'firefox', 'webkit'].includes(testInfo.project.name),
      'Performance budget runs on desktop browsers.',
    );
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const metrics = await page.evaluate(() => {
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
      const sameOrigin = resources.filter((r) => r.name.startsWith(location.origin));
      return {
        domContentLoaded: navigation.domContentLoadedEventEnd,
        load: navigation.loadEventEnd,
        decodedBytes: sameOrigin.reduce((sum, r) => sum + (r.decodedBodySize || 0), 0),
        scriptBytes: sameOrigin
          .filter((r) => r.initiatorType === 'script' || /\.js(?:\?|$)/.test(r.name))
          .reduce((sum, r) => sum + (r.decodedBodySize || 0), 0),
        requests: sameOrigin.length,
      };
    });

    await testInfo.attach('performance', {
      body: Buffer.from(JSON.stringify(metrics, null, 2)),
      contentType: 'application/json',
    });

    expect(metrics.domContentLoaded).toBeLessThan(10000);
    expect(metrics.decodedBytes).toBeLessThan(8 * 1024 * 1024);
    expect(metrics.scriptBytes).toBeLessThan(4 * 1024 * 1024);
    expect(metrics.requests).toBeLessThan(150);
  });
});
