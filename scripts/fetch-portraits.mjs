// Tải chân dung PMD SpriteCollab (Normal.png) cho mọi form + boss; ghi công vào CREDITS.md. Dữ liệu tải về là không tin cậy.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'portraits');
const BASE = 'https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/portrait/';
const DEX = [152,153,154,155,156,157,158,159,160,252,253,254,255,256,257,1,2,3,4,5,6,7,8,9,92,93,94,258,259,260,387,388,389,390,391,392,393,394,395,
  144,145,146,151,150,243,244,245,250,249,382,383,385,386,384,483,484,491,487,493];
const get = async (u) => { const r = await fetch(u, { headers: { 'User-Agent': 'poke-agent-arena-portrait-fetch' } }); if (!r.ok) return null; const b = Buffer.from(await r.arrayBuffer()); return b.length > 2e6 ? null : b; };
const rows = []; let ok = 0;
for (const d of DEX) {
  const id = String(d).padStart(4, '0');
  const have = path.join(OUT, id, 'Normal.png');
  if (!process.argv.includes('--force') && fs.existsSync(have) && fs.existsSync(path.join(OUT, id, 'credits.txt'))) { // đã có: bỏ qua
    const cr0 = fs.readFileSync(path.join(OUT, id, 'credits.txt'), 'utf8');
    rows.push(`- Dex ${id}: ${[...new Set(cr0.split('\n').map((l) => l.split('\t')[1]).filter(Boolean))].join(', ') || '(xem credits.txt)'}`); ok++; continue;
  }
  const png = await get(BASE + id + '/Normal.png');
  if (!png || png.readUInt32BE(0) !== 0x89504e47) { console.log('no portrait', id); continue; }
  fs.mkdirSync(path.join(OUT, id), { recursive: true });
  fs.writeFileSync(path.join(OUT, id, 'Normal.png'), png);
  const cr = (await get(BASE + id + '/credits.txt'))?.toString('utf8') ?? '';
  fs.writeFileSync(path.join(OUT, id, 'credits.txt'), cr);
  const authors = new Set(cr.split('\n').map((l) => l.split('\t')[1]).filter(Boolean));
  rows.push(`- Dex ${id}: ${[...authors].join(', ') || '(xem credits.txt)'}`); ok++;
}
const file = path.join(ROOT, 'CREDITS.md'); const MARK = '<!-- portraits -->';
let md = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
if (md.includes(MARK)) md = md.slice(0, md.indexOf(MARK));
md = md.trimEnd() + `\n\n${MARK}\n## Chân dung (portrait)\n\nChân dung từ **PMD SpriteCollab** (portrait/<dex>/Normal.png), CC BY-NC 4.0, ghi công theo credits.txt của từng dex (lưu tại public/portraits/<dex>/credits.txt):\n\n${rows.join('\n')}\n`;
fs.writeFileSync(file, md);
console.log('portraits', ok, '/', DEX.length);
