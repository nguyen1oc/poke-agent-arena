// Chiếu lại phần việc làm lúc game đóng: phát qua đúng đường sự kiện "trực tiếp" nhưng nén thời gian.
// Thuần (không I/O): nguồn sự kiện và việc ghi tiến độ do bên gọi cấp (server: đọc transcript; demo: dữ liệu giả).
import { REPLAY } from './config';
import type { Game } from './game';
import type { GameEvent, ReplaySummary } from './types';

/** Một đơn vị áp dụng (thường là một dòng transcript). apply() chạy mọi sự kiện của nó vào Game và trả các GameEvent; sau đó nguồn tự ghi tiến độ. */
export interface ReplayItem { ts: number; weight: number; apply(emit: boolean): GameEvent[] }
/** Các item theo THỨ TỰ THỜI GIAN toàn cục (đã trộn giữa các phiên). null = hết. */
export interface ReplaySource { next(): ReplayItem | null }

const STRUCTURAL = new Set(['summon', 'leave', 'rest', 'resolve', 'assign', 'bossDead', 'bossSpawn', 'levelup', 'snapshot', 'replay', 'replayAsk', 'wipe', 'revive']);
type Dmg = Extract<GameEvent, { t: 'damage' }>;

/** Nén một đợt sự kiện theo mức: 0 = giữ nguyên; 1 = gộp đòn liền nhau/đòn trùng; 2 = montage (mỗi con một kỹ năng gộp + một combo).
 *  Tổng sát thương luôn bằng nhau; HP boss (hpAfter) và XP cuối đợt đúng; mọi boss chết, tiến hóa, lên cấp đều được giữ. */
export function compressEvents(evs: GameEvent[], level: 0 | 1 | 2): GameEvent[] {
  if (level === 0 || evs.length < 2) return evs;
  const out: GameEvent[] = []; let seg: GameEvent[] = [];
  const flush = () => { if (seg.length) out.push(...compressSegment(seg, level)); seg = []; };
  for (const e of evs) { if (STRUCTURAL.has(e.t)) { flush(); out.push(e); } else seg.push(e); }
  flush();
  return out;
}
function compressSegment(seg: GameEvent[], level: 1 | 2): GameEvent[] {
  const lastDmg = new Map<string, number>(), lastOf = new Map<string, number>(); const castSeen = new Set<string>(); const dmgSum = new Map<string, Dmg>();
  seg.forEach((e, i) => {
    if (e.t === 'damage') {
      const k = e.id + '|' + e.n + '|' + (level === 2 ? 'x' : e.kind); lastDmg.set(k, i);
      const s = dmgSum.get(k); if (!s) dmgSum.set(k, { ...e }); else { s.amount += e.amount; s.base += e.base; s.tokens += e.tokens; s.cacheRead += e.cacheRead; s.crit = s.crit || e.crit; s.hpAfter = e.hpAfter; if (e.kind !== 'hit' && e.kind !== 'drip') s.kind = e.kind; }
    } else if (e.t === 'xp') lastOf.set('xp|' + e.info.key, i);
    else if (e.t === 'prompt' || e.t === 'heal') lastOf.set(e.t, i);
    else if (level === 2 && e.t === 'bossAttack') lastOf.set('atk', i);
  });
  const res: GameEvent[] = [];
  seg.forEach((e, i) => {
    switch (e.t) {
      case 'damage': { const k = e.id + '|' + e.n + '|' + (level === 2 ? 'x' : e.kind); if (lastDmg.get(k) === i) res.push(dmgSum.get(k)!); break; }
      case 'cast': { const k = level === 2 ? e.id : e.id + '|' + e.tier + '|' + e.cat; if (!castSeen.has(k)) { castSeen.add(k); res.push(e); } break; }
      case 'miss': { const k = 'miss|' + e.id; if (level === 1 || !castSeen.has(k)) { castSeen.add(k); res.push(e); } break; }
      case 'xp': if (lastOf.get('xp|' + e.info.key) === i) res.push(e); break;
      case 'prompt': case 'heal': if (lastOf.get(e.t) === i) res.push(e); break;
      case 'bossAttack': if (level === 1 || lastOf.get('atk') === i) res.push(e); break;
      case 'stun': { const k = 'stun'; if (!castSeen.has(k)) { castSeen.add(k); res.push(e); } break; }
      default: res.push(e);
    }
  });
  return res;
}

export interface ReplayOpts {
  game: Game; source: ReplaySource; from: number; to: number;
  /** Tổng công việc (prompt + message) sau mốc bắt đầu, dùng để chọn thời lượng và tính tiến độ. */
  work: number;
  send: (evs: GameEvent[]) => void;
  /** Gọi sau mỗi lần áp xong một đợt (để lưu tiến độ). */
  onApplied?: () => void;
  /** Gọi ngay trước khi kết thúc (vẫn ở chế độ chiếu lại): trả thêm sự kiện (vd. kết thúc subagent còn dở). */
  finalize?: () => GameEvent[];
  /** Kết thúc (kể cả tua nhanh): bên gọi chuyển sang chế độ trực tiếp. */
  onDone?: (summary: ReplaySummary) => void;
  cfg?: typeof REPLAY;
}

export class ReplayEngine {
  speed = 1; done = false; skipping = false;
  readonly seconds: number; readonly step: number;
  private cfg: typeof REPLAY; private o: ReplayOpts;
  private elapsed = 0; private lastNow: number | null = null; private applied = 0; private flushWork: number;
  private buf: GameEvent[] = []; private bufWork = 0; private lastFlush = 0; private lastProg = 0;
  private startXp: Record<string, number>;
  private sum = { prompts: 0, tokens: 0, damage: 0, bosses: 0, levelups: [] as { key: string; level: number; evolved: boolean }[] };

  constructor(o: ReplayOpts) {
    this.o = o; this.cfg = o.cfg ?? REPLAY;
    const c = this.cfg, vis = Math.min(o.work, c.visibleMax);
    this.seconds = Math.min(c.maxSec, Math.max(c.minSec, c.minSec + c.secPerWork * vis));
    this.step = Math.min(c.stepMax, this.seconds / Math.max(1, vis)); // nhiều việc: nhiều đơn vị mỗi nhịp, vẫn xong trong `seconds`
    this.flushWork = Math.max(0, o.work - vis); // phần cũ quá dài: tua nhanh (cùng luật, không vẽ)
    this.startXp = { ...o.game.xp };
    o.game.setReplay(true);
  }
  get frac() { return this.o.work > 0 ? Math.min(1, this.applied / this.o.work) : 1; }
  setSpeed(v: number) { if ((this.cfg.speeds as number[]).includes(v)) this.speed = v; }
  /** Áp phần còn lại ngay (kết quả y hệt chiếu hết). */
  skip() { this.skipping = true; }

  private tally(evs: GameEvent[]) {
    for (const e of evs) {
      if (e.t === 'damage') { this.sum.damage += e.amount; this.sum.tokens += e.tokens; }
      else if (e.t === 'prompt') this.sum.prompts++;
      else if (e.t === 'bossDead') this.sum.bosses++;
      else if (e.t === 'levelup') this.sum.levelups.push({ key: e.key, level: e.level, evolved: e.stageTo > e.stageFrom });
    }
  }
  /** Chạy tối đa budgetMs (thời gian thật của bộ xử lý); trả true khi đã xong hẳn. */
  tick(nowMs: number, budgetMs = this.cfg.sliceMs): boolean {
    if (this.done) return true;
    const t0 = performance.now();
    if (this.lastNow === null) { this.lastNow = nowMs; this.lastFlush = nowMs; this.lastProg = nowMs; this.o.send([{ t: 'replay', phase: 'start', from: this.o.from, to: this.o.to, seconds: this.seconds, speed: this.speed }]); }
    this.elapsed += Math.max(0, (nowMs - this.lastNow) / 1000) * this.speed; this.lastNow = nowMs;
    const fast = this.skipping;
    const allow = fast || this.applied >= this.o.work ? Infinity : this.elapsed / this.step + this.flushWork; // hết công việc: xả nốt các dòng không tính việc
    let ended = false;
    while (this.applied < allow || this.flushPhase()) {
      const it = this.o.source.next(); if (!it) { ended = true; break; }
      const quiet = fast || this.flushPhase();
      const evs = it.apply(true); this.applied += it.weight; this.bufWork += it.weight; this.tally(evs);
      if (!quiet) this.buf.push(...evs);
      if (performance.now() - t0 > budgetMs) break;
    }
    this.o.onApplied?.();
    const win = (this.step < 0.15 ? this.cfg.montageWindowMs : this.cfg.windowMs);
    if (this.buf.length && (nowMs - this.lastFlush >= win || ended)) this.flushBuf(nowMs);
    if (!fast && nowMs - this.lastProg >= 400) { this.lastProg = nowMs; this.o.send([{ t: 'replay', phase: 'progress', frac: this.frac, speed: this.speed }]); }
    if (ended) this.finish();
    return this.done;
  }
  private flushPhase() { return this.applied < this.flushWork; }
  private flushBuf(nowMs: number) {
    const per = this.bufWork; this.bufWork = 0; this.lastFlush = nowMs;
    const level: 0 | 1 | 2 = per <= 3 ? 0 : per <= 12 ? 1 : 2;
    const evs = compressEvents(this.buf, level); this.buf = [];
    if (evs.length) this.o.send(evs);
  }
  private finish() {
    const extra = this.o.finalize?.() ?? []; this.tally(extra); if (!this.skipping && !this.flushPhase()) this.buf.push(...extra);
    if (this.buf.length) this.flushBuf(this.lastNow ?? 0);
    const g = this.o.game; const heal = g.setReplay(false);
    const gain: { key: string; gain: number }[] = [];
    for (const [k, v] of Object.entries(g.xp)) { const d = v - (this.startXp[k] ?? 0); if (d > 1e-9) gain.push({ key: k, gain: Math.round(d * 100) / 100 }); }
    const summary: ReplaySummary = { from: this.o.from, to: this.o.to, prompts: this.sum.prompts, tokens: this.sum.tokens, damage: Math.round(this.sum.damage), bosses: this.sum.bosses, skipped: this.skipping, xp: gain, levelups: this.sum.levelups };
    const tail: GameEvent[] = [];
    if (this.skipping || this.flushWork > 0) tail.push(g.snapshot()); // đã tua: đồng bộ lại toàn bộ trạng thái cho giao diện
    tail.push(...heal, { t: 'replay', phase: 'end', summary });
    this.o.send(tail); this.done = true; this.o.onDone?.(summary);
  }
}
