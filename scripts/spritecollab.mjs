// Dùng chung cho các script tải: commit PMD SpriteCollab được GHIM (không theo nhánh master) và trình dựng CREDITS.md.
// Dữ liệu tải về là không tin cậy: credit_names.txt chỉ được parse bằng quy tắc chặt, giới hạn kích thước, và mọi tên đều được làm sạch cho Markdown.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** Commit SHA cố định của https://github.com/PMDCollab/SpriteCollab. Đổi có chủ ý khi muốn cập nhật sprite. */
export const SPRITECOLLAB_SHA = '939768a8b2b7576c22434c8fdccc88749e1e5b5e';
if (!/^[0-9a-f]{40}$/.test(SPRITECOLLAB_SHA)) throw new Error('SHA không hợp lệ');
export const RAW = `https://raw.githubusercontent.com/PMDCollab/SpriteCollab/${SPRITECOLLAB_SHA}/`;
const BLOB = `https://github.com/PMDCollab/SpriteCollab/blob/${SPRITECOLLAB_SHA}/`;
/** Các anim bắt buộc của sprite agent (fetch-sprites.mjs tải, build-pool.mjs kiểm tra tồn tại). */
export const ANIMS = ['Idle', 'Walk', 'Attack', 'Charge', 'Shoot', 'Hurt', 'Sleep'];
/** Anim thiếu ở một số Pokémon (ví dụ Pichu, Clefairy không có Shoot): dùng anim thay thế đầu tiên có sẵn. Chỉ liệt kê những cặp đã kiểm tra. */
export const ANIM_FALLBACK = { Shoot: ['Attack', 'Strike', 'Charge'], Charge: ['Attack'], Attack: ['Strike', 'Swing'] };
/** Tên anim thật (sau CopyOf, hoặc anim thay thế) cho `name` trong bảng anim đã parse `all` ({tên: {copyOf?, fw?}}); null nếu không có. */
export function resolveAnim(all, name) {
  for (const cand of [name, ...(ANIM_FALLBACK[name] ?? [])]) {
    let src = cand, hops = 0;
    while (all[src]?.copyOf && hops++ < 5) src = all[src].copyOf;
    if (all[src] && !all[src].copyOf) return src;
  }
  return null;
}
const MAX_NAMES_BYTES = 1024 * 1024;

/** Tên tác giả -> văn bản Markdown an toàn: bỏ ký tự điều khiển, cắt độ dài, thoát ký tự đặc biệt (không để tên tạo liên kết/HTML). */
export function mdSafe(s) {
  const t = String(s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  return t.replace(/[\\`*_{}\[\]()<>#+!|~&@:]/g, (c) => '\\' + c);
}
const ID_RE = /^<@!?(\d{5,25})>$/;
/** credit_names.txt: dòng đầu là tiêu đề "Name\tDiscord\tContact"; trả Map(discordId -> tên). */
export function parseCreditNames(text) {
  const map = new Map();
  for (const line of text.split(/\r?\n/).slice(1)) {
    const [name, discord] = line.split('\t'); const m = ID_RE.exec((discord ?? '').trim());
    if (m && name && name.trim()) map.set(m[1], name.trim());
  }
  return map;
}
export async function fetchCreditNames() {
  const r = await fetch(RAW + 'credit_names.txt', { headers: { 'User-Agent': 'poke-agent-arena-credits' } });
  if (!r.ok) throw new Error('HTTP ' + r.status + ' credit_names.txt');
  const b = Buffer.from(await r.arrayBuffer());
  if (b.length > MAX_NAMES_BYTES) throw new Error('credit_names.txt quá lớn');
  return parseCreditNames(b.toString('utf8'));
}
/** Tác giả (cột 2 của credits.txt) của một dex; id Discord đổi thành tên, id lạ -> null (sẽ ghi "xem credits.txt"). */
export function authorsOf(creditsTxt, names) {
  const out = []; let unknown = false;
  for (const l of creditsTxt.split('\n')) {
    const a = (l.split('\t')[1] ?? '').trim(); if (!a) continue;
    const m = ID_RE.exec(a);
    const nm = m ? names.get(m[1]) : a;
    if (nm) { if (!out.includes(nm)) out.push(nm); } else unknown = true;
  }
  return { names: out, unknown };
}
function section(kind, dirName, names) {
  const dir = path.join(ROOT, 'public', dirName); let ids = [];
  try { ids = fs.readdirSync(dir).filter((d) => /^\d{4}$/.test(d) && fs.existsSync(path.join(dir, d, 'credits.txt'))).sort(); } catch { /* chưa có */ }
  return ids.map((id) => {
    const a = authorsOf(fs.readFileSync(path.join(dir, id, 'credits.txt'), 'utf8'), names);
    const parts = a.names.map(mdSafe); if (a.unknown || !parts.length) parts.push(`xem credits.txt ([${kind}/${id}](${BLOB}${kind}/${id}/credits.txt))`);
    return `- Dex ${id}: ${parts.join(', ')}`;
  }).join('\n');
}
/** Dựng lại CREDITS.md từ credits.txt đã có trên đĩa (không tải lại sprite). Chỉ cần mạng để lấy credit_names.txt. */
export async function writeCredits() {
  const names = await fetchCreditNames();
  const md = `# Credits

Hình ảnh lấy từ dự án **PMD SpriteCollab** (https://github.com/PMDCollab/SpriteCollab, commit \`${SPRITECOLLAB_SHA}\`),
giấy phép **CC BY-NC 4.0** (chỉ dùng phi thương mại, bắt buộc ghi công). Nhân vật Pokémon thuộc The Pokémon Company /
Nintendo / Game Freak; dự án này là sản phẩm fan, cá nhân, không thương mại.

Tên tác giả lấy từ \`credit_names.txt\` của SpriteCollab (đổi từ id Discord sang tên công khai); nguyên văn credits.txt của
từng dex nằm ở \`public/sprites/<dex>/credits.txt\` và \`public/portraits/<dex>/credits.txt\`.

## Sprite

${section('sprite', 'sprites', names)}

## Chân dung (portrait)

${section('portrait', 'portraits', names)}
`;
  fs.writeFileSync(path.join(ROOT, 'CREDITS.md'), md);
  return md;
}
