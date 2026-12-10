// Đóng gói main + preload của Electron thành CJS (không cần bash).
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
await build({
  entryPoints: { main: path.join(ROOT, 'electron/main.ts'), preload: path.join(ROOT, 'electron/preload.ts') },
  outdir: path.join(ROOT, 'dist-electron'), outExtension: { '.js': '.cjs' }, bundle: true, platform: 'node', format: 'cjs', target: 'node22',
  external: ['electron'], logLevel: 'info', sourcemap: false,
});
