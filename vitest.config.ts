import { defineConfig } from 'vitest/config';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';

const root = process.cwd();
const networkProject =
  process.platform === 'win32' &&
  (root.startsWith('\\\\') || Boolean(process.env.NODE_OPTIONS?.includes('preserve-drive.cjs')));

export default defineConfig({
  root,
  cacheDir: networkProject
    ? path.join(
        os.tmpdir(),
        'portfolio-vite-' + createHash('sha256').update(root.toLowerCase()).digest('hex').slice(0, 12),
      )
    : undefined,
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
    testTimeout: networkProject ? 20000 : 5000,
    hookTimeout: networkProject ? 20000 : 10000,
  },
  resolve: {
    alias: {
      '@': path.resolve(root, './src'),
    },
  },
});
