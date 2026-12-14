// Đóng gói main + preload của Electron thành CJS (không cần bash).
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
await build({
  entryPoints: { main: path.join(ROOT, 'electron/main.ts'), preload: path.join(ROOT, 'electron/preload.ts') },
  outdir: path.join(ROOT, 'dist-electron'), outExtension: { '.js': '.cjs' }, bundle: true, platform: 'node', format: 'cjs', target: 'node22',
  external: ['electron'], logLevel: 'info', sourcemap: false,
});
// Bộ điều hợp nguồn cục bộ (server/sources/local/, không nằm trong kho mã): đóng gói từng file thành ESM để bản Electron nạp được.
const localDir = path.join(ROOT, 'server/sources/local');
const locals = fs.existsSync(localDir) ? fs.readdirSync(localDir).filter((n) => n.endsWith('.ts') && !n.endsWith('.d.ts')) : [];
fs.rmSync(path.join(ROOT, 'dist-electron/local-sources'), { recursive: true, force: true });
if (locals.length) await build({ entryPoints: locals.map((n) => path.join(localDir, n)), outdir: path.join(ROOT, 'dist-electron/local-sources'), outExtension: { '.js': '.mjs' }, bundle: true, platform: 'node', format: 'esm', target: 'node22', logLevel: 'info' });
