// Tải chân dung PMD SpriteCollab (Normal.png) cho mọi form + boss; ghi công vào CREDITS.md. Dữ liệu tải về là không tin cậy.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'portraits');
import { RAW, writeCredits } from './spritecollab.mjs';
const BASE = RAW + 'portrait/'; // commit đã ghim, không theo master
// Mọi dạng của bể Pokémon (scripts/pool-dex.json do build-pool.mjs sinh) + boss huyền thoại/thần thoại.
const DEX = [...JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'pool-dex.json'), 'utf8')).dex,
  144,145,146,151,150,243,244,245,250,249,382,383,385,386,384,483,484,491,487,493];
const CONCURRENCY = 8;
const get = async (u) => { const r = await fetch(u, { headers: { 'User-Agent': 'poke-agent-arena-portrait-fetch' } }); if (!r.ok) return null; const b = Buffer.from(await r.arrayBuffer()); return b.length > 2e6 ? null : b; };
let ok = 0;
async function one(d) {
  const id = String(d).padStart(4, '0');
  const have = path.join(OUT, id, 'Normal.png');
  if (!process.argv.includes('--force') && fs.existsSync(have) && fs.existsSync(path.join(OUT, id, 'credits.txt'))) { ok++; return; } // đã có: bỏ qua
  const png = await get(BASE + id + '/Normal.png');
  if (!png || png.readUInt32BE(0) !== 0x89504e47) { console.log('no portrait', id); return; }
  fs.mkdirSync(path.join(OUT, id), { recursive: true });
  fs.writeFileSync(path.join(OUT, id, 'Normal.png'), png);
  const cr = (await get(BASE + id + '/credits.txt'))?.toString('utf8') ?? '';
  fs.writeFileSync(path.join(OUT, id, 'credits.txt'), cr);
  ok++;
}
const queue = [...new Set(DEX)];
await Promise.all(Array.from({ length: CONCURRENCY }, async () => { for (let d = queue.shift(); d !== undefined; d = queue.shift()) await one(d); }));
await writeCredits();
console.log('portraits', ok, '/', new Set(DEX).size);
