import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const srcRoot = join(root, 'node_modules', 'pdfjs-dist');
const destRoot = join(root, 'public', 'pdfjs-assets');
const dirs = ['cmaps', 'standard_fonts', 'wasm'];

if (!existsSync(srcRoot)) {
  console.error('[pdfjs-assets] 找不到 pdfjs-dist，请先运行 npm install。');
  process.exit(1);
}

mkdirSync(destRoot, { recursive: true });
for (const dir of dirs) {
  const src = join(srcRoot, dir);
  const dest = join(destRoot, dir);
  if (!existsSync(src)) continue;
  rmSync(dest, { recursive: true, force: true });
  cpSync(src, dest, { recursive: true });
}
console.log('[pdfjs-assets] 已复制 pdfjs 运行资源到 public/pdfjs-assets/');
