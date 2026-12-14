// Tải sprite PMD SpriteCollab (CC BY-NC) về public/sprites/<dex>/ một lần.
// Dữ liệu tải về là "không tin cậy": chỉ parse bằng regex chặt, kiểm tra magic PNG, giới hạn kích thước.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'sprites');
const FORCE = process.argv.includes('--force'); // tải lại cả những dex đã có
import { ANIMS, RAW, resolveAnim, writeCredits } from './spritecollab.mjs';
const BASE = RAW + 'sprite/'; // commit đã ghim, không theo master
// Mọi dạng của bể Pokémon (scripts/pool-dex.json do build-pool.mjs sinh). Chạy song song CONCURRENCY dex một lúc.
const DEX = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'pool-dex.json'), 'utf8')).dex;
const CONCURRENCY = 8;
// Boss huyền thoại/thần thoại (chu kỳ 20 trong config): chỉ cần 5 anim.
const BOSS_DEX = [144,145,146,151,150,243,244,245,250,249,382,383,385,386,384,483,484,491,487,493];
const BOSS_ANIMS = ['Idle', 'Attack', 'Charge', 'Shoot', 'Hurt'];
const MAX_BYTES = 4 * 1024 * 1024;

async function get(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'poke-agent-arena-sprite-fetch' } });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  const b = Buffer.from(await r.arrayBuffer());
  if (b.length > MAX_BYTES) throw new Error('too big ' + url);
  return b;
}
const int = (s) => { const n = Number(s); if (!Number.isInteger(n) || n < 0 || n > 4096) throw new Error('bad int ' + s); return n; };

function parseAnimData(xml) {
  const anims = {};
  const re = /<Anim>([\s\S]*?)<\/Anim>/g;
  let m;
  while ((m = re.exec(xml))) {
    const body = m[1];
    const name = /<Name>([A-Za-z]{1,20})<\/Name>/.exec(body)?.[1];
    if (!name) continue;
    const copy = /<CopyOf>([A-Za-z]{1,20})<\/CopyOf>/.exec(body)?.[1];
    if (copy) { anims[name] = { copyOf: copy }; continue; }
    const fw = int(/<FrameWidth>(\d+)<\/FrameWidth>/.exec(body)?.[1]);
    const fh = int(/<FrameHeight>(\d+)<\/FrameHeight>/.exec(body)?.[1]);
    const durations = [...body.matchAll(/<Duration>(\d+)<\/Duration>/g)].map((x) => int(x[1]));
    const hit = /<HitFrame>(\d+)<\/HitFrame>/.exec(body)?.[1];
    anims[name] = { fw, fh, durations, hitFrame: hit === undefined ? null : int(hit) };
  }
  return anims;
}
function pngSize(buf) {
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not png');
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

async function fetchDex(dex) {
  const animList = BOSS_DEX.includes(dex) ? BOSS_ANIMS : ANIMS;
  const id = String(dex).padStart(4, '0');
  const dir = path.join(OUT, id);
  fs.mkdirSync(dir, { recursive: true });
  if (!FORCE && fs.existsSync(path.join(dir, 'anim.json')) && fs.existsSync(path.join(dir, 'credits.txt'))) return; // đã có: bỏ qua
  const xml = (await get(BASE + id + '/AnimData.xml')).toString('utf8');
  const all = parseAnimData(xml);
  const shadow = int(/<ShadowSize>(\d+)<\/ShadowSize>/.exec(xml)?.[1] ?? '1');
  const result = { shadow, anims: {} };
  for (const name of animList) {
    const src = resolveAnim(all, name); // thiếu anim (vd Shoot) thì dùng anim thay thế, ghi dưới tên cần
    const a = src && all[src];
    if (!a) throw new Error(`missing anim ${name} for ${id}`);
    const file = `${src}-Anim.png`;
    const dest = path.join(dir, file);
    if (!fs.existsSync(dest)) fs.writeFileSync(dest, await get(BASE + id + '/' + file));
    const { w, h } = pngSize(fs.readFileSync(dest));
    const cols = Math.floor(w / a.fw), rows = Math.floor(h / a.fh);
    result.anims[name] = { file, fw: a.fw, fh: a.fh, cols, rows, durations: a.durations.slice(0, cols), hitFrame: a.hitFrame };
  }
  fs.writeFileSync(path.join(dir, 'anim.json'), JSON.stringify(result, null, 1));
  const cr = (await get(BASE + id + '/credits.txt')).toString('utf8');
  fs.writeFileSync(path.join(dir, 'credits.txt'), cr);
  console.log('ok', id, Object.keys(result.anims).length, 'anims');
}

const queue = [...new Set([...DEX, ...BOSS_DEX])];
await Promise.all(Array.from({ length: CONCURRENCY }, async () => { for (let d = queue.shift(); d !== undefined; d = queue.shift()) await fetchDex(d); }));
await writeCredits();
console.log('done');
