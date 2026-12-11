import { describe, expect, it } from 'vitest';
import { Combat, type CombatCreature, type CombatHost } from '../src/shared/combat';
import { COMBAT, DRIP } from '../src/shared/config';
import { Game } from '../src/shared/game';
import { bossHitFraction, bulkOfDex, maxHpOf, seededRng } from '../src/shared/rules';
import type { Activity, GameEvent } from '../src/shared/types';

function mk(seed = 1, hit = 0.25) {
  const log = { boss: [] as { amount: number; id: string; kind: string }[], bossHp: 1000, elite: false, t: 0, xp: 3 };
  const host: CombatHost = {
    hitFraction: () => hit, bossElite: () => log.elite, now: () => log.t, loseXp: () => log.xp,
    hitBoss: (amount, c: CombatCreature, kind) => { log.boss.push({ amount, id: c.id, kind }); log.bossHp -= amount; return [{ t: 'damage', id: c.id, key: c.key, session: c.session, amount, base: amount, tokens: 0, cacheRead: 0, crit: false, hpAfter: log.bossHp, kind, n: 1 }]; },
    healBoss: (f) => { log.bossHp = Math.min(1000, log.bossHp + f * 1000); return log.bossHp; },
  };
  const c = new Combat(host, seededRng(seed));
  return { c, log };
}
const ev = (evs: GameEvent[], t: string) => evs.filter((e) => e.t === t) as any[];
const tools = (c: Combat, id: string, n: number) => { const o: GameEvent[] = []; for (let i = 0; i < n; i++) o.push(...c.onTool(id)); return o; };

describe('công thức HP / bulk', () => {
  it('maxHP và bulk', () => {
    expect(maxHpOf(39, 1)).toBe(0 + 1 + 10); // floor(0.78)=0
    expect(maxHpOf(78, 36)).toBe(Math.floor((2 * 78 * 36) / 100) + 36 + 10);
    expect(maxHpOf(100, 80)).toBe(160 + 80 + 10);
    expect(bulkOfDex(4)).toBeCloseTo((39 + 43 + 50) / 3);
    expect(bossHitFraction(4)).toBeCloseTo((0.2 * 60) / ((39 + 43 + 50) / 3));
    expect(bossHitFraction(260)).toBeLessThan(bossHitFraction(92)); // bulk lớn -> mất ít hơn
  });
});

describe('boss tấn công: nhịp & mục tiêu', () => {
  it('không hoạt động (không tool call) thì không bị tấn công', () => {
    const { c } = mk(); c.add('a:main', 'main', 'a', true);
    c.onPrompt(); c.onBossKill(); c.credit('a:main', 100);
    expect(c.stats.attacks).toBe(0); expect(c.get('a:main')!.frac).toBe(1);
  });
  it('mỗi 6 tool call toàn đội = 1 đòn', () => {
    const { c } = mk(); c.add('a:main', 'main', 'a', true); c.add('a:x', 'coder', 'a', false);
    expect(ev(tools(c, 'a:main', 5), 'bossAttack')).toHaveLength(0);
    expect(ev(c.onTool('a:x'), 'bossAttack')).toHaveLength(1);
    expect(ev(tools(c, 'a:x', 12), 'bossAttack')).toHaveLength(2);
  });
  it('mục tiêu theo trọng số sát thương đã gây (seed cố định)', () => {
    let a = 0; const N = 600;
    for (let i = 0; i < N; i++) {
      const { c } = mk(i + 1); c.add('A', 'main', 's', true); c.add('B', 'coder', 's', false);
      c.credit('A', 90); c.credit('B', 10);
      const e = ev(c.attack(null), 'bossAttack')[0]; if (e.hits[0].id === 'A') a++;
    }
    expect(a / N).toBeGreaterThan(0.84); expect(a / N).toBeLessThan(0.96);
  });
  it('không ai gây sát thương -> chọn đều', () => {
    const cnt: Record<string, number> = { A: 0, B: 0, C: 0 };
    for (let i = 0; i < 900; i++) { const { c } = mk(i + 7); for (const k of ['A', 'B', 'C']) c.add(k, 'coder', 's', false); cnt[ev(c.attack(null), 'bossAttack')[0].hits[0].id]++; }
    for (const k of ['A', 'B', 'C']) { expect(cnt[k]).toBeGreaterThan(240); expect(cnt[k]).toBeLessThan(360); }
  });
  it('không đánh cùng một con 3 lần liên tiếp nếu còn con khác sống', () => {
    const { c } = mk(3, 0.01); c.add('A', 'main', 's', true); c.add('B', 'coder', 's', false);
    const seq: string[] = [];
    for (let i = 0; i < 12; i++) { c.credit('A', 1000); seq.push(ev(c.attack(null), 'bossAttack')[0].hits[0].id); }
    for (let i = 2; i < seq.length; i++) expect(!(seq[i] === seq[i - 1] && seq[i] === seq[i - 2])).toBe(true);
    expect(seq.filter((x) => x === 'A').length).toBeGreaterThan(6);
  });
  it('chỉ một con sống: vẫn bị đánh (không có lựa chọn khác)', () => {
    const { c } = mk(3, 0.01); c.add('A', 'main', 's', true);
    const seq = Array.from({ length: 5 }, () => ev(c.attack(null), 'bossAttack')[0].hits[0].id);
    expect(new Set(seq)).toEqual(new Set(['A']));
  });
  it('con đã gục không bao giờ bị chọn', () => {
    const { c } = mk(5, 0.3); c.add('A', 'main', 's', true); c.add('B', 'coder', 's', false); c.get('A')!.fainted = true;
    for (let i = 0; i < 3; i++) { const r = ev(c.attack(null), 'bossAttack'); expect(r[0].hits[0].id).toBe('B'); }
  });
});

describe('lỗi tool & elite', () => {
  it('lỗi tool: phản công ngay lên đúng con đó, ngoài bộ đếm 6; có cooldown', () => {
    const { c } = mk(); c.add('A', 'main', 's', true); c.add('B', 'coder', 's', false);
    tools(c, 'A', 3);
    const r = ev(c.onToolError('B', 10_000), 'bossAttack');
    expect(r).toHaveLength(1); expect(r[0].counter).toBe(true); expect(r[0].hits[0].id).toBe('B');
    expect(c.toolCalls).toBe(3);                                   // bộ đếm không bị ảnh hưởng
    expect(ev(c.onToolError('B', 12_000), 'bossAttack')).toHaveLength(0); // trong cooldown
    expect(ev(c.onToolError('B', 10_000 + COMBAT.errorCooldownMs), 'bossAttack')).toHaveLength(1);
  });
  it('lỗi tool của con đã gục: không phản công', () => {
    const { c } = mk(); c.add('A', 'main', 's', true); c.add('B', 'coder', 's', false); c.get('B')!.fainted = true;
    expect(ev(c.onToolError('B', 1e6), 'bossAttack')).toHaveLength(0);
  });
  it('boss elite: đòn thường đánh cả đội, mỗi con 60% một đòn thường', () => {
    const { c, log } = mk(1, 0.2); log.elite = true;
    for (const k of ['A', 'B', 'C']) c.add(k, 'coder', 's', k === 'A'); c.get('C')!.fainted = true;
    const r = ev(c.attack(null), 'bossAttack')[0];
    expect(r.elite).toBe(true); expect(r.hits.map((h: any) => h.id).sort()).toEqual(['A', 'B']);
    for (const h of r.hits) expect(h.lossFrac).toBeCloseTo(0.2 * COMBAT.eliteAoeFraction);
    // phản công vì lỗi trên boss elite vẫn là đòn đơn
    const e = ev(c.onToolError('A', 1e7), 'bossAttack')[0]; expect(e.hits).toHaveLength(1); expect(e.hits[0].lossFrac).toBeCloseTo(0.2);
  });
});

describe('hồi máu', () => {
  it('+10% mỗi prompt, +30% khi hạ boss, chỉ con còn sống, tối đa 100%', () => {
    const { c } = mk(); c.add('A', 'main', 's', true); c.add('B', 'coder', 's', false);
    c.get('A')!.frac = 0.5; c.get('B')!.frac = 0.3; c.get('B')!.fainted = true; c.get('B')!.frac = 0;
    c.onPrompt(); expect(c.get('A')!.frac).toBeCloseTo(0.6); expect(c.get('B')!.frac).toBe(0);
    c.onBossKill(); expect(c.get('A')!.frac).toBeCloseTo(0.9); c.onBossKill(); expect(c.get('A')!.frac).toBe(1);
  });
});

describe('gục / hồi sinh / kết thúc', () => {
  const faintIt = (c: Combat, id: string) => { const x = c.get(id)!; x.frac = 0; x.fainted = true; };
  it('gục: sát thương token giảm nửa và được cất lại, không đánh boss', () => {
    const { c, log } = mk(); c.add('A', 'main', 's', true); c.add('B', 'coder', 's', false); faintIt(c, 'B');
    const r = c.onTokenDamage('B', 100) as any; expect(r.stored).toBe(50); expect(c.get('B')!.stored).toBe(50);
    c.onTokenDamage('B', 40); expect(c.get('B')!.stored).toBe(70); expect(log.boss).toHaveLength(0);
  });
  it('gục: mất XP (host quyết định), nằm 5 s theo đồng hồ server rồi tự đứng dậy 50% HP, nhả sát thương cất thành MỘT đòn, bất tử 2 s', () => {
    const { c, log } = mk(1, 1); c.add('A', 'main', 's', true); c.add('B', 'coder', 's', false);
    c.get('B')!.stored = 80;
    const r = c.attack(c.get('B')!) as any[]; const h = r[0].hits[0];
    expect(h.fainted).toBe(true); expect(h.xpLoss).toBe(3); expect(h.downMs).toBe(COMBAT.faintDownMs);
    log.t = COMBAT.faintDownMs - 1; expect(c.tick()).toEqual([]); expect(c.get('B')!.fainted).toBe(true);
    log.t = COMBAT.faintDownMs; const o = c.tick();
    expect(ev(o, 'revive')).toHaveLength(1); expect(c.get('B')!.fainted).toBe(false); expect(c.get('B')!.frac).toBe(0.5);
    expect(log.boss).toEqual([{ amount: 80, id: 'B', kind: 'release' }]); expect(c.get('B')!.stored).toBe(0);
    expect(c.attack(c.get('B')!)).toEqual([]); // bất tử: không bị đánh (cả phản công)
    log.t += COMBAT.reviveInvulnMs; expect(ev(c.attack(c.get('B')!), 'bossAttack')).toHaveLength(1);
  });
  it('tool call / lỗi không còn hồi sinh con đang gục; prompt cũng không', () => {
    const { c } = mk(1, 0); c.add('A', 'main', 's', true); c.add('B', 'coder', 's', false); faintIt(c, 'B'); c.get('B')!.downUntil = 5000; faintIt(c, 'A'); c.get('A')!.downUntil = 5000;
    tools(c, 'B', 20); c.onToolError('B', 0); c.onPrompt();
    expect(c.get('B')!.fainted).toBe(true); expect(c.get('A')!.fainted).toBe(true);
  });
  it('kết thúc thành công khi còn sống: Charge = 30% sát thương đã gây', () => {
    const { c, log } = mk(); c.add('A', 'main', 's', true); c.add('B', 'coder', 's', false);
    c.credit('B', 100); c.credit('B', 200);
    const o = c.onFinish('B', true);
    expect(log.boss).toEqual([{ amount: 90, id: 'B', kind: 'charge' }]); expect(ev(o, 'damage')).toHaveLength(1); expect(c.get('B')).toBeUndefined();
  });
  it('kết thúc khi đang gục: last stand = sát thương cất + charge; rồi rời sân', () => {
    const { c, log } = mk(); c.add('A', 'main', 's', true); c.add('B', 'coder', 's', false);
    c.credit('B', 100); faintIt(c, 'B'); c.get('B')!.stored = 40;
    c.onFinish('B', true);
    expect(log.boss).toEqual([{ amount: 70, id: 'B', kind: 'laststand' }]);
  });
  it('hồi sinh xong rồi kết thúc: charge + sát thương cất đã giữ', () => {
    const { c, log } = mk(); c.add('A', 'main', 's', true); c.add('B', 'coder', 's', false);
    c.credit('B', 100); faintIt(c, 'B'); c.get('B')!.stored = 25; c.get('B')!.downUntil = 0; log.boss.length = 0; c.tick(); log.boss.length = 0; c.get('B')!.stored = 25;
    c.onFinish('B', true); expect(log.boss).toEqual([{ amount: 55, id: 'B', kind: 'charge' }]);
  });
  it('bị ngắt/thất bại: không charge, bỏ sát thương cất', () => {
    const { c, log } = mk(); c.add('A', 'main', 's', true); c.add('B', 'coder', 's', false);
    c.credit('B', 500); faintIt(c, 'B'); c.get('B')!.stored = 90;
    expect(c.onFinish('B', false)).toEqual([]); expect(log.boss).toHaveLength(0); expect(c.get('B')).toBeUndefined();
    c.add('D', 'coder', 's', false); c.credit('D', 500); expect(c.onFinish('D', false)).toEqual([]); expect(log.boss).toHaveLength(0);
  });
});

describe('cả sân gục (wipe)', () => {
  it('cả đội gục: boss hồi 15% MỘT lần, bộ đếm đòn đứng yên, boss không đánh; sau 5 s cả đội cùng đứng dậy và main nhả sát thương cất', () => {
    const { c, log } = mk(1, 1); log.bossHp = 500; log.t = 1000;
    c.add('A', 'main', 's', true); c.add('B', 'coder', 's', false);
    c.get('A')!.stored = 60; c.get('B')!.stored = 30; c.get('B')!.fainted = true; c.get('B')!.frac = 0; c.get('B')!.downUntil = 3000;
    const r = c.attack(c.get('A')!); // đòn 100% HP làm gục A -> không còn ai sống
    expect(ev(r, 'wipe')).toHaveLength(1); expect(ev(r, 'wipe')[0].reviveMs).toBe(COMBAT.faintDownMs);
    expect(log.bossHp).toBeCloseTo(500 + 150); expect(c.wiped).toBe(true);
    const before = c.stats.attacks; for (let i = 0; i < 30; i++) c.onTool('A'); expect(c.toolCalls).toBe(0); expect(c.stats.attacks).toBe(before); // không tiến bộ đếm
    expect(c.attack(null)).toEqual([]); expect(ev(c.afterLeave(), 'wipe')).toHaveLength(0); // không hồi boss lần hai
    log.t = 1000 + COMBAT.faintDownMs - 1; expect(c.tick()).toEqual([]);
    log.t = 1000 + COMBAT.faintDownMs; const o = c.tick();
    expect(ev(o, 'revive')).toHaveLength(2); expect(c.wiped).toBe(false);
    for (const id of ['A', 'B']) { expect(c.get(id)!.fainted).toBe(false); expect(c.get(id)!.frac).toBe(0.5); }
    expect(log.boss.map((x) => [x.id, x.amount, x.kind]).sort()).toEqual([['A', 60, 'release'], ['B', 30, 'release']]);
  });
  it('main đứng một mình gục: wipe, boss hồi 15%, nằm 5 s rồi đứng dậy; không lặp vô hạn', () => {
    const { c, log } = mk(1, 1); c.add('A', 'main', 's', true); c.get('A')!.stored = 10;
    const r = c.attack(null);
    expect(ev(r, 'wipe')).toHaveLength(1); expect(ev(r, 'revive')).toHaveLength(0);
    expect(c.get('A')!.fainted).toBe(true); expect(c.stats.wipes).toBe(1); expect(log.boss).toHaveLength(0);
    log.t = COMBAT.faintDownMs; const o = c.tick(); expect(ev(o, 'revive')).toHaveLength(1); expect(c.get('A')!.fainted).toBe(false); expect(log.boss).toHaveLength(1);
  });
  it('subagent cuối rời sân khi những con còn lại đã gục -> wipe (một lần)', () => {
    const { c } = mk(); c.add('A', 'main', 's', true); c.add('B', 'coder', 's', false);
    c.get('A')!.fainted = true; c.get('A')!.frac = 0;
    c.onFinish('B', false); c.remove('B'); const o = c.afterLeave();
    expect(ev(o, 'wipe')).toHaveLength(1); expect(c.get('A')!.fainted).toBe(true);
  });
});

describe('Game: charge, M, catch-up', () => {
  const A = (o: any) => ({ session: 's1', ts: 1000, ...o }) as Activity;
  const use = (agent: string | null, out: number, id = 0) => A({ k: 'usage', agent, input: 0, output: out, cacheCreate: 0, cacheRead: 0, ts: 1000 + id });
  it('charge khi hoàn tất thành công, không tính vào M; bị ngắt thì không có', () => {
    const run = (completed: boolean) => {
      const g = new Game(null, 0, seededRng(5));
      g.ingest(A({ k: 'prompt' }), true);
      g.ingest(A({ k: 'agentStart', agent: 'agent-aaaa1111', agentType: 'coder' }), true);
      g.ingest(A({ k: 'tool', agent: 'agent-aaaa1111', cat: 'read' }), true);
      const d1 = g.ingest(use('agent-aaaa1111', 2000), true).filter((e) => e.t === 'damage') as any[];
      const M0 = g.medianM();
      const out = g.ingest(A({ k: 'agentEnd', agent: 'agent-aaaa1111', completed }), true);
      return { d1, out, M0, M1: g.medianM() };
    };
    const ok = run(true);
    const ch = ok.out.find((e) => e.t === 'damage') as any;
    const total = ok.d1[0].amount / DRIP.skillShare; // 40% đánh ngay; 60% còn lại xả vào đòn kết
    expect(ch.kind).toBe('charge'); expect(ch.amount).toBeCloseTo(0.3 * total + (1 - DRIP.skillShare) * total, 6);
    expect(ok.M1).toBe(ok.M0);
    expect(ok.out.map((e) => e.t)).toEqual(expect.arrayContaining(['cast', 'damage', 'leave']));
    const bad = run(false);
    expect(bad.out.some((e) => e.t === 'damage' && (e as any).kind === 'charge')).toBe(false); // không charge; chỉ tung nốt phần đòn thường còn lại
    expect(bad.out.filter((e) => e.t === 'damage')).toHaveLength(1); expect(bad.out.some((e) => e.t === 'leave')).toBe(true);
  });
  it('Game: không hoạt động -> không có đòn boss; 6 tool call -> 1 đòn', () => {
    const g = new Game(null, 0, seededRng(2));
    const evs: GameEvent[] = [];
    evs.push(...g.ingest(A({ k: 'prompt' }), true), ...g.ingest(use(null, 500), true));
    expect(evs.some((e) => e.t === 'bossAttack')).toBe(false);
    for (let i = 0; i < 6; i++) evs.push(...g.ingest(A({ k: 'tool', agent: null, cat: 'edit' }), true));
    expect(evs.filter((e) => e.t === 'bossAttack')).toHaveLength(1);
  });
  it('catch-up (emit=false): không sinh hiệu ứng, không đụng trạng thái chiến đấu', () => {
    const g = new Game(null, 0, seededRng(2));
    const evs: GameEvent[] = [];
    evs.push(...g.ingest(A({ k: 'prompt' }), false));
    for (let i = 0; i < 30; i++) evs.push(...g.ingest(A({ k: 'tool', agent: null, cat: 'edit' }), false), ...g.ingest(A({ k: 'toolError', agent: null }), false));
    expect(evs).toEqual([]); expect(g.combat.stats.attacks).toBe(0); expect(g.combat.toolCalls).toBe(0);
  });
  it('hạ boss hồi 30% cho con sống, và sự kiện bossDead đi trước bossSpawn', () => {
    const g = new Game(null, 0, seededRng(2));
    g.ingest(A({ k: 'prompt' }), true); g.ingest(A({ k: 'tool', agent: null, cat: 'edit' }), true);
    g.boss!.hp = 10;
    const c = g.combat.get('main')!; c.frac = 0.4;
    const out = g.ingest(use(null, 100, 5), true);
    const t = out.map((e) => e.t);
    expect(t.indexOf('bossDead')).toBeLessThan(t.indexOf('bossSpawn')); expect(t).toContain('heal');
    expect(c.frac).toBeCloseTo(0.7);
  });
});
