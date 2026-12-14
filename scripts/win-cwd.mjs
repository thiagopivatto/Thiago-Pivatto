#!/usr/bin/env node
/**
 * Windows UNC fix: npm/next fail when cwd is \\server\share because CMD
 * does not support UNC. pushd maps a temporary drive letter first.
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);

if (!args.length) {
  console.error('Usage: node scripts/win-cwd.mjs <command> [args...]');
  process.exit(1);
}

const isWin = process.platform === 'win32';
const isUnc = root.startsWith('\\\\') || /^\/\/[^/]/.test(root);

if (!isWin || !isUnc) {
  const child = spawn(args[0], args.slice(1), {
    cwd: root,
    stdio: 'inherit',
    shell: true,
    env: process.env,
  });
  child.on('exit', (code) => process.exit(code ?? 1));
} else {
  // Quote each arg for cmd.exe; pushd assigns a drive letter for the UNC root.
  const quoted = args
    .map((a) => (/\s/.test(a) ? `"${a.replace(/"/g, '""')}"` : a))
    .join(' ');
  const command = `pushd "${root}" && ${quoted}`;
  const child = spawn('cmd.exe', ['/d', '/s', '/c', command], {
    stdio: 'inherit',
    env: process.env,
  });
  child.on('exit', (code) => process.exit(code ?? 1));
}
