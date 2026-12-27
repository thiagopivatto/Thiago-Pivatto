import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'package.json'));

const thresholds = {
  performance: 70,
  accessibility: 90,
  'best-practices': 90,
  seo: 90,
};

const port = Number(process.env.LIGHTHOUSE_PORT || 3100);
const external = process.env.LIGHTHOUSE_BASE_URL;
const base = external || `http://127.0.0.1:${port}`;
let server;

async function waitForServer() {
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    if (server && server.exitCode !== null) throw new Error('Lighthouse server exited before becoming ready.');
    try {
      const response = await fetch(base);
      if (response.ok) return;
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Timed out waiting for ${base}`);
}

function stopServer() {
  if (!server || server.exitCode !== null) return;
  if (process.platform === 'win32') {
    spawn('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    server.kill('SIGTERM');
  }
}

try {
  if (!external) {
    const next = require.resolve('next/dist/bin/next');
    server = spawn(process.execPath, [next, 'start', '-p', String(port)], {
      cwd: root,
      stdio: 'inherit',
      env: process.env,
    });
  }
  await waitForServer();

  const { chromium } = require('@playwright/test');
  const chromePath =
    process.env.CHROME_PATH ||
    (fs.existsSync(chromium.executablePath()) ? chromium.executablePath() : undefined);

  const lighthouse = (await import('lighthouse')).default;
  const chromeLauncher = await import('chrome-launcher');
  const chrome = await chromeLauncher.launch({
    chromePath,
    chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'],
  });

  const dir = path.join(root, '.quality');
  fs.mkdirSync(dir, { recursive: true });
  const pages = {};
  let passed = true;

  try {
    for (const [name, route] of [
      ['home', '/'],
      ['pt-br', '/pt-br'],
    ]) {
      const result = await lighthouse(new URL(route, base).href, {
        port: chrome.port,
        output: ['json', 'html'],
        logLevel: 'error',
        onlyCategories: Object.keys(thresholds),
      });
      if (!result) throw new Error(`Lighthouse returned no result for ${route}`);
      fs.writeFileSync(path.join(dir, `lighthouse-${name}.html`), result.report[1]);

      const scores = {};
      const audited = new URL(route, base);
      const localHttp =
        audited.protocol === 'http:' &&
        ['localhost', '127.0.0.1', '[::1]'].includes(audited.hostname);

      if (localHttp) {
        const response = await fetch(audited);
        const hsts = response.headers.get('strict-transport-security') || '';
        if (!/max-age=[1-9]\d*/i.test(hsts)) {
          passed = false;
          console.error(`${route}: missing Strict-Transport-Security header for production HTTPS.`);
        }
        await response.arrayBuffer();
      }

      for (const [category, minimum] of Object.entries(thresholds)) {
        const raw = result.lhr.categories[category]?.score;
        const score = typeof raw === 'number' ? Math.round(raw * 100) : 0;
        const key = category === 'best-practices' ? 'bestPractices' : category;
        scores[key] = score;
        let evaluated = score;

        // Local test servers use HTTP. Keep the actual score in the report,
        // but evaluate the local threshold without the HTTPS-only audit.
        if (localHttp && category === 'best-practices' && result.lhr.categories[category]) {
          let total = 0;
          let earned = 0;
          for (const ref of result.lhr.categories[category].auditRefs) {
            if (ref.id === 'is-on-https' || !ref.weight) continue;
            const value = result.lhr.audits[ref.id]?.score;
            if (typeof value !== 'number') continue;
            total += ref.weight;
            earned += value * ref.weight;
          }
          if (total > 0) evaluated = Math.round((earned / total) * 100);

          // Only loopback HTTP is expected locally; other insecure resources still fail.
          const insecure = result.lhr.audits['is-on-https']?.details?.items || [];
          for (const item of insecure) {
            try {
              const url = new URL(item.url);
              const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
              if (!loopback) {
                // Antivirus software on the development machine can inject this script.
                if (url.hostname.endsWith('.kaspersky-labs.com')) {
                  console.warn(`${route}: ignored local antivirus request to ${url.hostname}`);
                  continue;
                }
                passed = false;
                console.error(`${route}: insecure external request to ${url.origin}`);
              }
            } catch {
              passed = false;
              console.error(`${route}: invalid insecure resource URL.`);
            }
          }
        }

        if (evaluated < minimum) passed = false;
        const suffix =
          evaluated !== score ? `; ${evaluated} excluding HTTPS on the local test server` : '';
        console.log(`${route} ${category}: ${score} (minimum ${minimum}${suffix})`);
      }
      pages[name] = scores;
    }
  } finally {
    await chrome.kill();
  }

  // Publish the lowest score observed across the audited pages.
  const scores = {};
  for (const key of Object.keys(pages.home)) {
    scores[key] = Math.min(...Object.values(pages).map((p) => p[key]));
  }
  fs.writeFileSync(
    path.join(dir, 'lighthouse-summary.json'),
    JSON.stringify({ passed, scores, pages }, null, 2) + '\n',
  );
  if (!passed) process.exitCode = 1;
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  stopServer();
}
