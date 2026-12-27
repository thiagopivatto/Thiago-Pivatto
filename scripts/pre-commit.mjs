import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'package.json'));

const secretPatterns = [
  ['Resend API key', /\bre_[A-Za-z0-9]{8,}_[A-Za-z0-9]{8,}\b/],
  ['GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})\b/],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  ['private key', /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['Slack token', /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/],
];

export function findSecret(file, content) {
  const base = path.posix.basename(file.replace(/\\/g, '/'));
  if ((base === '.env' || base.startsWith('.env.')) && base !== '.env.example') {
    return 'environment file';
  }
  for (const [name, pattern] of secretPatterns) {
    if (pattern.test(content)) return name;
  }
  return null;
}

function run(script, args, input) {
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd: root,
    input,
    encoding: 'utf8',
    stdio: input === undefined ? 'inherit' : ['pipe', 'pipe', 'pipe'],
    env: process.env,
  });
  if (result.error) throw result.error;
  return result;
}

function main() {
  const output = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'], {
    cwd: root,
    encoding: 'utf8',
  });
  const files = output.split('\0').filter(Boolean);
  if (!files.length) return;

  let failed = false;
  const prettier = require.resolve('prettier/bin/prettier.cjs');

  for (const file of files) {
    const content = execFileSync('git', ['show', `:${file}`], {
      cwd: root,
      maxBuffer: 50 * 1024 * 1024,
    });
    const text = content.includes(0) ? '' : content.toString('utf8');
    const secret = findSecret(file, text);
    if (secret) {
      console.error(`Blocked ${file}: possible ${secret}. Remove it from the commit.`);
      failed = true;
      continue;
    }

    if (/\.json$/i.test(file)) {
      try {
        JSON.parse(text);
      } catch {
        console.error(`Invalid JSON: ${file}`);
        failed = true;
      }
    }

    if (/\.(?:ts|tsx|js|mjs|cjs|json|css)$/i.test(file) && !/(?:^|\/)package-lock\.json$/.test(file)) {
      // Check syntax through Prettier without requiring the whole repository to be reformatted.
      const result = run(prettier, ['--stdin-filepath', file, '--check'], text);
      if (result.status !== 0) {
        const stderr = result.stderr || '';
        if (/SyntaxError|CssSyntaxError|error/i.test(stderr)) {
          console.error(`Could not parse ${file}:\n${stderr}`);
          failed = true;
        } else {
          console.warn(`Formatting differs in ${file}. Run: npx prettier --write "${file}"`);
        }
      }
    }
  }

  const lintFiles = files.filter((file) => /\.(?:ts|tsx|js|mjs|cjs)$/.test(file) && fs.existsSync(path.join(root, file)));
  if (lintFiles.length) {
    // Lint the staged versions so partially staged changes are checked correctly.
    const eslintPath = require.resolve('eslint');
    const { ESLint } = require(eslintPath);
    return (async () => {
      const eslint = new ESLint({ cwd: root });
      for (const file of lintFiles) {
        const absolute = path.join(root, file);
        if (await eslint.isPathIgnored(absolute)) continue;
        const content = execFileSync('git', ['show', `:${file}`], {
          cwd: root,
          encoding: 'utf8',
          maxBuffer: 50 * 1024 * 1024,
        });
        const results = await eslint.lintText(content, { filePath: absolute });
        const errors = results.reduce((sum, r) => sum + r.errorCount, 0);
        const warnings = results.reduce((sum, r) => sum + r.warningCount, 0);
        if (errors || warnings) {
          const formatter = await eslint.loadFormatter('stylish');
          console.error(formatter.format(results));
        }
        if (errors) failed = true;
      }
      finish(failed);
    })();
  }
  finish(failed);
}

function finish(failed) {
  if (failed) {
    console.error('Pre-commit checks failed.');
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  Promise.resolve()
    .then(main)
    .catch((error) => {
      console.error(error.message || error);
      process.exitCode = 1;
    });
}
