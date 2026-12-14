// Chế độ demo: dùng đúng lõi Game của server nhưng state nằm trong RAM của trình duyệt.
// Không đọc/ghi file, không đụng XP đã lưu.
import { XP, entryOf, evolveLevelsFor } from '../shared/config';
import { creatureId, Game } from '../shared/game';
import { ReplayEngine, type ReplayItem } from '../shared/replay';
import type { Activity, GameEvent, ToolCat } from '../shared/types';

const SESSION = 'demo0001-aaaa';
const TYPES = ['coder', 'researcher', 'code-reviewer', 'data-auditor', 'ml-evaluator', 'quick-writer', 'web-fetch'];
const CATS: ToolCat[] = ['read', 'read', 'bash_read', 'edit', 'bash_run', 'edit', 'read', 'bash_run'];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export class Demo {
  game = new Game(null, 0);
  private t = 0; private nextAct = 0.6; private nextPrompt = 0; private nextSummon = 2.5; private summoned = 0;
  private agents: { id: string; end: number }[] = [];
  private seq = 0; private timer: ReturnType<typeof setInterval> | null = null; auto = true;
  private paused = false;

  constructor(private out: (e: GameEvent[]) => void) {
    // XP mồi (chỉ trong RAM): main gần Lv16 để thấy tiến hóa ngay ở prompt đầu tiên
    // chỉ vài loại có Pokémon sẵn; các loại còn lại hiện hộp chọn khi triệu hồi (xem SummonPicker)
    for (const t of ['coder', 'code-reviewer']) this.game.ensureAgent(t);
    this.game.xp[this.game.mainKey()] = 102.4; this.game.xp['coder+' + this.game.assign.coder] = 60;
  }
  snapshot(): GameEvent { return this.game.snapshot(); }

  /** Phát sự kiện đã tạo sẵn (ví dụ từ đổi gán Pokémon). */
  fire2(evs: GameEvent[]) { if (evs.length) this.out(evs); }
  fire(acts: Activity[]) { const evs: GameEvent[] = []; for (const a of acts) evs.push(...this.game.ingest(a, true)); if (evs.length) this.out(evs); return evs; }
  private skew = 0;
  now() { return Date.now() + this.skew; }
  private act(partial: any): Activity { return { session: SESSION, ts: this.now(), ...partial } as Activity; }

  prompt() { this.fire([this.act({ k: 'prompt' })]); }
  summon(type?: string) {
    const t = type ?? TYPES[this.summoned++ % TYPES.length]; const id = 'agent-' + (++this.seq).toString(16).padStart(8, '0') + 'x';
    this.agents.push({ id, end: this.t + rnd(14, 26) });
    this.fire([this.act({ k: 'agentStart', agent: id, agentType: t })]); return id;
  }
  usage(agent: string | null, out = rnd(400, 3200)) {
    return this.act({ k: 'usage', agent, input: 30, output: Math.round(out), cacheCreate: Math.round(rnd(500, 4000)), cacheRead: Math.round(rnd(20000, 90000)) });
  }
  hit(agent: string | null, cat?: ToolCat, out?: number) {
    this.fire([this.act({ k: 'tool', agent, cat: cat ?? CATS[Math.floor(Math.random() * CATS.length)] }), this.usage(agent, out)]);
  }
  /** Ép tiến hóa: đưa XP của key tới sát ngưỡng rồi cộng một prompt. */
  forceEvolve() {
    const order = [this.game.mainKey(), ...Object.entries(this.game.assign).filter(([a]) => a !== 'main').map(([a, l]) => a + '+' + l)];
    for (const k of order) {
      const lv = this.game.levelOf(k);
      const target = evolveLevelsFor(entryOf(k).forms.length).find((l) => lv < l) ?? null; // dòng 1 dạng hoặc đã dạng cuối: bỏ qua
      if (target === null) continue;
      const need = Math.ceil(target ** 3 / XP.cubeDivisor);
      this.game.xp[k] = need - (k.startsWith('main+') ? 0.5 : 0.1);
      this.prompt(); return;
    }
  }
  // ---- kịch bản chiến đấu (dùng cho nút bấm & demo tự chạy) ----
  private idOf(agent: string | null) { return creatureId(SESSION, agent); }
  /** 6 tool call -> boss tấn công 1 lần. */
  bossAttack() { for (let i = 0; i < 6; i++) this.fire([this.act({ k: 'tool', agent: null, cat: 'read' })]); }
  /** Làm gục một creature bằng chuỗi lỗi tool (mỗi lỗi = 1 phản công; nhảy thời gian để qua cooldown). */
  faint(agent: string | null) {
    for (let i = 0; i < 12; i++) {
      const c = this.game.combat.get(this.idOf(agent)); if (!c || c.fainted) return;
      this.skew += 6000; this.fire([this.act({ k: 'toolError', agent })]);
    }
  }
  /** Hồi sinh ngay (bỏ qua phần còn lại của 5 s nằm; server vẫn là nguồn sự thật). */
  revive(agent: string | null) {
    const c = this.game.combat.get(this.idOf(agent)); if (!c?.fainted) return;
    c.downUntil = 0; c.invulnUntil = 0; this.fire2(this.game.tick());
  }
  /** Subagent hoàn tất thành công -> Charge. */
  charge(agent?: string) {
    const id = agent ?? this.agents[0]?.id ?? this.summon('coder');
    this.hit(id, 'edit', 6000); this.hit(id, 'read', 4000);
    this.agents = this.agents.filter((a) => a.id !== id);
    this.fire([this.act({ k: 'agentEnd', agent: id, completed: true })]);
  }
  /** Cả sân gục -> wipe. */
  wipe() {
    if (!this.agents.length) this.summon('researcher');
    for (const a of this.agents) this.faint(a.id);
    this.faint(null);
  }
  pickLiving(): string | null { for (const a of this.agents) { const c = this.game.combat.get(this.idOf(a.id)); if (c && !c.fainted) return a.id; } return null; }
  reviveAny() {
    for (const a of this.agents) { const c = this.game.combat.get(this.idOf(a.id)); if (c?.fainted) { this.revive(a.id); return; } }
    this.revive(null);
  }
  /** Đặt đúng n sinh vật trên sân (1 main + n-1 subagent), tắt kịch bản tự động; dùng để thử tải. */
  setCount(n: number) {
    this.auto = false; n = Math.max(1, n);
    while (this.agents.length < n - 1) { const id = this.summon(); this.agents.find((a) => a.id === id)!.end = Infinity; }
    while (this.agents.length > n - 1) { const a = this.agents.pop()!; this.fire([this.act({ k: 'agentEnd', agent: a.id, completed: false })]); }
  }
  /** Nhảy tới boss số n (chỉ trong RAM demo) để xem từng chủ đề. */
  gotoBoss(n: number) { const g = this.game as any; g.spawn(n); this.out([g.snapshot()]); }
  killBoss() { if (this.game.boss) this.game.boss.hp = Math.min(this.game.boss.hp, 30); this.hit(null, 'edit', 4000); }

  private rp: ReplayEngine | null = null;
  /** "Chiếu lại" với dữ liệu giả: ~150 mục (prompt, đòn, nhiều boss) chạy qua đúng ReplayEngine của server. */
  replay() {
    if (this.rp) return;
    const t0 = Date.now() - 3 * 3600_000, items: ReplayItem[] = []; let ts = t0;
    for (let i = 0; i < 150; i++) {
      ts += 20_000 + Math.random() * 40_000; const at = ts;
      if (i % 10 === 0) items.push({ ts: at, weight: 1, apply: (e) => this.game.ingest({ session: SESSION, ts: at, k: 'prompt' } as Activity, e) });
      else items.push({ ts: at, weight: 1, apply: (e) => this.game.ingest({ session: SESSION, ts: at, k: 'usage', agent: null, input: 0, output: 6000 + Math.random() * 20000, cacheCreate: 0, cacheRead: 0 } as Activity, e) });
    }
    // một vài subagent đã có Pokémon cùng tham gia, để tổng kết có nhiều dòng
    const ag = [['coder', 'rpa0000001'], ['code-reviewer', 'rpa0000002'], ['researcher', 'rpa0000003']] as const;
    for (const [t] of ag) this.game.ensureAgent(t);
    const pre: ReplayItem[] = ag.map(([t, id], k) => ({ ts: t0 + k, weight: 0, apply: (e) => this.game.ingest({ session: SESSION, ts: t0 + k, k: 'agentStart', agent: id, agentType: t } as Activity, e) }));
    items.forEach((it, n) => { if (n % 3 === 1) { const id = ag[(n / 3 | 0) % 3][1]; const a = it.apply; it.apply = (e) => this.game.ingest({ session: SESSION, ts: it.ts, k: 'usage', agent: id, input: 0, output: 4000 + (n % 7) * 1500, cacheCreate: 0, cacheRead: 0 } as Activity, e); void a; } });
    items.unshift(...pre);
    ag.forEach(([, id]) => items.push({ ts, weight: 0, apply: (e) => this.game.ingest({ session: SESSION, ts, k: 'agentEnd', agent: id, completed: true } as Activity, e) }));
    let i = 0; this.paused = true;
    this.rp = new ReplayEngine({ game: this.game, source: { next: () => items[i++] ?? null }, from: t0, to: ts, work: 150, send: (e) => this.out(e),
      onDone: () => { this.rp = null; this.paused = false; } });
  }
  replayCmd(c: { op: 'skip' } | { op: 'speed'; v: number }) { if (!this.rp) return; if (c.op === 'skip') this.rp.skip(); else this.rp.setSpeed(c.v); }
  start() { if (this.timer) return; this.timer = setInterval(() => this.tick(0.1), 100); }
  pause(p: boolean) { this.paused = p; }
  private tick(dt: number) {
    if (this.rp) { this.rp.tick(Date.now()); return; }
    this.fire2(this.game.tick()); // hết hạn chọn -> tự chọn (kể cả khi tắt kịch bản tự động)
    if (this.paused || !this.auto || document.hidden) return;
    this.t += dt;
    if (this.t >= this.nextPrompt) { this.prompt(); this.nextPrompt = this.t + rnd(7, 10); }
    if (this.t >= this.nextSummon && this.agents.length < 6) { this.summon(); this.nextSummon = this.t + rnd(2.5, 4); }
    if (this.t >= this.nextAct) {
      this.nextAct = this.t + rnd(0.35, 0.8);
      const pool: (string | null)[] = [null, null, ...this.agents.map((a) => a.id)];
      const who = pool[Math.floor(Math.random() * pool.length)];
      if (Math.random() < 0.08) this.fire([this.act({ k: 'toolError', agent: who })]);
      else this.hit(who);
    }
    for (const a of [...this.agents]) if (this.t >= a.end) {
      this.agents.splice(this.agents.indexOf(a), 1);
      this.fire([this.act({ k: 'agentEnd', agent: a.id, completed: true })]);
    }
    if (this.t > 12 && !this.s1) { this.s1 = true; if (this.agents[0]) this.faint(this.agents[0].id); }
    if (this.t > 20 && !this.s2) { this.s2 = true; if (this.agents[0]) this.revive(this.agents[0].id); }
    if (this.t > 27 && !this.s3) { this.s3 = true; this.charge(); }
    if (this.t > 34 && !this.erred) { this.erred = true; this.fire([this.act({ k: 'apiError' })]); }
    if (this.t > 46 && !this.s4) { this.s4 = true; this.wipe(); }
    if (this.agents.length === 0 && this.t > 40) this.summon();
  }
  private erred = false; private s1 = false; private s2 = false; private s3 = false; private s4 = false;
}
