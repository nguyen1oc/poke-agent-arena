// Dữ liệu PokeAPI dùng chung cho fetch-stats.mjs và build-pool.mjs.
// Lấy từ kho CSV chính thức của PokeAPI (github.com/PokeAPI/pokeapi, data/v2/csv) ở một commit ĐƯỢC GHIM, cache trong .cache/pokeapi/.
// Request chỉ là tải file công khai, không chứa thông tin cá nhân. Dữ liệu tải về là không tin cậy: chỉ parse CSV, giới hạn kích thước.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** Commit cố định của PokeAPI/pokeapi. Đổi có chủ ý khi muốn cập nhật dữ liệu. */
export const POKEAPI_SHA = '8ad646541e6b13fd4a51734ea7444bfd4da224be';
if (!/^[0-9a-f]{40}$/.test(POKEAPI_SHA)) throw new Error('SHA không hợp lệ');
const BASE = `https://raw.githubusercontent.com/PokeAPI/pokeapi/${POKEAPI_SHA}/data/v2/csv/`;
const CACHE = path.join(ROOT, '.cache', 'pokeapi', POKEAPI_SHA);
const MAX_BYTES = 32 * 1024 * 1024;

/** CSV có ngoặc kép (RFC 4180 rút gọn) -> mảng object theo hàng tiêu đề. */
export function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else if (c !== '\r') cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const head = rows.shift() ?? [];
  return rows.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}
async function csv(name) {
  const f = path.join(CACHE, name + '.csv');
  if (!fs.existsSync(f)) {
    const r = await fetch(BASE + name + '.csv', { headers: { 'User-Agent': 'poke-agent-arena-pool' } });
    if (!r.ok) throw new Error(`HTTP ${r.status} ${name}.csv`);
    const b = Buffer.from(await r.arrayBuffer());
    if (b.length > MAX_BYTES) throw new Error(name + '.csv quá lớn');
    fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(f, b);
  }
  return parseCsv(fs.readFileSync(f, 'utf8'));
}
const num = (s) => (s === '' || s === undefined ? null : Number(s));

/** Tải (hoặc đọc cache) các bảng cần dùng. */
export async function loadData() {
  const [species, names, stats, types, typesPast, moves, moveLog, learn, versionGroups] = await Promise.all([
    csv('pokemon_species'), csv('pokemon_species_names'), csv('pokemon_stats'), csv('pokemon_types'), csv('pokemon_types_past'),
    csv('moves'), csv('move_changelog'), csv('pokemon_moves'), csv('version_groups'),
  ]);
  const typeNames = Object.fromEntries((await csv('types')).map((t) => [t.id, t.identifier]));
  const targets = Object.fromEntries((await csv('move_targets')).map((t) => [t.id, t.identifier]));
  const moveNames = Object.fromEntries((await csv('move_names')).filter((m) => m.local_language_id === '9').map((m) => [m.move_id, m.name]));
  return { species, names, stats, types, typesPast, moves, moveLog, learn, versionGroups, typeNames, targets, moveNames };
}

/** [HP, Def, SpDef] của dạng mặc định (pokemon id = species id với dex <= 493). */
export function baseStats(data, dex) {
  const o = {}; for (const s of data.stats) if (Number(s.pokemon_id) === dex) o[s.stat_id] = Number(s.base_stat);
  if (o[1] === undefined) throw new Error('thiếu chỉ số dex ' + dex);
  return [o[1], o[3], o[5]];
}
export { num };
