// Đọc/ghi file state an toàn: kiểm tra nội dung chặt, không bao giờ thay thầm bằng state rỗng, giữ .bak luân phiên,
// ghi tạm + fsync rồi đổi tên, và khóa độc quyền (pid + kiểm tra còn sống) để hai bản không cùng ghi một state.
import fs from 'node:fs';
import path from 'node:path';
import { isLine } from '../src/shared/config';
import type { SavedGame } from '../src/shared/game';
import { openTmpWrite } from './safefs';

export const STATE_VERSION = 1;
export interface StateFile { version: number; game: SavedGame; offsets: Record<string, number>; usage?: Record<string, [string, number, number, number, number][]> }
export interface LoadResult { state: StateFile | null; notice: string | null; readOnly: boolean }

const fin = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const KEY_RE = /^[^\0]{1,200}$/;

/** Trả null nếu hợp lệ, ngược lại là lý do (không đưa nội dung vào thông báo). */
export function validateState(j: unknown): string | null {
  if (!j || typeof j !== 'object' || Array.isArray(j)) return 'không phải đối tượng';
  const s = j as Record<string, any>; const g = s.game;
  if (!g || typeof g !== 'object') return 'thiếu game';
  if (!(g.startTs === null || fin(g.startTs))) return 'startTs sai';
  if (!g.xp || typeof g.xp !== 'object' || Array.isArray(g.xp)) return 'xp sai';
  for (const [k, v] of Object.entries(g.xp)) if (!KEY_RE.test(k) || !fin(v) || v < 0) return 'xp có giá trị sai';
  if (g.assign !== undefined) {
    if (!g.assign || typeof g.assign !== 'object' || Array.isArray(g.assign)) return 'assign sai';
    for (const [a, l] of Object.entries(g.assign)) if (!/^[^+\0]{1,60}$/.test(a) || typeof l !== 'string' || !isLine(l)) return 'assign có giá trị sai';
  }
  if (g.heldXp !== undefined) { if (!g.heldXp || typeof g.heldXp !== 'object') return 'heldXp sai'; for (const v of Object.values(g.heldXp)) if (!fin(v) || v < 0) return 'heldXp sai'; }
  const b = g.boss;
  if (b !== null && b !== undefined) {
    if (typeof b !== 'object' || !fin(b.n) || b.n < 1 || !fin(b.hp) || b.hp < 0 || !fin(b.hpMax) || b.hpMax <= 0 || b.hp > b.hpMax * 1.0001) return 'boss sai';
    if (!fin(b.promptsOnBoss) || b.promptsOnBoss < 0 || typeof b.elite !== 'boolean' || typeof b.armorCracked !== 'boolean') return 'boss sai';
  }
  if (g.dv !== undefined && !fin(g.dv)) return 'dv sai';
  if (g.recs !== undefined) {
    if (!Array.isArray(g.recs) || g.recs.length > 500) return 'recs sai';
    for (const r of g.recs) if (!r || typeof r !== 'object' || typeof r.session !== 'string' || r.session.length > 200 || !fin(r.ts) || !fin(r.T) || r.T < 0 || !fin(r.D) || r.D < 0) return 'recs sai';
  }
  if (g.tasks !== undefined) {
    if (!g.tasks || typeof g.tasks !== 'object' || Array.isArray(g.tasks)) return 'tasks sai';
    const es = Object.entries(g.tasks); if (es.length > 300) return 'tasks sai';
    for (const [k, v] of es) if (k.length > 80 || !fin(v) || v < 0) return 'tasks sai';
  }
  if (g.drips !== undefined) {
    if (!Array.isArray(g.drips) || g.drips.length > 500) return 'drips sai';
    for (const d of g.drips) if (!d || typeof d !== 'object' || typeof d.id !== 'string' || typeof d.key !== 'string' || typeof d.session !== 'string' || typeof d.main !== 'boolean' || !fin(d.rem) || d.rem < 0 || !fin(d.left) || !fin(d.ivl)) return 'drips sai';
  }
  if (g.mainDown !== undefined && (!g.mainDown || typeof g.mainDown !== 'object' || !fin(g.mainDown.ms) || !fin(g.mainDown.stored) || g.mainDown.ms < 0 || g.mainDown.stored < 0)) return 'mainDown sai';
  if (g.recentD !== undefined && (!Array.isArray(g.recentD) || g.recentD.some((d: unknown) => !fin(d)))) return 'recentD sai';
  if (g.seenAgents !== undefined && (!Array.isArray(g.seenAgents) || g.seenAgents.some((d: unknown) => typeof d !== 'string'))) return 'seenAgents sai';
  if (!s.offsets || typeof s.offsets !== 'object' || Array.isArray(s.offsets)) return 'offsets sai';
  for (const v of Object.values(s.offsets)) if (!fin(v) || v < 0) return 'offsets sai';
  if (s.usage !== undefined) {
    if (!s.usage || typeof s.usage !== 'object') return 'usage sai';
    for (const list of Object.values(s.usage)) if (!Array.isArray(list) || list.length > 64 || list.some((e) => !Array.isArray(e) || e.length !== 5 || typeof e[0] !== 'string' || e.slice(1).some((x) => !fin(x) || x < 0))) return 'usage sai';
  }
  return null;
}

type Parsed = { kind: 'ok'; state: StateFile } | { kind: 'newer'; version: number } | { kind: 'bad'; why: string } | { kind: 'missing' };
function parseFile(file: string): Parsed {
  let raw: string; try { raw = fs.readFileSync(file, 'utf8'); } catch (e) { return (e as NodeJS.ErrnoException).code === 'ENOENT' ? { kind: 'missing' } : { kind: 'bad', why: 'không đọc được' }; }
  let j: any; try { j = JSON.parse(raw); } catch { return { kind: 'bad', why: 'JSON hỏng' }; }
  if (!j || typeof j !== 'object' || !fin(j.version)) return { kind: 'bad', why: 'thiếu version' };
  if (j.version > STATE_VERSION) return { kind: 'newer', version: j.version };
  if (j.version !== STATE_VERSION) return { kind: 'bad', why: 'version không rõ' };
  const why = validateState(j); return why ? { kind: 'bad', why } : { kind: 'ok', state: j as StateFile };
}

/** Đọc state; không bao giờ ghi đè file không đọc được. Hỏng thì dời sang state.corrupt-<ts>.json và thử .bak; bản mới hơn thì chỉ đọc (readOnly, không ghi). */
export function loadState(file: string, now = Date.now()): LoadResult {
  const bak = file + '.bak';
  const p = parseFile(file);
  if (p.kind === 'ok') return { state: p.state, notice: null, readOnly: false };
  if (p.kind === 'newer') return { state: null, notice: `File lưu do phiên bản game mới hơn (v${p.version}) tạo ra nên game này KHÔNG ghi đè. Hãy cập nhật game hoặc đổi ARENA_STATE_FILE. Lần chạy này không lưu tiến độ.`, readOnly: true };
  let notice: string | null = null;
  if (p.kind === 'bad') {
    const aside = file.replace(/\.json$/, '') + `.corrupt-${now}.json`;
    try { fs.renameSync(file, aside); notice = `File lưu bị hỏng (${p.why}). Đã dời sang ${aside.split(/[\\/]/).pop()} (không xóa).`; }
    catch { notice = `File lưu bị hỏng (${p.why}) và không dời được; game không ghi đè nó. Lần chạy này không lưu tiến độ.`; return { state: null, notice, readOnly: true }; }
  }
  const b = parseFile(bak);
  if (b.kind === 'ok') return { state: b.state, notice: (notice ?? 'Không thấy file lưu chính.') + ' Đã khôi phục từ bản sao lưu gần nhất (.bak); có thể mất vài phút tiến độ.', readOnly: false };
  if (b.kind === 'newer') return { state: null, notice: 'Bản sao lưu do phiên bản game mới hơn tạo ra nên không dùng. Lần chạy này không lưu tiến độ.', readOnly: true };
  return { state: null, notice: notice ? notice + ' Không có bản sao lưu dùng được; bắt đầu mới.' : null, readOnly: false };
}

/** Ghi nguyên tử: file tạm + fsync + đổi tên; .bak luân phiên (sao chép bản hợp lệ cũ trước khi thay, tối đa mỗi bakEveryMs). */
let lastBak = new Map<string, number>();
export function saveState(file: string, body: StateFile, rename: (a: string, b: string) => void, now = Date.now(), bakEveryMs = 120000) {
  const tmp = file + '.tmp';
  let mode = 0o600; try { mode = fs.statSync(file).mode & 0o777; } catch { /* file mới: 0600; file đã có giữ nguyên quyền của người dùng */ }
  const fd = openTmpWrite(tmp, mode);
  try { if (process.platform !== 'win32') fs.fchmodSync(fd, mode); } catch { /* bỏ */ }
  try { fs.writeSync(fd, JSON.stringify(body)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  if (now - (lastBak.get(file) ?? -1e15) >= bakEveryMs && parseFile(file).kind === 'ok') { try { fs.copyFileSync(file, file + '.bak'); lastBak.set(file, now); } catch { /* không có bak thì thôi */ } }
  rename(tmp, file);
}
export const _resetBakClock = () => { lastBak = new Map(); };

// ---------------- khóa ----------------
export interface Lock { ok: boolean; pid?: number; release(): void }
export function pidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM'; }
}
/** Khóa độc quyền qua file `<state>.lock` (tạo bằng cờ wx). Khóa của tiến trình đã chết (kể cả trên Windows) được thu hồi. */
export function acquireLock(stateFile: string, pid = process.pid, alive: (p: number) => boolean = pidAlive): Lock {
  const lf = stateFile + '.lock'; fs.mkdirSync(path.dirname(lf), { recursive: true, mode: 0o700 });
  const mine = JSON.stringify({ pid, t: Date.now() });
  for (let i = 0; i < 4; i++) {
    try {
      const fd = fs.openSync(lf, 'wx', 0o600); try { fs.writeSync(fd, mine); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
      return { ok: true, release: () => { try { const j = JSON.parse(fs.readFileSync(lf, 'utf8')); if (j.pid === pid) fs.unlinkSync(lf); } catch { /* đã mất */ } } };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
      let other = -1; try { other = Number(JSON.parse(fs.readFileSync(lf, 'utf8')).pid); } catch { /* khóa hỏng: coi như cũ */ }
      if (other === pid) return { ok: true, release: () => { try { fs.unlinkSync(lf); } catch { /* */ } } };
      if (other > 0 && alive(other)) return { ok: false, pid: other, release: () => {} };
      try { fs.unlinkSync(lf); } catch { /* người khác vừa thu hồi */ }
    }
  }
  return { ok: false, release: () => {} };
}
