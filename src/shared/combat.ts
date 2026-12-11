// Luật chiến đấu hai chiều (thuần, có seed). Không I/O, không thời gian thực: mọi thứ chạy theo sự kiện + ts truyền vào.
// Không bao giờ game over: gục không mất XP/level và không ảnh hưởng agent thật.
import { COMBAT } from './config';
import type { GameEvent, HitKind } from './types';

export interface CombatCreature {
  id: string; key: string; session: string; main: boolean;
  frac: number;        // HP theo tỉ lệ 0..1 (giữ nguyên khi lên level/tiến hóa)
  fainted: boolean;
  stored: number;      // sát thương cất lại khi đang gục
  taskDealt: number;   // sát thương đã gây trong task (để tính Charge)
  dealtSince: number;  // sát thương gây từ lần boss tấn công trước (trọng số chọn mục tiêu)
  downUntil: number;   // mốc đồng hồ server (ms) tự đứng dậy khi đang gục
  invulnUntil: number; // bất tử tới mốc này (vừa hồi sinh)
}

export interface CombatHost {
  /** bulk của dạng hiện tại của key. */
  hitFraction(key: string): number;      // tỉ lệ maxHP mất cho một đòn thường
  bossElite(): boolean;
  /** Áp sát thương lên boss (gồm xử lý boss chết); trả về các sự kiện. */
  hitBoss(amount: number, c: CombatCreature, kind: HitKind): GameEvent[];
  healBoss(fraction: number): number;   // trả HP mới
  /** Đồng hồ server (ms). */
  now?(): number;
  /** Trừ XP khi gục (không xuống dưới đầu level); trả phần thực sự mất. */
  loseXp?(key: string): number;
}

export class Combat {
  creatures = new Map<string, CombatCreature>();
  toolCalls = 0;
  lastCounterTs = -Infinity;
  history: string[] = [];   // mục tiêu của các đòn đơn gần nhất
  stats = { attacks: 0, faints: 0, wipes: 0, revives: 0 };
  /** Cả sân đang gục (đã tính wipe, boss không đánh, bộ đếm đòn đứng yên). */
  wiped = false;
  /** Chiếu lại lịch sử: boss đánh cho có, HP không bao giờ về 0 (không ai gục, không mất XP). */
  noFaint = false;
  private now() { return this.host.now ? this.host.now() : 0; }

  constructor(private host: CombatHost, private rng: () => number) {}

  add(id: string, key: string, session: string, main: boolean): CombatCreature {
    const c: CombatCreature = { id, key, session, main, frac: 1, fainted: false, stored: 0, taskDealt: 0, dealtSince: 0, downUntil: 0, invulnUntil: 0 };
    this.creatures.set(id, c); return c;
  }
  remove(id: string) { this.creatures.delete(id); }
  get(id: string) { return this.creatures.get(id); }
  living() { return [...this.creatures.values()].filter((c) => !c.fainted); }

  // ---- sát thương token của creature ----
  /** Trả về phần áp lên boss (apply) hoặc phần cất lại (stored). */
  onTokenDamage(id: string, amount: number): { apply: number } | { stored: number } {
    const c = this.creatures.get(id);
    if (c && c.fainted) { const s = amount * COMBAT.faintedDamageFactor; c.stored += s; return { stored: s }; }
    return { apply: amount };
  }
  credit(id: string, amount: number) { const c = this.creatures.get(id); if (c) { c.taskDealt += amount; c.dealtSince += amount; } }

  // ---- tool call / lỗi ----
  onTool(id: string): GameEvent[] {
    void id;
    const out: GameEvent[] = [];
    if (this.wiped) return out; // cả sân gục: bộ đếm đòn của boss đứng yên
    this.toolCalls++;
    if (this.toolCalls >= COMBAT.toolCallsPerAttack) { this.toolCalls = 0; out.push(...this.attack(null)); }
    return out;
  }
  onToolError(id: string, ts: number): GameEvent[] {
    const c = this.creatures.get(id);
    if (!c) return [];
    if (c.fainted || this.wiped || this.now() < c.invulnUntil) return [];
    if (ts - this.lastCounterTs < COMBAT.errorCooldownMs) return [];
    this.lastCounterTs = ts;
    return this.attack(c);
  }

  // ---- đòn boss ----
  private vulnerable() { const t = this.now(); return this.living().filter((c) => t >= c.invulnUntil); }
  private pickTarget(): CombatCreature | null {
    let cand = this.vulnerable();
    if (!cand.length) return null;
    const n = COMBAT.maxSameTargetInRow;
    const tail = this.history.slice(-n);
    if (tail.length === n && tail.every((x) => x === tail[0]) && cand.length > 1) cand = cand.filter((c) => c.id !== tail[0]);
    const total = cand.reduce((s, c) => s + c.dealtSince, 0);
    if (total <= 0) return cand[Math.floor(this.rng() * cand.length) % cand.length];
    let r = this.rng() * total;
    for (const c of cand) { r -= c.dealtSince; if (r < 0) return c; }
    return cand[cand.length - 1];
  }
  private hurt(c: CombatCreature, mult: number) {
    const loss = this.host.hitFraction(c.key) * mult;
    const before = c.frac; c.frac = Math.max(this.noFaint ? 0.02 : 0, c.frac - loss);
    let fainted = false;
    let xpLoss = 0, downMs = 0;
    if (c.frac <= 0) {
      c.frac = 0; c.fainted = true; fainted = true; this.stats.faints++;
      downMs = COMBAT.faintDownMs; c.downUntil = this.now() + downMs;
      xpLoss = this.host.loseXp ? this.host.loseXp(c.key) : 0;
    }
    return { id: c.id, lossFrac: before - c.frac, frac: c.frac, fainted, ...(fainted ? { xpLoss, downMs } : {}) };
  }
  attack(counterTarget: CombatCreature | null): GameEvent[] {
    const vul = this.vulnerable();
    if (!vul.length || this.wiped) return [];
    if (counterTarget && (counterTarget.fainted || !vul.includes(counterTarget))) return [];
    this.stats.attacks++;
    let hits; let elite = false;
    if (counterTarget) hits = [this.hurt(counterTarget, 1)];
    else if (this.host.bossElite()) { elite = true; hits = vul.map((c) => this.hurt(c, COMBAT.eliteAoeFraction)); }
    else { const t = this.pickTarget()!; this.history.push(t.id); if (this.history.length > 8) this.history.shift(); hits = [this.hurt(t, 1)]; }
    for (const c of this.creatures.values()) c.dealtSince = 0;
    const out: GameEvent[] = [{ t: 'bossAttack', elite, counter: !!counterTarget, source: counterTarget?.id ?? null, hits, n: 0 }];
    out.push(...this.checkWipe());
    return out;
  }

  // ---- hồi / hồi sinh ----
  /** Đứng dậy: 50% HP, bất tử 2 s, nhả sát thương cất lại thành MỘT đòn. */
  private revive(c: CombatCreature): GameEvent[] {
    c.fainted = false; c.frac = COMBAT.reviveHpFraction; c.downUntil = 0; c.invulnUntil = this.now() + COMBAT.reviveInvulnMs; this.stats.revives++;
    const out: GameEvent[] = [{ t: 'revive', id: c.id, frac: c.frac, invulnMs: COMBAT.reviveInvulnMs }];
    if (c.stored > 0) { const s = c.stored; c.stored = 0; out.push(...this.host.hitBoss(s, c, 'release')); }
    return out;
  }
  /** Gọi định kỳ với đồng hồ server: con nào nằm đủ lâu thì đứng dậy (cả đội gục thì cùng lúc). */
  tick(): GameEvent[] {
    const t = this.now(); const out: GameEvent[] = [];
    for (const c of [...this.creatures.values()]) if (c.fainted && t >= c.downUntil) out.push(...this.revive(c));
    if (this.wiped && this.living().length) this.wiped = false;
    return out;
  }
  private heal(frac: number, reason: 'prompt' | 'kill'): GameEvent[] {
    const list: { id: string; frac: number }[] = [];
    for (const c of this.living()) { const n = Math.min(1, c.frac + frac); if (n !== c.frac) { c.frac = n; } list.push({ id: c.id, frac: c.frac }); }
    return list.length ? [{ t: 'heal', reason, list }] : [];
  }
  onPrompt(): GameEvent[] { return this.heal(COMBAT.healPerPrompt, 'prompt'); }
  onBossKill(): GameEvent[] { return this.heal(COMBAT.healOnBossKill, 'kill'); }

  private checkWipe(): GameEvent[] {
    if (this.wiped || !this.creatures.size || this.living().length) return [];
    this.wiped = true; this.stats.wipes++;
    const at = this.now() + COMBAT.faintDownMs;
    for (const c of this.creatures.values()) c.downUntil = at; // cùng đứng dậy một lúc; XP đã trừ đúng một lần lúc mỗi con gục
    return [{ t: 'wipe', bossHp: this.host.healBoss(COMBAT.wipeBossHealFraction), n: 0, reviveMs: COMBAT.faintDownMs }];
  }

  // ---- subagent kết thúc ----
  /** completed=true: Charge (30% sát thương đã gây + sát thương cất). Không hoàn tất: bỏ hết. */
  onFinish(id: string, completed: boolean): GameEvent[] {
    const c = this.creatures.get(id);
    if (!c || c.main) return [];
    let out: GameEvent[] = [];
    if (completed) {
      const amount = COMBAT.chargeFraction * c.taskDealt + c.stored;
      c.stored = 0;
      if (amount > 0) out = this.host.hitBoss(amount, c, c.fainted ? 'laststand' : 'charge');
    } else c.stored = 0;
    this.creatures.delete(id);
    return out;
  }
  /** Gọi sau khi một creature rời sân: nếu những con còn lại đều đã gục thì wipe. */
  afterLeave(): GameEvent[] { return this.checkWipe(); }
}
