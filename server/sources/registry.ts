// Nạp các bộ điều hợp nguồn cục bộ (không nằm trong kho mã): mọi file trong server/sources/local/ (chạy bằng tsx) hoặc dist-electron/local-sources/ (bản đóng gói)
// xuất `export const source: SourceFactory`. Không có thư mục hoặc file lỗi thì bỏ qua, game vẫn chạy bình thường.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { pickSources, type Source, type SourceFactory } from './types';

export async function loadSources(root: string, env: Record<string, string | undefined>): Promise<Source[]> {
  const factories: SourceFactory[] = [];
  for (const dir of [path.join(root, 'server', 'sources', 'local'), path.join(root, 'dist-electron', 'local-sources')]) {
    let names: string[] = []; try { names = fs.readdirSync(dir).filter((n) => /\.(ts|mjs)$/.test(n) && !n.endsWith('.d.ts')).sort(); } catch { continue; }
    for (const n of names) {
      try { const m = await import(pathToFileURL(path.join(dir, n)).href) as { source?: SourceFactory }; if (m.source && typeof m.source.id === 'string') factories.push(m.source); } catch { /* bỏ qua */ }
    }
  }
  return pickSources(env, factories);
}
