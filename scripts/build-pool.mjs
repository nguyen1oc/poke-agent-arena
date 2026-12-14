// Sinh bể Pokémon (src/shared/pool.generated.ts + scripts/pool-dex.json) từ dữ liệu PokeAPI. Chạy: node scripts/build-pool.mjs
// Kết quả được commit; chạy lại chỉ khi muốn đổi luật chọn hoặc nâng commit dữ liệu (pokeapi.mjs / spritecollab.mjs).
//
// Luật chọn dòng:
//  - Mọi họ tiến hóa có dex 1..493 (Gen 1-4); chỉ giữ thành viên dex <= 493 (bỏ Sylveon, Mr. Rime... của đời sau). Gồm cả Pokémon baby.
//  - BỎ cả họ nếu có thành viên huyền thoại / thần thoại (cờ is_legendary / is_mythical của PokeAPI): họ chỉ làm boss.
//  - Mỗi dòng là một ĐƯỜNG tiến hóa dài 1..3 dạng. Họ rẽ nhánh: dòng chính đi theo nhánh có dex NHỎ NHẤT ở mỗi chỗ rẽ
//    (Eevee -> Vaporeon, Poliwhirl -> Poliwrath, Tyrogue -> Hitmonlee...); mỗi nhánh còn lại thành dòng riêng bắt đầu từ chính nó
//    (Jolteon = dòng 1 dạng, Politoed = dòng 1 dạng, Cascoon -> Dustox = dòng 2 dạng). Không Pokémon nào xuất hiện ở hai dòng.
//  - 13 dòng viết tay trong config.ts (HAND_LINES) được giữ nguyên; họ trùng với chúng bị bỏ.
//  - Họ thiếu sprite/chân dung ở commit SpriteCollab đã ghim (hoặc thiếu anim bắt buộc) bị BỎ cả họ (in ra khi chạy).
//
// Kỹ năng (3 bậc K1/K2/K3 cho từng dạng) từ learnset LEVEL-UP thật (ưu tiên Platinum, rồi HGSS, Diamond/Pearl, rồi các thế hệ cũ hơn):
//  - Chỉ đòn có sát thương cố định theo power (power > 0 theo giá trị của Gen 4: đọc move_changelog), loại bỏ đòn tự hủy / đòn không có power.
//  - Xếp theo power tăng dần; K3 = mạnh nhất, K2 ~ phân vị 55%, K1 ~ phân vị 15%. Ưu tiên đòn chưa dùng ở dạng trước của dòng để các dạng khác nhau.
//  - Không đủ 3 đòn gây sát thương (Magikarp, Ditto, Wobbuffet, Unown, Smeargle...): các bậc còn thiếu lấy đòn Normal chung
//    Tackle (K1) / Body Slam (K2) / Hyper Beam (K3) (không trùng đòn đã có).
// Hệ của đòn -> Element (16 hệ cũ + 'bug'); hệ Fairy không có ở Gen 4 nên không xuất hiện (dùng giá trị Gen 4 của đòn / Pokémon).
// Màu dòng = màu hệ chính của dạng đầu (theo Gen 4). Chỉ số base lấy từ pokemon_stats.
//
// Đòn -> VfxKind (hàm vfxFor, theo thứ tự ưu tiên):
//   1. cone       tên có breath|gust|wind|slide|powder|spore|spray|smog|razor-leaf|heat-wave|bubble|voice|sonic|screech|bug-buzz|uproar...
//   2. nova       đánh nhiều mục tiêu (target all-opponents / all-other-pokemon / entire-field) hoặc đòn diện rộng nổi tiếng (explosion, earthquake, surf, blizzard, eruption...)
//   3. dash       đòn VẬT LÝ tiếp xúc: tên có punch|kick|fang|claw|bite|slash|tackle|slam|strike|crunch|horn|tail|wing|peck|rush|hammer|drill...
//   4. beam       tên có beam|ray|laser|pump|gun|flamethrower|thunderbolt|solar|absorb|drain|psychic|signal...
//   5. chain      tên có whip|vine|wrap|bind|shock|spark|swift|constrict|leech|tentacle|lick|thunder-wave...
//   6. projectile tên có ball|bomb|shot|throw|seed|stone|bullet|egg|needle|pulse|ember|blast|bolt|missile|rock|mud|sludge|bone|shard|cannon|...
//   7. mặc định theo lớp sát thương (hiện hành): vật lý (physical) -> dash, đặc biệt (special) -> projectile. (Cài đặt: scripts/vfx-map.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { loadData, num, ROOT } from './pokeapi.mjs';
import { ANIMS, RAW, resolveAnim } from './spritecollab.mjs';
import { vfxFor } from './vfx-map.mjs';

const MAX_DEX = 493;
// Chính sách văn bản của repo: không ghi một chuỗi con nhất định (dựng lúc chạy để chính file này không chứa nó). Tên Pokémon/đòn chứa chuỗi đó
// (khớp chuỗi con, nên có cả trường hợp trùng ngẫu nhiên) bị BỎ: họ chứa tên đó không vào bể, đòn đó không được chọn. Đầu ra được kiểm lại ở cuối.
const BLOCKED = new RegExp(String.fromCharCode(118, 105, 116, 97), 'i');
const TIER_Q = [0.15, 0.55, 1];
const FALLBACK = [['Tackle', 'normal', 'dash'], ['Body Slam', 'normal', 'dash'], ['Hyper Beam', 'normal', 'beam']];
const BANNED_MOVES = new Set(['self-destruct', 'explosion', 'struggle', 'memento', 'final-gambit', 'focus-punch', 'future-sight', 'doom-desire', 'hidden-power', 'weather-ball', 'natural-gift', 'fling', 'beat-up', 'trump-card']);
// Thứ tự ưu tiên version group khi tìm learnset: Platinum, HGSS, Diamond/Pearl, Emerald, FRLG, Ruby/Sapphire, Crystal, Gold/Silver, Yellow, Red/Blue
const VG_PREF = ['platinum', 'heartgold-soulsilver', 'diamond-pearl', 'emerald', 'firered-leafgreen', 'ruby-sapphire', 'crystal', 'gold-silver', 'yellow', 'red-blue'];
const ELEMENTS = new Set(['fire', 'water', 'grass', 'dragon', 'fighting', 'ghost', 'psychic', 'dark', 'ground', 'rock', 'ice', 'steel', 'flying', 'poison', 'normal', 'electric', 'bug']);
const COLORS = { // cùng bảng ELEMENT_COLORS trong config.ts
  fire: '#ff7a2f', water: '#3fa7ff', grass: '#59d36b', dragon: '#7a5cff', fighting: '#d9452f', ghost: '#8a63c9', psychic: '#ff5fa2', dark: '#6b5a73',
  ground: '#d2a45a', rock: '#b8a86b', ice: '#8fe8f5', steel: '#b9c4d6', flying: '#a8b8ff', poison: '#b45fd1', normal: '#e6e0d0', electric: '#ffe45c', bug: '#a8c63a',
};

// ---------------- helpers ----------------
async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { for (;;) { const k = i++; if (k >= items.length) return; out[k] = await fn(items[k], k); } }));
  return out;
}
const get = async (url, head = false) => {
  for (let a = 0; a < 3; a++) {
    try { const r = await fetch(url, { method: head ? 'HEAD' : 'GET', headers: { 'User-Agent': 'poke-agent-arena-pool' }, signal: AbortSignal.timeout(30000) }); return r.ok ? (head ? true : await r.text()) : null; } catch { /* thử lại */ }
  }
  return null;
};
/** SpriteCollab có đủ sprite (mọi anim bắt buộc) + chân dung cho dex này không? Kết quả cache trong .cache/. */
async function spriteOk(dex, cache) {
  if (cache[dex] !== undefined) return cache[dex];
  const id = String(dex).padStart(4, '0');
  const xml = await get(RAW + `sprite/${id}/AnimData.xml`);
  let ok = !!xml; const files = new Set();
  if (ok) {
    const anims = {};
    for (const m of xml.matchAll(/<Anim>([\s\S]*?)<\/Anim>/g)) {
      const name = /<Name>([A-Za-z]{1,20})<\/Name>/.exec(m[1])?.[1]; if (!name) continue;
      anims[name] = { copyOf: /<CopyOf>([A-Za-z]{1,20})<\/CopyOf>/.exec(m[1])?.[1], w: /<FrameWidth>(\d+)<\/FrameWidth>/.test(m[1]) };
    }
    for (const n of ANIMS) {
      const s = resolveAnim(anims, n);
      if (!s || !anims[s].w) { ok = false; break; }
      files.add(`sprite/${id}/${s}-Anim.png`);
    }
    for (const f of [`portrait/${id}/Normal.png`, `sprite/${id}/credits.txt`, `portrait/${id}/credits.txt`]) files.add(f);
    if (ok) ok = (await Promise.all([...files].map((f) => get(RAW + f, true)))).every(Boolean);
  }
  return (cache[dex] = ok);
}

// ---------------- dữ liệu ----------------
const data = await loadData();
const cfg = fs.readFileSync(path.join(ROOT, 'src/shared/config.ts'), 'utf8');
const handBlock = cfg.slice(cfg.indexOf('const HAND_LINES'), cfg.indexOf('export const LINES'));
const handDex = new Set([...handBlock.matchAll(/dex:\s*(\d+)/g)].map((m) => Number(m[1])));
if (handDex.size !== 39) throw new Error('đọc HAND_LINES sai: ' + handDex.size);

const species = new Map(data.species.map((s) => [Number(s.id), s]));
const nameOf = new Map(data.names.filter((n) => n.local_language_id === '9').map((n) => [Number(n.pokemon_species_id), n.name]));
const kids = new Map(); // dex -> [dex con]
for (const s of data.species) { const f = num(s.evolves_from_species_id); if (f) { const k = kids.get(f) ?? []; k.push(Number(s.id)); kids.set(f, k); } }
for (const k of kids.values()) k.sort((a, b) => a - b);
const statMap = new Map();
for (const s of data.stats) { const d = Number(s.pokemon_id); if (d > MAX_DEX) continue; const o = statMap.get(d) ?? {}; o[s.stat_id] = Number(s.base_stat); statMap.set(d, o); }

// họ = chain id; loại họ có huyền thoại/thần thoại
const families = new Map();
for (const s of data.species) { const d = Number(s.id); if (d > MAX_DEX) continue; const l = families.get(s.evolution_chain_id) ?? []; l.push(d); families.set(s.evolution_chain_id, l); }
const excluded = [], skippedSprite = [], blockedFamilies = [], lines = [];
const spriteCache = fs.existsSync(path.join(ROOT, '.cache', 'spritecheck.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, '.cache', 'spritecheck.json'), 'utf8')) : {};
if (spriteCache.sha !== RAW + 'v2') for (const k of Object.keys(spriteCache)) delete spriteCache[k];
spriteCache.sha = RAW + 'v2';

/** Các đường (dòng) của một họ: đi theo con dex nhỏ nhất, các con còn lại mở dòng mới. */
function pathsOf(root) {
  const out = [], todo = [root];
  while (todo.length) {
    let d = todo.shift(); const p = [d];
    for (;;) { const k = (kids.get(d) ?? []).filter((x) => x <= MAX_DEX); if (!k.length) break; todo.push(...k.slice(1)); d = k[0]; p.push(d); }
    out.push(p);
  }
  return out;
}
const members = [...families.values()].map((m) => m.sort((a, b) => a - b));
const allDexInPool = [];
const candidate = [];
for (const m of members) {
  if (m.some((d) => species.get(d).is_legendary === '1' || species.get(d).is_mythical === '1')) { excluded.push(m.map((d) => nameOf.get(d))); continue; }
  if (m.every((d) => handDex.has(d))) continue;
  if (m.some((d) => BLOCKED.test(nameOf.get(d)) || BLOCKED.test(species.get(d).identifier))) { blockedFamilies.push(m.map((d) => nameOf.get(d))); continue; }
  if (m.some((d) => handDex.has(d))) throw new Error('họ trùng một phần với dòng viết tay: ' + m);
  if (m.filter((d) => !num(species.get(d).evolves_from_species_id)).length !== 1) throw new Error('họ không có đúng 1 gốc: ' + m);
  candidate.push(m);
}
// kiểm tra sprite song song (mỗi request ~1 giây qua proxy)
const todo = candidate.flat().filter((d) => spriteCache[d] === undefined);
await pool(todo, 24, (d) => spriteOk(d, spriteCache));
for (const m of candidate) {
  if (!m.every((d) => spriteCache[d])) { skippedSprite.push(m.map((d) => nameOf.get(d) + (spriteCache[d] ? '' : '(thiếu)'))); continue; }
  const root = m.find((d) => !num(species.get(d).evolves_from_species_id));
  for (const p of pathsOf(root)) { if (p.length > 3) throw new Error('đường dài quá 3: ' + p); lines.push(p); allDexInPool.push(...p); }
}
fs.mkdirSync(path.join(ROOT, '.cache'), { recursive: true });
fs.writeFileSync(path.join(ROOT, '.cache', 'spritecheck.json'), JSON.stringify(spriteCache));

// ---------------- hệ / đòn theo Gen 4 ----------------
const vgId = new Map(data.versionGroups.map((v) => [v.identifier, Number(v.id)]));
const vgOrder = new Map(data.versionGroups.map((v) => [Number(v.id), Number(v.order)]));
const GEN4_LAST = Math.max(vgOrder.get(vgId.get('heartgold-soulsilver')), vgOrder.get(vgId.get('platinum')), vgOrder.get(vgId.get('diamond-pearl')));
const logByMove = new Map();
for (const r of data.moveLog) { const l = logByMove.get(r.move_id) ?? []; l.push(r); logByMove.set(r.move_id, l); }
/** Giá trị của đòn ở Gen 4: các dòng changelog ghi giá trị CŨ trước version group đó; lấy dòng sớm nhất xảy ra sau Gen 4. */
function move4(m) {
  const later = (logByMove.get(m.id) ?? []).filter((r) => vgOrder.get(Number(r.changed_in_version_group_id)) > GEN4_LAST).sort((a, b) => vgOrder.get(Number(a.changed_in_version_group_id)) - vgOrder.get(Number(b.changed_in_version_group_id)));
  const pick = (f, cur) => { for (const r of later) if (r[f] !== '' && r[f] !== undefined) return r[f]; return cur; };
  return { type: data.typeNames[pick('type_id', m.type_id)], power: num(pick('power', m.power)), cls: Number(m.damage_class_id), target: data.targets[pick('target_id', m.target_id)] };
}
const movesById = new Map(data.moves.map((m) => [m.id, m]));
const elementOf = (t) => (ELEMENTS.has(t) ? t : 'normal');
const learnBy = new Map(); // dex -> vg -> Map(move_id -> level)
const wanted = new Set(allDexInPool);
for (const r of data.learn) {
  if (r.pokemon_move_method_id !== '1') continue; const d = Number(r.pokemon_id); if (!wanted.has(d)) continue;
  const byVg = learnBy.get(d) ?? new Map(); const mv = byVg.get(Number(r.version_group_id)) ?? new Map();
  const lv = Number(r.level); mv.set(r.move_id, Math.min(mv.get(r.move_id) ?? 999, lv)); byVg.set(Number(r.version_group_id), mv); learnBy.set(d, byVg);
}
function candidates(dex) {
  const byVg = learnBy.get(dex); let mv = null, used = null;
  for (const n of VG_PREF) { const m = byVg?.get(vgId.get(n)); if (m && m.size) { mv = m; used = n; break; } }
  const out = [];
  for (const [id, level] of mv ?? []) {
    const m = movesById.get(id); const g = move4(m);
    if (BANNED_MOVES.has(m.identifier) || BLOCKED.test(m.identifier) || BLOCKED.test(data.moveNames[id] ?? '') || !g.power || g.power <= 0 || g.cls === 1) continue;
    out.push({ id: m.identifier, name: data.moveNames[id] ?? m.identifier, power: g.power, level, el: elementOf(g.type), vfx: vfxFor(m.identifier, g.target, g.cls) });
  }
  out.sort((a, b) => a.power - b.power || a.level - b.level || a.id.localeCompare(b.id));
  return { list: out, vg: used };
}
function formSkills(list, lineUsed) {
  const res = [null, null, null]; const taken = new Set(); const n = list.length;
  const near = (target, avoid) => { for (let o = 0; o < n; o++) for (const i of [target - o, target + o]) { const c = list[i]; if (c && !taken.has(c.id) && !(avoid && lineUsed.has(c.id))) return c; } return null; };
  for (const t of [2, 1, 0]) {
    const target = Math.round(TIER_Q[t] * (n - 1));
    const c = near(target, true) ?? near(target, false);
    if (c) { res[t] = c; taken.add(c.id); }
  }
  // thiếu đòn: bậc cao hơn nhận đòn dự phòng (đòn thật dồn xuống bậc thấp trước)
  const real = res.filter(Boolean).sort((a, b) => a.power - b.power); const out = [];
  for (const c of real) out.push({ name: c.name, el: c.el, vfx: c.vfx, id: c.id });
  const names = new Set(out.map((o) => o.name));
  for (let t = out.length; t < 3; t++) { const f = [FALLBACK[t], ...FALLBACK].find((x) => !names.has(x[0])); names.add(f[0]); out.push({ name: f[0], el: f[1], vfx: f[2], id: null, fallback: true }); }
  // đòn dự phòng đặt ở bậc cao: đã xếp thứ tự sau đòn thật
  return out;
}

// ---------------- dựng dòng ----------------
const typeOfDex = (d) => {
  const past = data.typesPast.filter((r) => Number(r.pokemon_id) === d && Number(r.generation_id) >= 4);
  let rows;
  if (past.length) { const g = Math.min(...past.map((r) => Number(r.generation_id))); rows = past.filter((r) => Number(r.generation_id) === g); }
  else rows = data.types.filter((r) => Number(r.pokemon_id) === d);
  const t = rows.find((r) => r.slot === '1'); return elementOf(data.typeNames[t.type_id]);
};
const keyOf = (d) => species.get(d).identifier;
const stats = {}; const out = []; const usedFallback = []; const vgFallbacks = [];
let skillTotals = { real: 0, fb: 0 };
lines.sort((a, b) => a[0] - b[0]);
for (const p of lines) {
  const key = keyOf(p[0]); const lineUsed = new Set(); const per = [[], [], []];
  p.forEach((d, i) => {
    const { list, vg } = candidates(d); if (vg && vg !== 'platinum') vgFallbacks.push(`${nameOf.get(d)}:${vg}`);
    const sk = formSkills(list, lineUsed); sk.forEach((s, t) => { per[t][i] = s; if (s.id) lineUsed.add(s.id); else skillTotals.fb++; if (s.id) skillTotals.real++; });
    if (sk.some((s) => s.fallback)) usedFallback.push(`${nameOf.get(d)}(${sk.filter((s) => s.fallback).length})`);
    const st = statMap.get(d); stats[d] = [st[1], st[3], st[5]];
  });
  out.push({ key, color: COLORS[typeOfDex(p[0])], el: typeOfDex(p[0]), forms: p.map((d) => ({ dex: d, name: nameOf.get(d) })), per });
}

// kiểm tra chéo: chỉ số tính lại phải khớp 24 giá trị viết tay trong BASE_STATS
const baseBlock = cfg.slice(cfg.indexOf('const HAND_STATS'), cfg.indexOf('// ---------------- Boss ----------------'));
for (const m of baseBlock.matchAll(/(\d+): \[(\d+), (\d+), (\d+)\]/g)) {
  const s = statMap.get(Number(m[1])); if (!s || s[1] !== +m[2] || s[3] !== +m[3] || s[5] !== +m[4]) throw new Error('chỉ số viết tay lệch dữ liệu: ' + m[0]);
}
for (const d of handDex) { const s = statMap.get(d); stats[d] ??= [s[1], s[3], s[5]]; }
for (const d of [152, 153, 154, 155, 156, 157, 158, 159, 160, 252, 253, 254, 255, 256, 257]) if (!stats[d]) throw new Error('thiếu stats ' + d);

// ---------------- ghi file ----------------
const q = (s) => JSON.stringify(s);
const sk = (s) => `S(${q(s.name)}, ${q(s.el)}, ${q(s.vfx)})`;
const body = out.map((l) => `  ${/^[a-z_][a-z0-9_]*$/.test(l.key) ? l.key : q(l.key)}: {
    color: ${q(l.color)}, el: ${q(l.el)},
    forms: [${l.forms.map((f) => `{ dex: ${f.dex}, name: ${q(f.name)} }`).join(', ')}],
    skills: {
${[1, 2, 3].map((t) => `      ${t}: [${l.per[t - 1].map(sk).join(', ')}],`).join('\n')}
    },
  },`).join('\n');
const MISSING_HAND = [152, 153, 154, 155, 156, 157, 158, 159, 160, 252, 253, 254, 255, 256, 257]; // dòng viết tay chưa có trong HAND_STATS
const statBody = [...MISSING_HAND, ...allDexInPool].sort((a, b) => a - b).map((d) => `  ${d}: [${stats[d].join(', ')}], // ${keyOf(d)}`).join('\n');
const ts = `// FILE SINH TỰ ĐỘNG bởi scripts/build-pool.mjs (dữ liệu PokeAPI @ ${'8ad6465'}): KHÔNG sửa tay, chạy lại script để cập nhật.
// ${out.length} dòng Pokémon (họ tiến hóa Gen 1-4, bỏ huyền thoại/thần thoại), 1-3 dạng mỗi dòng; kỹ năng từ learnset level-up thật. Luật chọn: xem đầu scripts/build-pool.mjs.
import type { Element, LineEntry, Skill, VfxKind } from './config';

const S = (name: string, el: Element, vfx: VfxKind): Skill => ({ name, el, vfx });

export const GENERATED_LINES: Record<string, LineEntry> = {
${body}
};

/** Thứ tự dòng sinh ra (theo dex dạng đầu). */
export const GENERATED_ORDER: string[] = [${out.map((l) => q(l.key)).join(', ')}];

/** Chỉ số base [HP, Def, SpDef] của các dạng sinh ra + của các dòng viết tay còn thiếu (Johto/Hoenn starter). */
export const GENERATED_STATS: Record<number, [number, number, number]> = {
${statBody}
};
`;
if (BLOCKED.test(ts)) throw new Error('đầu ra chứa chuỗi bị chặn');
fs.writeFileSync(path.join(ROOT, 'src/shared/pool.generated.ts'), ts);
const allDex = [...new Set([...handDex, ...allDexInPool])].sort((a, b) => a - b);
fs.writeFileSync(path.join(ROOT, 'scripts/pool-dex.json'), JSON.stringify({ note: 'Mọi dex của các dạng agent (sinh bởi build-pool.mjs); fetch-sprites/fetch-portraits/fetch-stats dùng.', dex: allDex }) + '\n');

const forms = out.reduce((a, l) => a + l.forms.length, 0);
console.log(`dòng sinh ra: ${out.length} (${forms} dạng); cộng 13 dòng viết tay = ${out.length + 13} dòng`);
console.log('theo số dạng:', [1, 2, 3].map((n) => `${n}: ${out.filter((l) => l.forms.length === n).length}`).join(', '));
console.log('họ bị loại (huyền thoại/thần thoại):', excluded.length, excluded.map((e) => e.join('/')).join(', '));
console.log('họ bị bỏ vì thiếu sprite/chân dung:', skippedSprite.length, skippedSprite.map((e) => e.join('/')).join(', '));
console.log('họ bị bỏ vì chính sách văn bản:', blockedFamilies.length, blockedFamilies.map((e) => e.join('/')).join(', '));
console.log('dạng dùng đòn dự phòng:', usedFallback.length, usedFallback.join(', '));
console.log('learnset không phải Platinum:', vgFallbacks.length, vgFallbacks.join(', '));
console.log('tổng ô kỹ năng: thật', skillTotals.real, 'dự phòng', skillTotals.fb);
