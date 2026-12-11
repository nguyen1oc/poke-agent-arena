// Tải nhạc nền CC0 từ OpenGameArt vào public/music (không nằm trong kho mã nguồn). Dữ liệu tải về là KHÔNG tin cậy:
// giới hạn kích thước, ghim SHA-256 của gói và của từng file, chỉ lấy đúng tên file âm thanh đã liệt kê (không giải nén cả gói,
// không dùng tên file trong gói để ghi ra đĩa nên không có path traversal). Offline hoặc lỗi thì thoát mã 0 (game dùng nhạc 8-bit tự sinh).
import crypto from 'node:crypto';
import { tr } from './lang.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'music');
const BASE = 'https://opengameart.org/sites/default/files/';
const MAX_ARCHIVE = 64 * 1024 * 1024, MAX_ENTRY = 16 * 1024 * 1024;

const ARCHIVES = [
  { file: 'battle_theme_i.zip', sha: '9e2b021866aa5eca9324aea35003d7257bbfd8822664eabaf1b3060a45f4757a', entries: [
    { name: 'battle_theme_I/01. Battle Theme I (intro).ogg', out: 'battle-intro.ogg', sha: '0626bb899a9549c0e13933f65237bb53473304a703cece22217513c8728b5414' },
    { name: 'battle_theme_I/01. Battle Theme I (loop).ogg', out: 'battle-loop.ogg', sha: '385a69152bbda24509330c85ed39e95ac891ce18829b9daea8762f8d506acc94' } ] },
  { file: 'bossbattle_files.zip', sha: 'b8c24cbb1d4cc10a14a5a8a43183239bd92c93f192df918197e41a921628b6c6', entries: [
    { name: 'BossBattle Files/BossBattle.ogg', out: 'elite-loop.ogg', sha: '23fcb8179231de175706007311bd2c11f90f60855ddff562580e19c061f3aef9' } ] },
  { file: '15_melodic_rpg_chiptunes_ogg.zip', sha: '85ac8a965d19e8db93f09e57e490080ae4550f3fcdda13de2db61a449b94f094', entries: [
    { name: 'rpgchip03_town.ogg', out: 'calm-loop.ogg', sha: '70854f8cb2ffdd89acdf32c7354416fab3df0da1e6f05d74925168b37d2b61e2' } ] },
];
export const MANIFEST = { battle: { intro: 'battle-intro.ogg', loop: 'battle-loop.ogg', title: 'Battle Theme I (hydrogene)' }, elite: { loop: 'elite-loop.ogg', title: 'Boss Battle Encounter (ansimuz)' }, calm: { loop: 'calm-loop.ogg', title: 'Town (Aureolus Omicron)' } };

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

/** Đọc thư mục trung tâm của zip (không zip64), trả về Map tên -> mục. Từ chối tên có '..', đường dẫn tuyệt đối, '\\' hoặc NUL. */
export function zipIndex(buf) {
  let e = -1; for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('not a zip');
  const n = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16); const map = new Map();
  for (let k = 0; k < n; k++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) throw new Error('broken zip');
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), usize = buf.readUInt32LE(p + 24);
    const nl = buf.readUInt16LE(p + 28), el = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nl).toString('utf8');
    const bad = name.includes('\0') || name.includes('\\') || name.startsWith('/') || /(^|\/)\.\.(\/|$)/.test(name);
    if (!bad) map.set(name, { method, csize, usize, off });
    p += 46 + nl + el + cl;
  }
  return map;
}
export function zipRead(buf, ent) {
  if (ent.usize > MAX_ENTRY) throw new Error('entry too large');
  const p = ent.off; if (p + 30 > buf.length || buf.readUInt32LE(p) !== 0x04034b50) throw new Error('broken zip');
  const start = p + 30 + buf.readUInt16LE(p + 26) + buf.readUInt16LE(p + 28); const raw = buf.subarray(start, start + ent.csize);
  const out = ent.method === 0 ? raw : ent.method === 8 ? zlib.inflateRawSync(raw, { maxOutputLength: MAX_ENTRY }) : null;
  if (!out || out.length !== ent.usize) throw new Error('extraction failed');
  return out;
}
const isOgg = (b) => b.length > 4 && b.toString('latin1', 0, 4) === 'OggS';

async function download(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'poke-agent-arena-music-fetch' }, signal: AbortSignal.timeout(300000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const len = Number(r.headers.get('content-length') ?? 0); if (len > MAX_ARCHIVE) throw new Error('archive too large');
  const chunks = []; let total = 0;
  for await (const c of r.body) { total += c.length; if (total > MAX_ARCHIVE) throw new Error('archive too large'); chunks.push(c); }
  return Buffer.concat(chunks);
}

export async function main() {
  const have = (o) => { try { return sha(fs.readFileSync(path.join(OUT, o))); } catch { return null; } };
  fs.mkdirSync(OUT, { recursive: true });
  let failed = 0;
  for (const a of ARCHIVES) {
    if (a.entries.every((e) => have(e.out) === e.sha)) continue;
    try {
      console.log(tr('[music] tải', '[music] downloading'), a.file);
      const buf = await download(BASE + a.file);
      if (sha(buf) !== a.sha) throw new Error('archive SHA-256 mismatch (archive skipped)');
      const idx = zipIndex(buf);
      for (const e of a.entries) {
        const ent = idx.get(e.name); if (!ent) throw new Error('entry missing in archive');
        const data = zipRead(buf, ent);
        if (sha(data) !== e.sha || !isOgg(data)) throw new Error('file SHA-256/format mismatch');
        const tmp = path.join(OUT, e.out + '.tmp'); fs.writeFileSync(tmp, data); fs.renameSync(tmp, path.join(OUT, e.out));
      }
    } catch (err) { failed++; console.error(tr('[music] bỏ qua', '[music] skipped'), a.file + ':', err.message); }
  }
  // manifest chỉ liệt kê bản nhạc có đủ file hợp lệ
  const ok = {}; for (const [k, v] of Object.entries(MANIFEST)) if ([v.intro, v.loop].filter(Boolean).every((f) => have(f) !== null)) ok[k] = v;
  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({ tracks: ok }, null, 1));
  console.log(tr('[music] có', '[music] have'), Object.keys(ok).length + tr('/3 bản nhạc', '/3 tracks') + (failed ? tr(' (một số gói không tải được; game dùng nhạc 8-bit tự sinh cho phần thiếu)', ' (some archives could not be downloaded; the game uses generated 8-bit music for the rest)') : ''));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(tr('[music] lỗi:', '[music] error:'), e.message); }).finally(() => { process.exitCode = 0; });
