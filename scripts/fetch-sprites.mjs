// Tải sprite PMD SpriteCollab (CC BY-NC) về public/sprites/<dex>/ một lần.
// Dữ liệu tải về là "không tin cậy": chỉ parse bằng regex chặt, kiểm tra magic PNG, giới hạn kích thước.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'sprites');
const FORCE = process.argv.includes('--force'); // tải lại cả những dex đã có
const BASE = 'https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite/';
const DEX = [152,153,154,155,156,157,158,159,160,252,253,254,255,256,257,1,2,3,4,5,6,7,8,9,92,93,94,258,259,260,387,388,389,390,391,392,393,394,395];
const ANIMS = ['Idle', 'Walk', 'Attack', 'Charge', 'Shoot', 'Hurt', 'Sleep'];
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

const credits = [];
for (const dex of [...DEX, ...BOSS_DEX]) {
  const animList = BOSS_DEX.includes(dex) ? BOSS_ANIMS : ANIMS;
  const id = String(dex).padStart(4, '0');
  const dir = path.join(OUT, id);
  fs.mkdirSync(dir, { recursive: true });
  if (!FORCE && fs.existsSync(path.join(dir, 'anim.json')) && fs.existsSync(path.join(dir, 'credits.txt'))) { // đã có: bỏ qua, chỉ lấy lại tên tác giả
    const cr0 = fs.readFileSync(path.join(dir, 'credits.txt'), 'utf8');
    credits.push({ id, authors: [...new Set(cr0.split('\n').map((l) => l.split('\t')[1]).filter(Boolean))] }); continue;
  }
  const xml = (await get(BASE + id + '/AnimData.xml')).toString('utf8');
  const all = parseAnimData(xml);
  const shadow = int(/<ShadowSize>(\d+)<\/ShadowSize>/.exec(xml)?.[1] ?? '1');
  const result = { shadow, anims: {} };
  for (const name of animList) {
    let src = name, hops = 0;
    while (all[src]?.copyOf && hops++ < 5) src = all[src].copyOf;
    const a = all[src];
    if (!a || a.copyOf) throw new Error(`missing anim ${name} for ${id}`);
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
  const authors = new Set(cr.split('\n').map((l) => l.split('\t')[1]).filter(Boolean));
  credits.push({ id, authors: [...authors] });
  console.log('ok', id, Object.keys(result.anims).length, 'anims');
}
const md0 = `# Credits - sprite

Sprite lấy từ dự án **PMD SpriteCollab** (https://github.com/PMDCollab/SpriteCollab), giấy phép **CC BY-NC 4.0**
(chỉ dùng phi thương mại, bắt buộc ghi công). Nhân vật Pokémon thuộc The Pokémon Company / Nintendo / Game Freak;
dự án này là sản phẩm fan, cá nhân, không thương mại.

Danh sách tác giả (trích từ credits.txt của từng dex; nguyên văn file nằm ở public/sprites/<dex>/credits.txt):

${credits.map((c) => `- Dex ${c.id}: ${c.authors.join(', ') || '(xem credits.txt)'}`).join('\n')}
`;
const cf = path.join(ROOT, 'CREDITS.md'); const MARK = '<!-- portraits -->';
const old = fs.existsSync(cf) ? fs.readFileSync(cf, 'utf8') : '';
fs.writeFileSync(cf, old.includes(MARK) ? md0 + '\n' + old.slice(old.indexOf(MARK)) : md0);
console.log('done');
