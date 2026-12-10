// Lõi trò chơi thuần (không I/O). Server dùng để theo dõi transcript thật (có lưu state),
// trình duyệt dùng lại chính nó cho chế độ demo (state trong RAM, không đụng file).
import { BOSS, DAMAGE, DEFAULT_ASSIGN, LINES, LINE_SPARE_ORDER, MAIN_AGENT, entryOf, pairKey, splitKey } from './config';
import type { Activity, BossState, CreatureInfo, GameEvent, ToolCat, XpInfo } from './types';
import { XP } from './config';
import {
  bossHitFraction, bossHpMax, clampXp, damageBonus, isElite, levelFromXp, median, promptDamage, agentKey, stageForLevel,
  weightedTokens, xpForLevel,
} from './rules';
import { Combat, type CombatCreature, type CombatHost } from './combat';
import type { HitKind } from './types';
import { TOOLS } from './config';

interface PromptRec { session: string; ts: number; T: number; D: number }
interface AgentRec { session: string; key: string; rec: PromptRec; alive: boolean }
interface Creature { id: string; session: string; key: string; main: boolean; resting: boolean }

export interface SavedGame {
  startTs: number | null;
  assign?: Record<string, string>;
  xp: Record<string, number>;
  boss: BossState | null;
  recentD: number[];
  seenAgents: string[];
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
  assign: Record<string, string> = {};
  xp: Record<string, number> = {};
  boss: BossState | null = null;
  private log: PromptRec[] = [];
  private sessionPrompts = new Map<string, PromptRec[]>();
  private agents = new Map<string, AgentRec>();
  private seenAgents = new Set<string>();
  private creatures = new Map<string, Creature>();
  private activeSessions = new Set<string>();
  dirty = false;
  readonly combat: Combat;

  /** now = mốc bắt đầu (null: chưa bấm "Bắt đầu", chưa gì được tính). */
  constructor(saved: SavedGame | null, now: number | null, rng: () => number = Math.random) {
    const host: CombatHost = {
      hitFraction: (key) => bossHitFraction(entryOf(key).forms[stageForLevel(this.levelOf(key))].dex),
      bossElite: () => !!this.boss?.elite,
      hitBoss: (amount, c, kind) => { const o: GameEvent[] = []; this.dealToBoss(amount, c.id, c.key, c.session, kind, 0, 0, false, true, o); return o; },
      healBoss: (f) => { this.ensureBoss(); const b = this.boss!; b.hp = Math.min(b.hpMax, b.hp + f * b.hpMax); this.dirty = true; return b.hp; },
    };
    this.combat = new Combat(host, rng);
    if (saved?.assign) for (const [a, l] of Object.entries(saved.assign)) if (l in LINES && /^[^+]{1,60}$/.test(a)) this.assign[a] = l;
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
        const { line } = splitKey(k); if (!(line in LINES)) continue;
        this.xp[k] = clampXp((this.xp[k] ?? 0) + v);
      }
      this.boss = saved.boss ? { ...saved.boss } : null;
      this.log = (saved.recentD ?? []).filter(Number.isFinite).map((D) => ({ session: '', ts: 0, T: 0, D }));
      for (const a of saved.seenAgents ?? []) this.seenAgents.add(a);
    }
    this.dirty = !saved;
  }

  serialize(): SavedGame {
    return {
      startTs: this.startTs, assign: { ...this.assign }, xp: { ...this.xp }, boss: this.boss ? { ...this.boss } : null,
      recentD: this.log.slice(-BOSS.medianWindow).map((r) => Math.round(r.D * 100) / 100),
      seenAgents: [...this.seenAgents],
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
  /** Dòng đang gán cho agent; agent mới thì tự gán: mặc định cũ, nếu không có thì dòng chưa dùng, hết thì dòng ít dùng nhất. */
  ensureAgent(agent: string, out?: GameEvent[]): string {
    const cur = this.assign[agent]; if (cur) return cur;
    const used = new Map<string, number>(); for (const l of Object.values(this.assign)) used.set(l, (used.get(l) ?? 0) + 1);
    let line = DEFAULT_ASSIGN[agent];
    if (!line || (used.get(line) ?? 0) > 0) line = LINE_SPARE_ORDER.find((l) => !used.has(l)) ?? [...LINE_SPARE_ORDER].sort((a, b) => (used.get(a) ?? 0) - (used.get(b) ?? 0))[0];
    this.assign[agent] = line; this.dirty = true;
    out?.push({ t: 'assign', agent, line, key: pairKey(agent, line), info: this.xpInfo(pairKey(agent, line)), auto: true });
    return line;
  }
  keyOf(agent: string, out?: GameEvent[]) { return pairKey(agent, this.ensureAgent(agent, out)); }
  /** Đổi Pokémon của một agent. Main đổi ngay; subagent đã triệu hồi giữ cặp cũ tới khi rời sân. XP của cặp cũ được giữ nguyên. */
  setAssign(agent: string, line: string): GameEvent[] {
    if (!(line in LINES) || !/^[^+]{1,60}$/.test(agent)) return [];
    const before = this.assign[agent]; this.assign[agent] = line; this.dirty = true;
    const key = pairKey(agent, line); const out: GameEvent[] = [{ t: 'assign', agent, line, key, info: this.xpInfo(key), auto: false }];
    if (agent === MAIN_AGENT && before !== line) {
      const m = this.creatures.get(MAIN_ID)!; m.key = key; const cc = this.combat.get(MAIN_ID); if (cc) cc.key = key;
    }
    return out;
  }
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
    this.boss = { n, hp: hpMax, hpMax, elite: isElite(n), promptsOnBoss: 0, armorCracked: false };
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
    this.ensureBoss();
    return {
      t: 'snapshot', boss: { ...this.boss! }, started: this.started, assign: { ...this.assign }, xp: this.pairKeys().map((k) => this.xpInfo(k)),
      creatures: [...this.creatures.values()].map((c): CreatureInfo => { const cc = this.combat.get(c.id); return { ...c, frac: cc?.frac ?? 1, fainted: cc?.fainted ?? false }; }),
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
    this.combat.add(id, key, session, !agent);
    out.push({ t: 'summon', id, session, key, main: !agent, resumed, frac: 1 });
    return id;
  }

  /** Áp sát thương lên boss (đã gồm thưởng level/giáp). Xử lý boss chết -> boss kế tiếp. */
  private dealToBoss(amount: number, id: string, key: string, session: string, kind: HitKind, tokens: number, cacheRead: number, crit: boolean, emit: boolean, out: GameEvent[], base = amount) {
    this.ensureBoss();
    const b = this.boss!;
    b.hp = Math.max(0, b.hp - amount);
    this.dirty = true;
    if (emit) out.push({ t: 'damage', id, key, session, amount, base, tokens, cacheRead, crit, hpAfter: b.hp, kind });
    if (b.hp <= 0) {
      const n = b.n;
      this.spawn(n + 1);
      if (emit) { out.push({ t: 'bossDead', n }); out.push(...this.combat.onBossKill()); out.push({ t: 'bossSpawn', boss: { ...this.boss! } }); }
    }
  }

  // ---------- Xử lý sự kiện ----------
  /** emit=false: chỉ cập nhật trạng thái (lịch sử / bắt kịp), không sinh hiệu ứng. Sự kiện trước startTs không tính XP/sát thương/boss. */
  ingest(ev: Activity, emit: boolean): GameEvent[] {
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
          if (this.boss!.promptsOnBoss >= DAMAGE.armorCrackPrompts) this.boss!.armorCracked = true;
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
        const key = ev.agent ? this.agents.get(ev.session + '/' + ev.agent)?.key ?? this.keyOf('other', emit ? out : undefined) : this.mainKey();
        rec.T += weightedTokens(ev);
        const nd = promptDamage(rec.T), inc = nd - rec.D;
        rec.D = nd;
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
              this.combat.credit(id, amount);
              this.dealToBoss(amount, id, key, ev.session, 'hit', tokens, ev.cacheRead, crit, true, out, inc);
            }
          }
        }
        break;
      }
      case 'tool': {
        if (!emit) break;
        const key = ev.agent ? this.agents.get(ev.session + '/' + ev.agent)?.key ?? this.keyOf('other', emit ? out : undefined) : this.mainKey();
        const id = this.ensureCreature(ev.session, ev.agent, key, out);
        out.push({ t: 'cast', id, key, tier: ev.tier ?? tierOfCat(ev.cat), cat: ev.cat });
        if (counted) out.push(...this.combat.onTool(id));
        break;
      }
      case 'toolError': {
        if (!emit) break;
        const key = ev.agent ? this.agents.get(ev.session + '/' + ev.agent)?.key ?? this.keyOf('other', emit ? out : undefined) : this.mainKey();
        out.push({ t: 'miss', id: creatureId(ev.session, ev.agent), key });
        if (counted) out.push(...this.combat.onToolError(creatureId(ev.session, ev.agent), ev.ts));
        break;
      }
      case 'agentStart': {
        const k = ev.session + '/' + ev.agent;
        const existing = this.agents.get(k);
        const key = existing?.key ?? this.keyOf(agentKey(ev.agentType), emit ? out : undefined);
        const rec = existing?.rec ?? this.recFor(ev.session, ev.ts);
        const a: AgentRec = { session: ev.session, key, rec, alive: existing?.alive ?? false };
        this.agents.set(k, a);
        if (counted && !ev.resume && !this.seenAgents.has(k)) {
          this.seenAgents.add(k);
          this.addXp(key, XP.perSubagentInvocation, o);
        }
        if (emit) {
          a.alive = true;
          this.ensureCreature(ev.session, null, this.mainKey(), out);
          this.ensureCreature(ev.session, ev.agent, key, out, !!existing || !!ev.resume);
        }
        break;
      }
      case 'agentEnd': {
        if (!emit) break;
        const a = this.agents.get(ev.session + '/' + ev.agent);
        const id = creatureId(ev.session, ev.agent);
        if (a) a.alive = false;
        const had = this.creatures.has(id);
        if (ev.completed && had) out.push({ t: 'cast', id, key: a?.key ?? this.keyOf('other'), tier: 3, cat: 'other' });
        if (had) out.push(...this.combat.onFinish(id, ev.completed)); // Charge / last stand (hoặc bỏ nếu bị ngắt)
        if (this.creatures.delete(id)) { this.combat.remove(id); out.push({ t: 'leave', id }); out.push(...this.combat.afterLeave()); }
        break;
      }
      case 'turnEnd': {
        if (!emit) break;
        const id = this.ensureCreature(ev.session, null, this.mainKey(), out);
        out.push({ t: 'cast', id, key: this.mainKey(), tier: 3, cat: 'other' });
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
        if (ev.k === 'sessionGone') { // mọi subagent của phiên đã biến mất thì rời sân; main thì ở lại
          for (const [id, x] of [...this.creatures]) if (!x.main && x.session === ev.session) { this.creatures.delete(id); this.combat.remove(id); out.push({ t: 'leave', id }); }
          out.push(...this.combat.afterLeave());
        }
        break;
      }
    }
    return out;
  }
}
