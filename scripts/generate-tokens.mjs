import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function declarations(tokens) {
  return Object.entries(tokens)
    .map(([key, value]) => {
      const name = key === 'textOnAccent' ? 'text-on-accent' : key === 'elevated' ? 'surface-elevated' : key === 'subtle' ? 'surface-subtle' : key.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
      return `  --${name}: ${value};`;
    })
    .join('\n');
}

export function renderTokens(css, colors) {
  let result = css;
  for (const theme of ['dark', 'light']) {
    const block = `/* colors:${theme}:start */\n${declarations(colors[theme])}\n  /* colors:${theme}:end */`;
    const re = new RegExp(`/\\* colors:${theme}:start \\*/[\\s\\S]*?/\\* colors:${theme}:end \\*/`);
    if (!re.test(result)) throw new Error(`Missing ${theme} color markers in tokens.css`);
    result = result.replace(re, () => block);
  }
  return result;
}

export function generateTokens({ check = false } = {}) {
  const file = path.join(root, 'src/styles/tokens.css');
  const css = fs.readFileSync(file, 'utf8');
  const colors = JSON.parse(fs.readFileSync(path.join(root, 'src/lib/colors.json'), 'utf8'));
  const next = renderTokens(css.replace(/\r\n/g, '\n'), colors);
  if (next !== css.replace(/\r\n/g, '\n')) {
    if (check) throw new Error('Theme colors are out of date. Run npm run generate:tokens.');
    fs.writeFileSync(file, next);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  generateTokens({ check: process.argv.includes('--check') });
}
