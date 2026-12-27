#!/usr/bin/env node
/**
 * Windows UNC fix: npm/next fail when cwd is \\server\share because CMD
 * does not support UNC. Prefer an existing drive-letter cwd; otherwise pushd.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);

if (!args.length) {
  console.error('Usage: node scripts/win-cwd.mjs <command> [args...]');
  process.exit(1);
}

const isWin = process.platform === 'win32';
const isUnc = (p) => p.startsWith('\\\\') || /^\/\/[^/]/.test(p);
const isDrive = (p) => /^[A-Za-z]:[\\/]/.test(p);

function sameProject(candidate, projectRoot) {
  try {
    const a = fs.realpathSync(candidate);
    const b = fs.realpathSync(projectRoot);
    return path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
  } catch {
    return false;
  }
}

function environment(cwd) {
  if (!isWin || !cwd || !isDrive(cwd)) return process.env;
  const preload = path.join(cwd, 'scripts', 'preserve-drive.cjs').replace(/\\/g, '/');
  const option = `--require "${preload}"`;
  const existing = process.env.NODE_OPTIONS || '';
  return {
    ...process.env,
    NODE_OPTIONS: existing.includes('preserve-drive.cjs')
      ? existing
      : `${existing} ${option}`.trim(),
  };
}

function run(cwd) {
  const child = spawn(args[0], args.slice(1), {
    cwd,
    stdio: 'inherit',
    shell: true,
    env: environment(cwd),
  });
  child.on('error', (error) => {
    console.error(error.message);
    process.exit(1);
  });
  child.on('exit', (code) => process.exit(code ?? 1));
}

if (!isWin) {
  run(root);
} else if (!isUnc(root)) {
  run(root);
} else {
  const cwd = process.cwd();
  // Already on a mapped drive for this project — avoid pushd (breaks middleware manifest).
  if (isDrive(cwd) && sameProject(cwd, root)) {
    run(cwd);
  } else {
    const quoted = args
      .map((a) => (/\s/.test(a) ? `"${a.replace(/"/g, '""')}"` : a))
      .join(' ');
    const command = `pushd "${root}" && ${quoted}`;
    const child = spawn('cmd.exe', ['/d', '/s', '/c', command], {
      stdio: 'inherit',
      env: {
        ...process.env,
        NODE_OPTIONS: `${process.env.NODE_OPTIONS || ''} --require ./scripts/preserve-drive.cjs`.trim(),
      },
    });
    child.on('exit', (code) => process.exit(code ?? 1));
  }
}
