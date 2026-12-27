import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

if (process.env.CI || process.env.VERCEL) {
  process.exit(0);
}

try {
  execFileSync('git', ['rev-parse', '--is-inside-work-tree'], { cwd: root, stdio: 'ignore' });
} catch {
  console.log('Git repository not found; skipping hook installation.');
  process.exit(0);
}

let current = '';
try {
  current = execFileSync('git', ['config', '--get', 'core.hooksPath'], {
    cwd: root,
    encoding: 'utf8',
  }).trim();
} catch {
  // No hooks path configured.
}

if (current && current !== '.githooks') {
  console.warn(`Existing Git hooks path "${current}" was preserved.`);
  process.exit(0);
}

const hook = path.join(root, '.githooks', 'pre-commit');
fs.chmodSync(hook, 0o755);
execFileSync('git', ['config', '--local', 'core.hooksPath', '.githooks'], { cwd: root });
console.log('Git pre-commit checks enabled.');
