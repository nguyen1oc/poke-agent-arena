// Lõi trò chơi thuần (không I/O). Server dùng để theo dõi transcript thật (có lưu state),
// trình duyệt dùng lại chính nó cho chế độ demo (state trong RAM, không đụng file).
import { BOSS, COMBAT, DAMAGE, DRIP, DEFAULT_ASSIGN, PICK, LINES, dict, isLine, LINE_SPARE_ORDER, MAIN_AGENT, entryOf, pairKey, splitKey } from './config';
import type { Activity, BossState, CreatureInfo, GameEvent, ToolCat, XpInfo } from './types';
import { XP } from './config';
import {
  armorLimit, bossHitFraction, bossHpMax, clampXp, damageBonus, isElite, levelFromXp, median, messageDamage, agentKey, stageForLevel,
  weightedTokens, xpForLevel,
} from './rules';
import { Combat, type CombatCreature, type CombatHost } from './combat';
import type { HitKind } from './types';
import { TOOLS } from './config';

/** Đòn thường chưa tung của một creature (60% sát thương message, rải đều). */
export interface Drip { id: string; key: string; session: string; main: boolean; rem: number; left: number; ivl: number; next: number }
interface PromptRec { session: string; ts: number; T: number; D: number }
interface AgentRec { session: string; key: string; rec: PromptRec; alive: boolean }
/** Subagent đang có mặt (theo phiên/agent), độc lập với việc có phát sự kiện hay không: dùng để không trùng Pokémon. */
interface LiveAgent { type: string; line: string; pending: boolean; session: string; id: string }
interface Creature { id: string; session: string; key: string; main: boolean; resting: boolean }
/** Subagent đang đứng dạng viên nang, chờ người dùng chọn Pokémon cho loại agent của nó. */
interface Pend { id: string; agent: string; since: number; recK: string }

export interface SavedGame {
  startTs: number | null;
  assign?: Record<string, string>;
  xp: Record<string, number>;
  boss: BossState | null;
  recentD: number[];
  seenAgents: string[];
  /** XP mời subagent chưa có Pokémon: giữ theo loại, cộng đúng một lần vào cặp được chọn sau đó. */
  heldXp?: Record<string, number>;
  /** Phiên bản công thức D của recentD (khác BOSS.dVersion: không dùng lẫn, chờ nạp lại từ lịch sử). */
  dv?: number;
  /** Sát thương đòn thường chưa tung: lưu để khởi động lại không mất, không tính hai lần. */
  drips?: { id: string; key: string; session: string; main: boolean; rem: number; left: number; ivl: number }[];
  /** Main đang nằm: còn bao nhiêu ms và sát thương cất lại (các con khác không lưu qua khởi động lại). */
  mainDown?: { ms: number; stored: number };
  /** Các bản ghi D theo prompt (kèm phiên) để nạp lại chính xác, kể cả khi dừng giữa chừng lúc chiếu lại. */
  recs?: { session: string; ts: number; T: number; D: number }[];
  /** Sát thương subagent đã gây trong task hiện tại (cho đòn Charge), theo id creature. */
  tasks?: Record<string, number>;
  /** Dòng Pokémon thực sự của từng subagent đang có mặt (phiên/agent -> dòng): giữ cố định qua khởi động lại. */
  agentLines?: Record<string, string>;
}

/** Chỉ có MỘT main duy nhất (đại diện mọi phiên): id cố định 'main'. Subagent: <phiên>:<agent>. */
export const MAIN_ID = 'main';
export const creatureId = (session: string, agent: string | null) =>
  agent ? `${session.slice(0, 8)}:${agent.replace(/^agent-/, '').slice(0, 8)}` : MAIN_ID;

export function tierOfCat(cat: ToolCat): 1 | 2 {
  return cat === 'read' || cat === 'bash_read' ? 1 : cat === 'other' ? (TOOLS.defaultTier === 1 ? 1 : 2) : 2;
}

export class Game {
  startTs: number | null;
  assign: Record<string, string> = dict({});
  xp: Record<string, number> = dict({});
  boss: BossState | null = null;
  private log: PromptRec[] = [];
  private sessionPrompts = new Map<string, PromptRec[]>();
  private agents = new Map<string, AgentRec>();
  private seenAgents = new Set<string>();
  heldXp: Record<string, number> = dict({});
  private creatures = new Map<string, Creature>();
  private pend = new Map<string, Pend>();
  /** Đồng hồ thật (ms) để tính hạn tự chọn; test có thể thay. */
  clock: () => number = Date.now;
  private rng: () => number;
  private activeSessions = new Set<string>();
  dirty = false;
  /** true: đang chiếu lại lịch sử (không ai gục, đòn thường tính ngay theo thứ tự sự kiện, không hỏi chọn Pokémon). */
  replay = false;
  private savedTasks: Record<string, number> = dict({});
  readonly combat: Combat;
  drips = new Map<string, Drip>();
  /** true: state cũ (D theo prompt): arena phải nạp lại recentD từ lịch sử rồi gọi reseed(). */
  legacyD = false;
  private restore: SavedGame | null = null;
  private live = new Map<string, LiveAgent>();
  private savedLines: Record<string, string> = dict({});

  /** now = mốc bắt đầu (null: chưa bấm "Bắt đầu", chưa gì được tính). */
  constructor(saved: SavedGame | null, now: number | null, rng: () => number = Math.random) {
    const host: CombatHost = {
      hitFraction: (key) => bossHitFraction(entryOf(key).forms[stageForLevel(this.levelOf(key))].dex),
      bossElite: () => !!this.boss?.elite,
      hitBoss: (amount, c, kind) => { const o: GameEvent[] = []; this.dealToBoss(amount, c.id, c.key, c.session, kind, 0, 0, false, true, o); return o; },
      now: () => this.clock(),
      loseXp: (key) => this.loseXp(key),
      healBoss: (f) => { this.ensureBoss(); const b = this.boss!; b.hp = Math.min(b.hpMax, b.hp + f * b.hpMax); this.dirty = true; return b.hp; },
    };
    this.rng = rng;
    this.combat = new Combat(host, rng);
    if (saved?.assign) for (const [a, l] of Object.entries(saved.assign)) if (isLine(l) && /^[^+]{1,60}$/.test(a)) this.assign[a] = l;
    if (!this.assign[MAIN_AGENT]) this.assign[MAIN_AGENT] = DEFAULT_ASSIGN.main;
    // main luôn có mặt trên sân (kể cả khi rảnh / chưa có phiên nào)
    const mk = pairKey(MAIN_AGENT, this.assign[MAIN_AGENT]);
    this.creatures.set(MAIN_ID, { id: MAIN_ID, session: '', key: mk, main: true, resting: true });
    this.combat.add(MAIN_ID, mk, '', true);
    this.startTs = saved ? (saved.startTs ?? null) : now;
    if (saved) {
      for (const [k0, v] of Object.entries(saved.xp ?? {})) {
        if (!Number.isFinite(v)) continue;
        // định dạng cũ: key theo vai trò -> cặp (vai trò, dòng mặc định)
        const k = k0.includes('+') ? k0 : pairKey(k0 === 'other' ? 'general-purpose' : k0, DEFAULT_ASSIGN[k0] ?? 'bulbasaur');
        const { line } = splitKey(k); if (!isLine(line)) continue;
        this.xp[k] = clampXp((this.xp[k] ?? 0) + v);
      }
      this.boss = saved.boss ? { ...saved.boss, armorNeed: 0 } : null;
      this.legacyD = saved.dv !== BOSS.dVersion;
      this.log = this.legacyD ? [] : (saved.recentD ?? []).filter(Number.isFinite).map((D) => ({ session: '', ts: 0, T: 0, D }));
      if (!this.legacyD && Array.isArray(saved.recs) && saved.recs.length) { // bản ghi đầy đủ: nạp lại đúng cả bản ghi đang dở của từng phiên
        this.log = saved.recs.filter((r) => r && typeof r.session === 'string' && Number.isFinite(r.ts) && Number.isFinite(r.T) && Number.isFinite(r.D)).map((r) => ({ session: r.session, ts: r.ts, T: r.T, D: r.D }));
        for (const r of this.log) { if (!r.session) continue; const l = this.sessionPrompts.get(r.session) ?? []; l.push(r); this.sessionPrompts.set(r.session, l); }
      }
      for (const [id, v] of Object.entries(saved.tasks ?? {})) if (Number.isFinite(v) && v > 0 && id.length < 80) this.savedTasks[id] = v;
      for (const [k, l] of Object.entries(saved.agentLines ?? {})) if (typeof l === 'string' && isLine(l) && k.length < 200) this.savedLines[k] = l;
      this.restore = saved;
      for (const a of saved.seenAgents ?? []) this.seenAgents.add(a);
      for (const [a, v] of Object.entries(saved.heldXp ?? {})) if (Number.isFinite(v) && v > 0 && /^[^+]{1,60}$/.test(a)) this.heldXp[a] = v;
    }
    if (this.boss) { this.boss.armorNeed = armorLimit(this.boss.n); this.boss.armorCracked = this.boss.promptsOnBoss >= this.boss.armorNeed; if (this.legacyD) this.recalcBoss(); }
    this.dirty = !saved || this.legacyD;
  }

  /** Nạp lại M từ lịch sử (công thức mới); HP boss đang đánh giữ nguyên PHẦN TRĂM, số prompt giữ nguyên. */
  reseed(ds: number[]) { this.log = ds.filter(Number.isFinite).map((D) => ({ session: '', ts: 0, T: 0, D })); this.legacyD = false; this.recalcBoss(); }
  recentLog(): number[] { return this.log.map((r) => r.D); }
  recalcBoss() {
    const b = this.boss; if (!b) return;
    const frac = b.hpMax > 0 ? Math.max(0, Math.min(1, b.hp / b.hpMax)) : 1;
    b.hpMax = bossHpMax(b.n, this.medianM()); b.hp = frac * b.hpMax;
    b.armorNeed = armorLimit(b.n); b.armorCracked = b.promptsOnBoss >= b.armorNeed; this.dirty = true;
  }
  /** Gục: mất tối đa faintXpLoss XP nhưng không bao giờ xuống dưới đầu level hiện tại. Trả phần thực sự mất. */
  private loseXp(key: string): number {
    const cur = this.xp[key] ?? 0, floor = xpForLevel(levelFromXp(cur));
    const loss = Math.max(0, Math.min(COMBAT.faintXpLoss, cur - floor));
    if (loss > 0) { this.xp[key] = clampXp(cur - loss); this.dirty = true; }
    return Math.round(loss * 1e6) / 1e6;
  }

  serialize(): SavedGame {
    return {
      startTs: this.startTs, assign: { ...this.assign }, xp: { ...this.xp }, boss: this.boss ? { ...this.boss } : null,
      recentD: this.log.slice(-BOSS.medianWindow).map((r) => Math.round(r.D * 100) / 100),
      seenAgents: [...this.seenAgents], heldXp: { ...this.heldXp }, dv: BOSS.dVersion,
      agentLines: (() => { const o: Record<string, string> = {}; for (const [k, l] of this.live) if (!l.pending) o[k] = l.line; return o; })(),
      recs: this.log.slice(-BOSS.medianWindow).map((r) => ({ session: r.session, ts: r.ts, T: r.T, D: r.D })),
      tasks: (() => { const o: Record<string, number> = {}; for (const c of this.combat.creatures.values()) if (!c.main && c.taskDealt > 0) o[c.id] = Math.round(c.taskDealt * 1e4) / 1e4; return o; })(),
      drips: [...this.drips.values()].map((d) => ({ id: d.id, key: d.key, session: d.session, main: d.main, rem: Math.round(d.rem * 1e4) / 1e4, left: d.left, ivl: d.ivl })),
      ...(() => { const c = this.combat.get(MAIN_ID); return c?.fainted ? { mainDown: { ms: Math.max(0, c.downUntil - this.clock()), stored: c.stored } } : {}; })(),
    };
  }

  // ---------- XP ----------
  xpInfo(key: string): XpInfo {
    const xp = this.xp[key] ?? 0, level = levelFromXp(xp), max = level >= XP.levelCap;
    return { key, xp, level, stage: stageForLevel(level), max, levelStartXp: xpForLevel(level), nextXp: max ? null : xpForLevel(level + 1) };
  }
  levelOf = (key: string) => levelFromXp(this.xp[key] ?? 0);

  // ---------- Gán Pokémon cho agent ----------
  mainKey() { return pairKey(MAIN_AGENT, this.assign[MAIN_AGENT]); }
  /** Dòng sẽ được gán cho agent chưa có gán (không đổi state): mặc định cũ, nếu không có thì dòng chưa dùng, hết thì dòng ít dùng nhất. */
  peekLine(agent: string): string {
    const cur = this.assign[agent]; if (cur) return cur;
    const used = new Map<string, number>(); for (const l of Object.values(this.assign)) used.set(l, (used.get(l) ?? 0) + 1);
    let line = DEFAULT_ASSIGN[agent];
    if (!line || (used.get(line) ?? 0) > 0) line = LINE_SPARE_ORDER.find((l) => !used.has(l)) ?? [...LINE_SPARE_ORDER].sort((a, b) => (used.get(a) ?? 0) - (used.get(b) ?? 0))[0];
    return line;
  }
  /** Dòng đang gán cho agent; agent mới thì tự gán (xem peekLine). */
  ensureAgent(agent: string, out?: GameEvent[]): string {
    const cur = this.assign[agent]; if (cur) return cur;
    const line = this.peekLine(agent);
    this.assign[agent] = line; this.dirty = true;
    out?.push({ t: 'assign', agent, line, key: pairKey(agent, line), info: this.xpInfo(pairKey(agent, line)), auto: true });
    return line;
  }
  /** Các dòng đang có người dùng trên sân: main và mọi subagent đã có Pokémon (con đang chờ chọn chưa tính), trừ `exceptK`. */
  usedLines(exceptK?: string): Set<string> {
    const u = new Set<string>([this.assign[MAIN_AGENT]]);
    for (const [k, l] of this.live) if (!l.pending && k !== exceptK) u.add(l.line);
    return u;
  }
  private typeOnField(type: string, exceptK?: string) { for (const [k, l] of this.live) if (k !== exceptK && l.type === type) return true; return false; }
  /** Chọn dòng cho agent: trước hết các dòng đã nuôi (xp>0) theo trọng số level, nếu không thì ngẫu nhiên; luôn tránh dòng đang có trên sân (`avoid`).
   *  avoidAssigned: tránh luôn dòng đang gán cho loại khác (luật cũ). Chỉ khi 13 dòng đều đang dùng mới cho phép trùng (chọn dòng ít người dùng nhất).
   *  u: số trong [0,1) thay cho rng (để kết quả không phụ thuộc thứ tự gọi: chiếu lại / bỏ qua / khởi động lại giống nhau). */
  pickLine(agent: string, avoid: Set<string> = this.usedLines(), avoidAssigned = true, u?: number): string {
    const rnd = () => (u !== undefined ? u : this.rng());
    const all = Object.keys(LINES);
    const raised = all.filter((l) => !avoid.has(l) && (this.xp[pairKey(agent, l)] ?? 0) > 0);
    if (raised.length) {
      const w = raised.map((l) => this.levelOf(pairKey(agent, l)));
      let r = rnd() * w.reduce((a, b) => a + b, 0);
      for (let i = 0; i < raised.length; i++) { r -= w[i]; if (r < 0) return raised[i]; }
      return raised[raised.length - 1];
    }
    const taken = new Set(avoid); if (avoidAssigned) for (const l of Object.values(this.assign)) taken.add(l);
    let pool = all.filter((l) => !taken.has(l));
    if (!pool.length) pool = all.filter((l) => !avoid.has(l));
    if (!pool.length) { // cả 13 dòng đều đang dùng: cho phép trùng, ưu tiên dòng ít người dùng nhất
      const cnt = new Map<string, number>(); for (const l of this.live.values()) if (!l.pending) cnt.set(l.line, (cnt.get(l.line) ?? 0) + 1); cnt.set(this.assign[MAIN_AGENT], (cnt.get(this.assign[MAIN_AGENT]) ?? 0) + 1);
      const m = Math.min(...all.map((l) => cnt.get(l) ?? 0)); pool = all.filter((l) => (cnt.get(l) ?? 0) === m);
    }
    return pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))];
  }
  /** Số giả ngẫu nhiên cố định theo một chuỗi (FNV-1a): cùng phiên/agent luôn ra cùng một số. */
  private hash01(str: string): number { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000003) / 1000003; }
  /** Dòng thay thế cho con thứ hai trở đi của cùng loại: không trùng ai trên sân, không đổi gán nhớ của loại. */
  private extraLine(type: string, k: string): string { return this.pickLine(type, this.usedLines(k), false, this.hash01(k)); }
  /** Cặp để dùng cho agent chưa biết/chưa gán MÀ KHÔNG tạo gán (không đổi state). */
  peekKey(agent: string) { return pairKey(agent, this.assign[agent] ?? this.peekLine(agent)); }
  private flushHeld(agent: string, key: string, out: GameEvent[] | null) { const h = this.heldXp[agent]; if (h > 0) { delete this.heldXp[agent]; this.dirty = true; this.addXp(key, h, out); } }
  keyOf(agent: string, out?: GameEvent[]) { return pairKey(agent, this.ensureAgent(agent, out)); }
  /** Đổi Pokémon của một agent. Main đổi ngay; subagent đã triệu hồi giữ cặp cũ tới khi rời sân. XP của cặp cũ được giữ nguyên. */
  setAssign(agent: string, line: string): GameEvent[] {
    if (!isLine(line) || !/^[^+]{1,60}$/.test(agent)) return [];
    const before = this.assign[agent]; this.assign[agent] = line; this.dirty = true;
    const key = pairKey(agent, line); const out: GameEvent[] = [{ t: 'assign', agent, line, key, info: this.xpInfo(key), auto: false }];
    if (agent === MAIN_AGENT && before !== line) {
      const m = this.creatures.get(MAIN_ID)!; m.key = key; const cc = this.combat.get(MAIN_ID); if (cc) cc.key = key;
    }
    this.resolveType(agent, line, false, out); this.flushHeld(agent, key, out);
    return out;
  }
  // ---------- Chọn khi triệu hồi ----------
  /** Người dùng chọn (hoặc tự chọn) xong cho loại agent: mọi con đang chờ của loại đó nhận cặp mới, XP giữ lại được cộng đúng một lần. */
  private resolveType(agent: string, line: string, auto: boolean, out: GameEvent[]) {
    const mine = [...this.pend.values()].filter((p) => p.agent === agent).sort((x, y) => x.since - y.since);
    if (!mine.length) return;
    const groups = new Map<string, string[]>(); // key -> ids
    mine.forEach((p, i) => {
      this.pend.delete(p.id);
      const lv = this.live.get(p.recK);
      if (lv) lv.pending = false;
      let ln = line;
      if (i > 0) { ln = this.extraLine(agent, p.recK); if (lv) lv.line = ln; } else if (lv) lv.line = line;
      const key = pairKey(agent, ln);
      const c = this.creatures.get(p.id); if (c) c.key = key;
      const cc = this.combat.get(p.id); if (cc) cc.key = key;
      const rec = this.agents.get(p.recK); if (rec) rec.key = key;
      groups.set(key, [...(groups.get(key) ?? []), p.id]);
      if (i > 0) { // XP mời của con này đi vào đúng cặp của nó, một lần
        const take = Math.min(this.heldXp[agent] ?? 0, XP.perSubagentInvocation);
        if (take > 0) { this.heldXp[agent] -= take; if (this.heldXp[agent] <= 1e-9) delete this.heldXp[agent]; this.addXp(key, take, out); }
      }
    });
    for (const [key, ids] of groups) { const ln = splitKey(key).line; out.push({ t: 'resolve', agent, line: ln, key, ids, auto, info: this.xpInfo(key) }); }
    this.flushHeld(agent, pairKey(agent, line), out); this.dirty = true;
  }
  /** Tự chọn cho loại agent đang chờ (hết hạn, hoặc con đó kết thúc trước khi chọn) và giữ làm gán chính thức. */
  private autoResolve(agent: string, out: GameEvent[]) {
    if (![...this.pend.values()].some((p) => p.agent === agent)) return;
    if (!this.assign[agent]) {
      const line = this.pickLine(agent); this.assign[agent] = line; this.dirty = true;
      out.push({ t: 'assign', agent, line, key: pairKey(agent, line), info: this.xpInfo(pairKey(agent, line)), auto: true });
    }
    this.resolveType(agent, this.assign[agent], true, out);
  }
  /** Một con đang chờ rời sân: chỉ tự chọn nếu nó là con chờ cuối cùng của loại; còn con khác trong hạn thì giữ câu hỏi. */
  private endPending(id: string, out: GameEvent[]) {
    const pp = this.pend.get(id); if (!pp) return;
    if ([...this.pend.values()].some((x) => x.id !== id && x.agent === pp.agent)) this.pend.delete(id);
    else this.autoResolve(pp.agent, out);
  }
  /** Gọi định kỳ: tự chọn cho các loại đã chờ quá hạn. */
  tick(now = this.clock()): GameEvent[] {
    const out: GameEvent[] = [];
    this.applyRestore();
    const n0 = this.boss?.n ?? 1;
    for (const agent of new Set([...this.pend.values()].map((p) => p.agent))) if (now >= this.typeDeadline(agent)) this.autoResolve(agent, out);
    out.push(...this.combat.tick()); // hết 5 s nằm: đứng dậy (cả đội cùng lúc), nhả sát thương cất lại
    this.tickDrips(out);
    return this.finalize(out, n0);
  }
  // ---------- Đòn thường rải đều ----------
  private hitsFor(rem: number) { return Math.max(DRIP.minHits, Math.min(DRIP.maxHits, Math.ceil(rem / DRIP.hitUnit))); }
  private enqueueDrip(id: string, key: string, session: string, main: boolean, rem: number, out?: GameEvent[]) {
    if (this.replay && out) { this.dealToBoss(rem, id, key, session, 'drip', 0, 0, false, true, out, rem); return; } // chiếu lại: tính ngay theo thứ tự sự kiện (không phụ thuộc đồng hồ)
    const t = this.clock(); const d = this.drips.get(id);
    if (d) { d.rem += rem; d.left = Math.min(DRIP.maxHits, d.left + this.hitsFor(rem)); d.ivl = Math.max(DRIP.minIntervalMs, d.ivl * DRIP.speedup); d.next = Math.min(d.next, t + d.ivl); d.key = key; }
    else this.drips.set(id, { id, key, session, main, rem, left: this.hitsFor(rem), ivl: DRIP.intervalMs, next: t + DRIP.intervalMs });
    this.dirty = true;
  }
  /** Lấy hết phần chưa tung của một creature (xả cho đòn kết). */
  private takeDrip(id: string): Drip | null { const d = this.drips.get(id); if (d) { this.drips.delete(id); this.dirty = true; } return d ?? null; }
  /** Phần chưa tung của con vừa gục vào kho theo luật cũ (giảm nửa). */
  private dripToStore(id: string, out: GameEvent[]) {
    const d = this.takeDrip(id); const c = this.combat.get(id); if (!d || !c) return;
    const r = this.combat.onTokenDamage(id, d.rem);
    if ('stored' in r) out.push({ t: 'stored', id, amount: r.stored, tokens: 0 });
  }
  private tickDrips(out: GameEvent[]) {
    const t = this.clock();
    for (const d of [...this.drips.values()]) {
      if (t < d.next) continue;
      const c = this.combat.get(d.id);
      if (!c) { this.drips.delete(d.id); continue; }
      if (c.fainted) { this.dripToStore(d.id, out); continue; }
      const amt = d.left <= 1 ? d.rem : d.rem / d.left;
      d.rem -= amt; d.left--; d.next = t + d.ivl; this.dirty = true;
      if (d.left <= 0 || d.rem < 0.5) { if (d.rem >= 0.5) { /* phần dư nhỏ cộng vào đòn này */ } this.drips.delete(d.id); }
      this.dealToBoss(amt, d.id, d.key, d.session, 'drip', 0, 0, false, true, out, amt);
    }
  }
  /** Khôi phục phần lưu qua khởi động lại (cần đồng hồ đã gán nên làm lười). */
  private applyRestore() {
    const sv = this.restore; if (!sv) return; this.restore = null;
    const t = this.clock(), tmp: GameEvent[] = [];
    for (const d of sv.drips ?? []) {
      if (!(d.rem > 0) || !(d.left >= 1)) continue;
      if (d.main) this.drips.set(MAIN_ID, { id: MAIN_ID, key: this.mainKey(), session: d.session, main: true, rem: d.rem, left: Math.min(DRIP.maxHits, d.left), ivl: Math.max(DRIP.minIntervalMs, Math.min(DRIP.intervalMs, d.ivl)), next: t + DRIP.intervalMs });
      else this.dealToBoss(d.rem, d.id, d.key, d.session, 'drip', 0, 0, false, false, tmp); // subagent không còn trên sân: tung nốt, im lặng
    }
    const md = sv.mainDown, c = this.combat.get(MAIN_ID);
    if (md && c && !c.fainted) { c.fainted = true; c.frac = 0; c.downUntil = t + Math.max(0, md.ms); c.stored = Math.max(0, md.stored); }
    this.dirty = true;
  }
  /** Chỉ cho test: gắn n / xp vào danh sách sự kiện do combat sinh ngoài ingest. */
  finalizeForTest(out: GameEvent[]): GameEvent[] { return this.finalize(out, this.boss?.n ?? 1); }
  /** Gắn số boss (n) vào mọi sự kiện liên quan boss theo đúng thứ tự (sau bossSpawn là boss mới); thêm 'xp' sau mỗi lần gục; đòn chưa tung của con gục vào kho. */
  private finalize(out: GameEvent[], n0: number): GameEvent[] {
    let n = n0; const res: GameEvent[] = [];
    for (const e of out) {
      res.push(e);
      if (e.t === 'bossSpawn') n = e.boss.n;
      else if (e.t === 'cast' || e.t === 'wipe' || e.t === 'miss') e.n = n;
      else if (e.t === 'bossAttack') {
        e.n = n;
        for (const h of e.hits) if (h.fainted) {
          this.dripToStore(h.id, res);
          const c = this.combat.get(h.id); if (c && (h.xpLoss ?? 0) > 0) res.push({ t: 'xp', info: this.xpInfo(c.key) });
        }
      }
    }
    return res;
  }
  /** Hạn tự chọn của một loại: 30 s sau con đến cuối cùng (con đến sau không bị cướp mất thời gian), tối đa 3x thời hạn từ con đầu. */
  typeDeadline(agent: string): number {
    const ps = [...this.pend.values()].filter((p) => p.agent === agent); if (!ps.length) return Infinity;
    return Math.min(Math.max(...ps.map((p) => p.since)) + PICK.autoMs, Math.min(...ps.map((p) => p.since)) + PICK.autoMs * 3);
  }
  get pendingCount() { return this.pend.size; }
  hasPending(agent: string) { return [...this.pend.values()].some((p) => p.agent === agent); }

  /** Bắt đầu / kết thúc chiếu lại. Kết thúc: ai cũng đầy máu, không ai nằm. */
  setReplay(on: boolean): GameEvent[] {
    this.replay = on; this.combat.noFaint = on;
    if (on) { // đòn thường còn dang dở từ lần trước: tung nốt ngay (im lặng) để chiếu lại không phụ thuộc đồng hồ
      this.applyRestore();
      for (const d of [...this.drips.values()]) { this.drips.delete(d.id); this.dealToBoss(d.rem, d.id, d.key, d.session, 'drip', 0, 0, false, false, []); }
      return [];
    }
    const list: { id: string; frac: number }[] = [];
    for (const c of this.combat.creatures.values()) { c.frac = 1; c.fainted = false; c.downUntil = 0; c.invulnUntil = 0; list.push({ id: c.id, frac: 1 }); }
    this.combat.wiped = false; this.dirty = true;
    return list.length ? [{ t: 'heal', reason: 'prompt', list }] : [];
  }
  /** Có sát thương task đã lưu (subagent đang dở lúc game đóng) cho creature này không. */
  hasTask(id: string): boolean { return !!this.savedTasks[id]; }
  /** Loại agent đã dùng nhưng chưa có Pokémon (XP đang giữ): cần hỏi một lần. */
  unassignedTypes(): string[] { return Object.keys(this.heldXp).filter((a) => this.heldXp[a] > 0 && !this.assign[a]); }

  /** Bấm "Bắt đầu" lần đầu: từ mốc này mới tính XP/sát thương. */
  begin(ts: number) { if (this.startTs === null) { this.startTs = ts; this.dirty = true; } }
  get started() { return this.startTs !== null; }

  private addXp(key: string, amount: number, out: GameEvent[] | null) {
    const before = this.xpInfo(key);
    this.xp[key] = clampXp((this.xp[key] ?? 0) + amount);
    this.dirty = true;
    const after = this.xpInfo(key);
    if (out) {
      out.push({ t: 'xp', info: after });
      if (after.level > before.level) out.push({ t: 'levelup', key, level: after.level, stageFrom: before.stage, stageTo: after.stage });
    }
  }

  // ---------- Boss ----------
  medianM(): number {
    const ds = this.log.slice(-BOSS.medianWindow).map((r) => r.D).filter((d) => d > 0);
    return ds.length ? median(ds) : BOSS.defaultM;
  }
  private spawn(n: number) {
    const hpMax = bossHpMax(n, this.medianM());
    this.boss = { n, hp: hpMax, hpMax, elite: isElite(n), promptsOnBoss: 0, armorCracked: false, armorNeed: armorLimit(n) };
    this.dirty = true;
  }
  /** Gọi sau khi đã đọc lịch sử (để calibrate M). */
  ensureBoss() { if (!this.boss) this.spawn(1); }

  private pairKeys() {
    const ks = new Set(Object.keys(this.xp)); for (const [a, l] of Object.entries(this.assign)) ks.add(pairKey(a, l)); for (const c of this.creatures.values()) ks.add(c.key);
    return [...ks];
  }
  // ---------- Snapshot ----------
  snapshot(): GameEvent {
    this.applyRestore();
    this.ensureBoss();
    return {
      t: 'snapshot', boss: { ...this.boss! }, started: this.started, assign: { ...this.assign }, xp: this.pairKeys().map((k) => this.xpInfo(k)),
      creatures: [...this.creatures.values()].map((c): CreatureInfo => { const cc = this.combat.get(c.id); const p = this.pend.get(c.id); return { ...c, frac: cc?.frac ?? 1, fainted: cc?.fainted ?? false, ...(cc?.fainted ? { downMs: Math.max(0, cc.downUntil - this.clock()) } : {}), ...(p ? { pending: true, agent: p.agent, pendingMs: Math.max(0, this.typeDeadline(p.agent) - this.clock()) } : {}) }; }),
      sessions: [...new Set([...this.creatures.values()].map((c) => c.session))],
    };
  }

  // ---------- Helpers ----------
  private recFor(session: string, ts: number): PromptRec {
    const list = this.sessionPrompts.get(session) ?? [];
    for (let i = list.length - 1; i >= 0; i--) if (list[i].ts <= ts) return list[i];
    if (list.length) return list[list.length - 1];
    return this.newRec(session, ts);
  }
  private newRec(session: string, ts: number): PromptRec {
    const rec: PromptRec = { session, ts, T: 0, D: 0 };
    const list = this.sessionPrompts.get(session) ?? [];
    list.push(rec); if (list.length > 300) list.shift();
    this.sessionPrompts.set(session, list);
    this.log.push(rec); if (this.log.length > 400) this.log.shift();
    return rec;
  }
  private ensureCreature(session: string, agent: string | null, key: string, out: GameEvent[], resumed = false) {
    const id = creatureId(session, agent);
    this.activeSessions.add(session);
    const c = this.creatures.get(id);
    if (c) { c.resting = false; if (agent === null) this.creatures.get(MAIN_ID)!.resting = false; return id; }
    this.creatures.set(id, { id, session, key, main: !agent, resting: false });
    if (agent) { const k = session + '/' + agent; if (!this.live.has(k)) { const sk = splitKey(key); this.live.set(k, { type: sk.agent, line: sk.line, pending: false, session, id }); } }
    const cc = this.combat.add(id, key, session, !agent);
    if (agent && this.savedTasks[id]) { cc.taskDealt = this.savedTasks[id]; delete this.savedTasks[id]; }
    out.push({ t: 'summon', id, session, key, main: !agent, resumed, frac: 1 });
    return id;
  }

  /** Áp sát thương lên boss (đã gồm thưởng level/giáp). Xử lý boss chết -> boss kế tiếp. */
  private dealToBoss(amount: number, id: string, key: string, session: string, kind: HitKind, tokens: number, cacheRead: number, crit: boolean, emit: boolean, out: GameEvent[], base = amount, depth = 0) {
    this.ensureBoss();
    const b = this.boss!;
    const dealt = Math.min(b.hp, amount);
    b.hp = Math.max(0, b.hp - dealt);
    this.dirty = true;
    if (emit) out.push({ t: 'damage', id, key, session, amount: dealt, base, tokens, cacheRead, crit, hpAfter: b.hp, kind, n: b.n });
    if (b.hp <= 0) {
      const n = b.n;
      this.spawn(n + 1);
      if (emit) { out.push({ t: 'bossDead', n }); out.push(...this.combat.onBossKill()); out.push({ t: 'bossSpawn', boss: { ...this.boss! } }); }
      // phần dư chuyển sang boss kế (tối đa maxChainKills boss một đòn; dư nữa bỏ)
      const rem = amount - dealt;
      if (rem >= 1 && depth + 1 < BOSS.maxChainKills) this.dealToBoss(rem, id, key, session, kind, 0, 0, crit, emit, out, rem, depth + 1);
    }
  }

  // ---------- Xử lý sự kiện ----------
  /** emit=false: chỉ cập nhật trạng thái (lịch sử / bắt kịp), không sinh hiệu ứng. Sự kiện trước startTs không tính XP/sát thương/boss. */
  ingest(ev: Activity, emit: boolean): GameEvent[] {
    this.applyRestore();
    const n0 = this.boss?.n ?? 1;
    const out: GameEvent[] = [];
    const o = emit ? out : null;
    const counted = this.startTs !== null && 'ts' in ev && ev.ts >= this.startTs;
    switch (ev.k) {
      case 'prompt': {
        const rec = this.newRec(ev.session, ev.ts);
        void rec;
        if (counted) {
          this.addXp(this.mainKey(), XP.perTypedPrompt_main, o);
          for (const [a, l] of Object.entries(this.assign)) if (a !== MAIN_AGENT) this.addXp(pairKey(a, l), XP.perPrompt_everySubagentType, o); // chỉ cặp đang gán
          this.ensureBoss();
          this.boss!.promptsOnBoss++;
          if (this.boss!.promptsOnBoss >= this.boss!.armorNeed) this.boss!.armorCracked = true;
          this.dirty = true;
        }
        if (emit) {
          this.ensureCreature(ev.session, null, this.mainKey(), out);
          if (counted) { out.push({ t: 'prompt', session: ev.session, boss: { ...this.boss! } }); out.push(...this.combat.onPrompt()); }
        }
        break;
      }
      case 'usage': {
        const rec = ev.agent ? this.agents.get(ev.session + '/' + ev.agent)?.rec ?? this.recFor(ev.session, ev.ts) : this.recFor(ev.session, ev.ts);
        const key = ev.agent ? this.agents.get(ev.session + '/' + ev.agent)?.key ?? this.peekKey('other') : this.mainKey();
        // D theo TỪNG message (căn bậc hai trên T của message); cùng message.id tăng thêm chỉ cộng D_mới - D_cũ
        const totI = ev.totInput ?? ev.input, totO = ev.totOutput ?? ev.output, totC = ev.totCacheCreate ?? ev.cacheCreate;
        const Tcur = weightedTokens({ input: totI, output: totO, cacheCreate: totC });
        const Tprev = weightedTokens({ input: Math.max(0, totI - ev.input), output: Math.max(0, totO - ev.output), cacheCreate: Math.max(0, totC - ev.cacheCreate) });
        const inc = Math.max(0, messageDamage(Tcur) - messageDamage(Tprev));
        rec.T += Math.max(0, Tcur - Tprev); rec.D += inc;
        if (counted && inc > 0) {
          this.ensureBoss();
          const crit = this.boss!.armorCracked;
          const amount = inc * (1 + damageBonus(this.levelOf(key))) * (crit ? DAMAGE.armorCrackMultiplier : 1);
          const tokens = ev.input + ev.output + ev.cacheCreate;
          if (!emit) this.dealToBoss(amount, '', key, ev.session, 'hit', tokens, ev.cacheRead, crit, false, out);
          else {
            const id = this.ensureCreature(ev.session, ev.agent, key, out);
            const r = this.combat.onTokenDamage(id, amount);
            if ('stored' in r) out.push({ t: 'stored', id, amount: r.stored, tokens });
            else {
              this.combat.credit(id, amount); // Charge tính trên TOÀN BỘ sát thương message, không phụ thuộc đòn rải
              let skill = amount * DRIP.skillShare, rest = amount - skill;
              if (rest < 1) { skill = amount; rest = 0; }
              this.dealToBoss(skill, id, key, ev.session, 'hit', tokens, ev.cacheRead, crit, true, out, inc);
              if (rest > 0) this.enqueueDrip(id, key, ev.session, !ev.agent, rest, out);
            }
          }
        }
        break;
      }
      case 'tool': {
        if (!emit) break;
        const key = ev.agent ? this.agents.get(ev.session + '/' + ev.agent)?.key ?? this.peekKey('other') : this.mainKey();
        const id = this.ensureCreature(ev.session, ev.agent, key, out);
        if (!this.combat.get(id)?.fainted) out.push({ t: 'cast', id, key, tier: ev.tier ?? tierOfCat(ev.cat), cat: ev.cat, n: 0 }); // con đang gục không làm gì
        if (counted) out.push(...this.combat.onTool(id));
        break;
      }
      case 'toolError': {
        if (!emit) break;
        const key = ev.agent ? this.agents.get(ev.session + '/' + ev.agent)?.key ?? this.peekKey('other') : this.mainKey();
        if (!this.combat.get(creatureId(ev.session, ev.agent))?.fainted) out.push({ t: 'miss', id: creatureId(ev.session, ev.agent), key, n: 0 });
        if (counted) out.push(...this.combat.onToolError(creatureId(ev.session, ev.agent), ev.ts));
        break;
      }
      case 'agentStart': {
        const k = ev.session + '/' + ev.agent;
        const existing = this.agents.get(k);
        const type = agentKey(ev.agentType);
        const id = creatureId(ev.session, ev.agent);
        // Chọn Pokémon: đã có gán -> dùng; chưa có, mới thật sự xuất hiện, trên sân <= PICK.maxField -> viên nang chờ chọn;
        // quá ngưỡng -> chọn ngẫu nhiên riêng cho con này (không tạo/đổi gán); lịch sử/bắt kịp/resume -> không hỏi, không gán.
        const fresh = emit && this.started && !ev.resume && !existing && !this.creatures.has(id) && !this.replay;
        const assigned = this.assign[type];
        const subs = [...this.creatures.values()].filter((c) => !c.main).length;
        const asking = fresh && !assigned && subs + 1 <= PICK.maxField;
        // con thứ hai trở đi của cùng loại đang có mặt: Pokémon khác, không hỏi, không đổi lựa chọn đã nhớ
        const dup = !existing && this.typeOnField(type, k) && !(asking && this.hasPending(type));
        const joinPending = !existing && asking && this.hasPending(type);
        let key: string;
        if (existing) key = existing.key;
        else if (this.savedLines[k]) { key = pairKey(type, this.savedLines[k]); delete this.savedLines[k]; }
        else if (dup) key = pairKey(type, this.extraLine(type, k));
        else if (assigned) key = pairKey(type, assigned);
        else if (asking || joinPending) key = pairKey(type, this.peekLine(type));
        else if (fresh) key = pairKey(type, this.pickLine(type, this.usedLines(k)));
        else key = pairKey(type, this.peekLine(type));
        if (emit) this.live.set(k, { type, line: splitKey(key).line, pending: asking || joinPending, session: ev.session, id });
        const rec = existing?.rec ?? this.recFor(ev.session, ev.ts);
        const a: AgentRec = { session: ev.session, key, rec, alive: existing?.alive ?? false };
        this.agents.set(k, a);
        if (assigned && !dup) this.flushHeld(type, key, o);
        if (counted && !ev.resume && !this.seenAgents.has(k)) {
          this.seenAgents.add(k);
          // chưa có Pokémon cho loại này (đang chờ chọn / bắt kịp lịch sử): giữ XP theo loại, cộng vào cặp được chọn sau
          if (!dup && !assigned && !(fresh && !asking)) { this.heldXp[type] = (this.heldXp[type] ?? 0) + XP.perSubagentInvocation; this.dirty = true; }
          else this.addXp(key, XP.perSubagentInvocation, o);
        }
        if (emit) {
          a.alive = true;
          this.ensureCreature(ev.session, null, this.mainKey(), out);
          const ev0 = out.length;
          this.ensureCreature(ev.session, ev.agent, key, out, !!existing || !!ev.resume);
          if (this.replay && !assigned) { // chiếu lại: viên nang (XP đang giữ), không hạn tự chọn; hỏi một lần sau khi chiếu xong
            const s0 = out.slice(ev0).find((e) => e.t === 'summon' && e.id === id);
            if (s0 && s0.t === 'summon') { s0.pending = true; s0.agent = type; }
          }
          if (asking) {
            const since = this.clock();
            this.pend.set(id, { id, agent: type, since, recK: k });
            const s0 = out.slice(ev0).find((e) => e.t === 'summon' && e.id === id);
            if (s0 && s0.t === 'summon') { s0.pending = true; s0.agent = type; s0.pendingMs = PICK.autoMs; }
          }
        }
        break;
      }
      case 'agentEnd': {
        this.live.delete(ev.session + '/' + ev.agent);
        if (!emit) break;
        const a = this.agents.get(ev.session + '/' + ev.agent);
        const id = creatureId(ev.session, ev.agent);
        if (a) a.alive = false;
        const had = this.creatures.has(id);
        this.endPending(id, out);
        if (ev.completed && had) out.push({ t: 'cast', id, key: a?.key ?? this.peekKey('other'), tier: 3, cat: 'other', n: 0 });
        // đòn thường chưa tung: xả vào đòn kết (hoàn tất), hoặc tung một lần (bị ngắt); đang gục thì vào kho theo luật giảm nửa
        { const d = this.takeDrip(id), cc = this.combat.get(id);
          if (d && cc) {
            if (cc.fainted) { const r = this.combat.onTokenDamage(id, d.rem); if ('stored' in r && !ev.completed) out.push({ t: 'stored', id, amount: r.stored, tokens: 0 }); }
            else if (ev.completed) cc.stored += d.rem;
            else this.dealToBoss(d.rem, id, d.key, ev.session, 'drip', 0, 0, false, true, out, d.rem);
          } }
        if (had) out.push(...this.combat.onFinish(id, ev.completed)); // Charge / last stand (hoặc bỏ nếu bị ngắt)
        if (this.creatures.delete(id)) { this.combat.remove(id); out.push({ t: 'leave', id }); out.push(...this.combat.afterLeave()); }
        break;
      }
      case 'turnEnd': {
        if (!emit) break;
        const id = this.ensureCreature(ev.session, null, this.mainKey(), out);
        const cm = this.combat.get(id);
        if (!cm?.fainted) {
          out.push({ t: 'cast', id, key: this.mainKey(), tier: 3, cat: 'other', n: 0 });
          const d = this.takeDrip(id); if (d) this.dealToBoss(d.rem, id, d.key, ev.session, 'hit', 0, 0, false, true, out, d.rem); // kết lượt: xả phần còn lại thành đòn kết
        }
        break;
      }
      case 'apiError':
        if (emit) out.push({ t: 'stun', session: ev.session });
        break;
      case 'sessionActive':
        if (emit) this.ensureCreature(ev.session, null, this.mainKey(), out);
        this.activeSessions.add(ev.session);
        if (!emit) this.creatures.get(MAIN_ID)!.resting = false;
        break;
      case 'sessionRest': case 'sessionGone': {
        this.activeSessions.delete(ev.session);
        const c = this.creatures.get(MAIN_ID)!;
        if (!this.activeSessions.size && !c.resting) { c.resting = true; if (emit) out.push({ t: 'rest', id: MAIN_ID }); }
        if (ev.k === 'sessionGone') { for (const [lk, l] of [...this.live]) if (l.session === ev.session) this.live.delete(lk);
          // mọi subagent của phiên đã biến mất thì rời sân; main thì ở lại
          for (const [id, x] of [...this.creatures]) if (!x.main && x.session === ev.session) { this.endPending(id, out); { const d = this.takeDrip(id), cc = this.combat.get(id); if (d && cc && !cc.fainted) this.dealToBoss(d.rem, id, d.key, ev.session, 'drip', 0, 0, false, true, out, d.rem); } this.creatures.delete(id); this.combat.remove(id); out.push({ t: 'leave', id }); }
          out.push(...this.combat.afterLeave());
        }
        break;
      }
    }
    return this.finalize(out, n0);
  }
}
