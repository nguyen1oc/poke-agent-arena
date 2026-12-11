// Nhạc riêng của người dùng: thư mục music/ trong dự án, CHỈ các tên cố định battle|elite|calm + .ogg/.mp3/.wav.
// Không nhận đường dẫn từ giao diện; bỏ qua liên kết tượng trưng và file quá lớn; không gửi đi đâu ngoài cửa sổ của chính app.
import fs from 'node:fs';
import path from 'node:path';
import { openRegular } from './safefs';

export const MUSIC_MODES = ['battle', 'elite', 'calm'] as const;
export type MusicModeName = (typeof MUSIC_MODES)[number];
const EXT: Record<string, string> = { '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
export const MAX_USER_MUSIC = 40 * 1024 * 1024;

export const musicDir = (root: string) => (process.env.ARENA_MUSIC_DIR ? path.resolve(process.env.ARENA_MUSIC_DIR) : path.join(root, 'music'));

/** File hợp lệ cho một chế độ, hoặc null. Ưu tiên .ogg, .mp3, .wav. */
export function userTrack(dir: string, mode: string): { file: string; path: string; type: string } | null {
  if (!(MUSIC_MODES as readonly string[]).includes(mode)) return null;
  for (const ext of Object.keys(EXT)) {
    const p = path.join(dir, mode + ext);
    try { const st = fs.lstatSync(p); if (st.isFile() && !st.isSymbolicLink() && st.size > 0 && st.size <= MAX_USER_MUSIC) return { file: mode + ext, path: p, type: EXT[ext] }; } catch { /* không có */ }
  }
  return null;
}
export function userMusicList(dir: string): Record<MusicModeName, string | null> {
  const o = {} as Record<MusicModeName, string | null>; for (const m of MUSIC_MODES) o[m] = userTrack(dir, m)?.file ?? null; return o;
}
/** Xử lý đường dẫn con của /user-music/...; trả null nếu không thuộc tuyến này. */
export function userMusicRoute(dir: string, sub: string): { status: number; type: string; body: Buffer | string } | null {
  if (sub === 'list') return { status: 200, type: 'application/json; charset=utf-8', body: JSON.stringify(userMusicList(dir)) };
  const t = /^(battle|elite|calm)$/.test(sub) ? userTrack(dir, sub) : null;
  if (!t) return { status: 404, type: 'text/plain; charset=utf-8', body: 'not found' };
  try { const fd = openRegular(t.path); if (fd < 0) throw new Error('x'); try { return { status: 200, type: t.type, body: fs.readFileSync(fd) }; } finally { fs.closeSync(fd); } } catch { return { status: 404, type: 'text/plain; charset=utf-8', body: 'not found' }; }
}
