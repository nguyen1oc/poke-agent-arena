import { describe, expect, it } from 'vitest';
import { BOSS, COMBAT, DAMAGE, DRIP } from '../src/shared/config';
import { Game, MAIN_ID, type SavedGame } from '../src/shared/game';
import { armorLimit, bossHpMax, clampXp, levelFromXp, messageDamage, seededRng, xpForLevel } from '../src/shared/rules';
import type { Activity, GameEvent } from '../src/shared/types';

const S = 's1';
const act = (o: any) => ({ session: S, ts: 1000, ...o }) as Activity;
const use = (agent: string | null, out: number, extra: any = {}) => act({ k: 'usage', agent, input: 0, output: out, cacheCreate: 0, cacheRead: 0, ...extra });
const kinds = (evs: GameEvent[], t: string) => evs.filter((e) => e.t === t) as any[];
function mk(saved: SavedGame | null = null) {
  const clock = { t: 1_000_000 };
  const g = new Game(saved, saved ? null : 0, seededRng(7)); g.clock = () => clock.t;
  if (!saved) g.setAssign('main', 'charmander'); // main nhận Pokémon ngẫu nhiên; các test này cần dòng cố định
  g.ingest(act({ k: 'prompt' }), true);
  return { g, clock, adv: (ms: number) => { clock.t += ms; return g.tick(clock.t); } };
}
/** Tổng sát thương mà boss thực sự nhận (mọi boss) = sum(amount) của các sự kiện damage. */
const dmgSum = (evs: GameEvent[]) => kinds(evs, 'damage').reduce((s, e) => s + e.amount, 0);

describe('D theo từng message (căn bậc hai theo message, không theo prompt)', () => {
  it('hai message khác nhau cộng D từng cái; cùng id tăng thêm chỉ cộng D_mới - D_cũ', () => {
    const { g } = mk();
    const a = kinds(g.ingest(use(null, 1000, { totOutput: 1000 }), true), 'damage')[0];
    const b = kinds(g.ingest(use(null, 1000, { totOutput: 1000 }), true), 'damage')[0]; // message khác: cũng 1000
    expect(a.base).toBeCloseTo(messageDamage(1000)); expect(b.base).toBeCloseTo(messageDamage(1000)); // 100 + 100 (không phải 141)
    const c = kinds(g.ingest(use(null, 3000, { totOutput: 4000 }), true), 'damage')[0];        // message 1 lớn lên từ 1000 -> 4000
    expect(c.base).toBeCloseTo(messageDamage(4000) - messageDamage(1000));
  });
  it('M = trung vị D prompt (tổng D các message của đội), không lẫn với state cũ', () => {
    const { g } = mk();
    g.ingest(use(null, 1000, { totOutput: 1000 }), true); g.ingest(use(null, 4000, { totOutput: 4000 }), true);
    expect(g.recentLog().at(-1)).toBeCloseTo(100 + 200);
    const old: SavedGame = { startTs: 0, xp: {}, boss: { n: 3, hp: 500, hpMax: 1000, elite: false, promptsOnBoss: 7, armorCracked: false, armorNeed: 25 }, recentD: [172, 172, 172], seenAgents: [] };
    const g2 = new Game(old, null); expect(g2.legacyD).toBe(true); expect(g2.recentLog()).toEqual([]); // D cũ không dùng
    expect(g2.boss!.hp / g2.boss!.hpMax).toBeCloseTo(0.5); expect(g2.boss!.promptsOnBoss).toBe(7); // giữ phần trăm và số prompt
    expect(g2.boss!.hpMax).toBeCloseTo(bossHpMax(3, BOSS.defaultM));
    g2.reseed([257, 257, 257]); expect(g2.legacyD).toBe(false); expect(g2.boss!.hpMax).toBeCloseTo(bossHpMax(3, 257)); expect(g2.boss!.hp / g2.boss!.hpMax).toBeCloseTo(0.5);
    expect(g2.boss!.armorNeed).toBe(armorLimit(3)); expect(g2.serialize().dv).toBe(BOSS.dVersion);
  });
});

describe('đòn liên tục: 40% đánh ngay, 60% rải đều, tổng không đổi', () => {
  it('tổng giữ nguyên; 2-6 đòn thường nhỏ; mỗi lần cách ~intervalMs; không có token trên đòn thường', () => {
    const { g, adv } = mk();
    const first = g.ingest(use(null, 5000, { totOutput: 5000 }), true);
    const sk = kinds(first, 'damage')[0]; const total = sk.base * (1 + 0.0075 * g.levelOf('main+charmander'));
    expect(sk.amount).toBeCloseTo(total * DRIP.skillShare); expect(sk.kind).toBe('hit'); expect(sk.tokens).toBe(5000);
    const hp0 = g.boss!.hp; let sum = 0, hits = 0, t = 0; const ts: number[] = [];
    for (let i = 0; i < 40; i++) { const o = adv(250); t += 250; for (const e of kinds(o, 'damage')) { sum += e.amount; hits++; ts.push(t); expect(e.kind).toBe('drip'); expect(e.tokens).toBe(0); } }
    expect(hits).toBeGreaterThanOrEqual(DRIP.minHits); expect(hits).toBeLessThanOrEqual(DRIP.maxHits);
    expect(sk.amount + sum).toBeCloseTo(total, 6); expect(g.boss!.hp).toBeCloseTo(hp0 - sum, 6);
    expect(ts[0]).toBeGreaterThanOrEqual(DRIP.intervalMs - 250); expect(ts[1] - ts[0]).toBeLessThanOrEqual(DRIP.intervalMs + 250);
    expect(g.drips.size).toBe(0);
  });
  it('message mới khi chưa xong: dồn lại và tăng tốc, vẫn đủ tổng', () => {
    const { g, adv } = mk();
    const a = kinds(g.ingest(use(null, 5000, { totOutput: 5000 }), true), 'damage')[0];
    const early = dmgSum(adv(DRIP.intervalMs)); const d0 = g.drips.get(MAIN_ID)!; const ivl0 = d0.ivl;
    const b = kinds(g.ingest(use(null, 5000, { totOutput: 5000 }), true), 'damage')[0];
    expect(g.drips.get(MAIN_ID)!.ivl).toBeLessThan(ivl0);
    const total = (a.base + b.base) * (1 + 0.0075 * g.levelOf('main+charmander'));
    let sum = a.amount + b.amount + early; for (let i = 0; i < 80; i++) sum += dmgSum(adv(250));
    expect(sum).toBeCloseTo(total, 5);
  });
  it('kết lượt (turnEnd) xả phần còn lại thành một đòn kết; subagent hoàn tất: gộp vào Charge', () => {
    const { g } = mk();
    const a = kinds(g.ingest(use(null, 5000, { totOutput: 5000 }), true), 'damage')[0]; const total = a.base * (1 + 0.0075 * g.levelOf('main+charmander'));
    const out = g.ingest(act({ k: 'turnEnd' }), true);
    expect(out.map((e) => e.t)).toEqual(['cast', 'damage']); expect(kinds(out, 'damage')[0].amount).toBeCloseTo(total * (1 - DRIP.skillShare), 6); expect(g.drips.size).toBe(0);
    // subagent
    g.ingest(act({ k: 'agentStart', agent: 'agent-aaaa1111', agentType: 'coder' }), true);
    const s = kinds(g.ingest(use('agent-aaaa1111', 4000, { totOutput: 4000 }), true), 'damage')[0]; const tot2 = s.base * (1 + 0.0075 * g.levelOf('coder+' + g.assign.coder));
    const end = kinds(g.ingest(act({ k: 'agentEnd', agent: 'agent-aaaa1111', completed: true }), true), 'damage');
    expect(end).toHaveLength(1); expect(end[0].kind).toBe('charge'); expect(end[0].amount).toBeCloseTo(DAMAGE.scale * 0 + 0.3 * tot2 + (1 - DRIP.skillShare) * tot2, 6);
  });
  it('gục giữa chừng: phần chưa tung vào kho theo luật giảm nửa; không đánh boss khi nằm', () => {
    const { g, adv } = mk();
    const a = kinds(g.ingest(use(null, 5000, { totOutput: 5000 }), true), 'damage')[0]; const total = a.base * (1 + 0.0075 * g.levelOf('main+charmander'));
    const c = g.combat.get(MAIN_ID)!; c.frac = 0.01;
    const out: GameEvent[] = []; for (let i = 0; i < 6; i++) out.push(...g.ingest(act({ k: 'tool', agent: null, cat: 'edit' }), true));
    const hp = g.boss!.hp; expect(c.fainted).toBe(true); expect(g.drips.size).toBe(0);
    expect(c.stored).toBeCloseTo(total * (1 - DRIP.skillShare) * COMBAT.faintedDamageFactor, 6);
    expect(kinds(out, 'stored')).toHaveLength(1); for (let i = 0; i < 40; i++) expect(kinds(adv(100), 'damage')).toHaveLength(0);
    expect(g.boss!.hp).toBeCloseTo(hp);
  });
  it('khởi động lại giữa chừng: đòn chưa tung lưu lại và tung đúng một lần (main), hoặc tung im lặng (subagent)', () => {
    const { g, adv } = mk();
    g.ingest(act({ k: 'agentStart', agent: 'agent-aaaa1111', agentType: 'coder' }), true);
    const m = kinds(g.ingest(use(null, 5000, { totOutput: 5000 }), true), 'damage')[0];
    const s = kinds(g.ingest(use('agent-aaaa1111', 4000, { totOutput: 4000 }), true), 'damage')[0];
    const totM = m.base * (1 + 0.0075 * g.levelOf('main+charmander')), totS = s.base * (1 + 0.0075 * g.levelOf('coder+' + g.assign.coder));
    const hpMax = g.boss!.hpMax; const saved = JSON.parse(JSON.stringify(g.serialize())) as SavedGame; // đi qua JSON như file thật
    const r = mk(saved); // game mới nạp state (mk còn gõ một prompt: không ảnh hưởng HP)
    const hp1 = r.g.boss!.hp; let sum = 0; for (let i = 0; i < 60; i++) sum += dmgSum(r.adv(250));
    expect(hpMax - hp1 + sum).toBeCloseTo(totM + totS, 4); // đã tung trước + sau = đúng tổng, không hơn không kém
    expect(r.g.drips.size).toBe(0); void adv;
  });
  it('hạ boss giữa chừng: đòn thường tiếp tục đánh boss kế (không mất, không tính cho boss chết)', () => {
    const { g, adv } = mk();
    kinds(g.ingest(use(null, 5000, { totOutput: 5000 }), true), 'damage');
    g.boss!.hp = 1; let all: GameEvent[] = []; for (let i = 0; i < 40; i++) all = all.concat(adv(250));
    const d = kinds(all, 'damage'); expect(d[0].n).toBe(1); expect(d[0].hpAfter).toBe(0); expect(kinds(all, 'bossDead')).toHaveLength(1);
    expect(d.slice(1).every((e) => e.n === 2)).toBe(true); expect(g.boss!.n).toBe(2);
  });
});

describe('boss chết: số boss trên sự kiện, phần dư chuyển sang boss kế', () => {
  it('sự kiện sau bossSpawn mang n boss mới; phần dư không biến mất; đòn chí mạng chỉ tính phần boss còn lại', () => {
    const { g } = mk();
    g.boss!.hp = 10; const out: GameEvent[] = [];
    (g as any).dealToBoss(100, MAIN_ID, 'main+charmander', S, 'hit', 0, 0, false, true, out);
    const d = kinds(out, 'damage'); expect(d.map((e) => [e.n, Math.round(e.amount)])).toEqual([[1, 10], [2, 90]]);
    expect(out.map((e) => e.t)).toEqual(['damage', 'bossDead', 'heal', 'bossSpawn', 'damage']);
    expect(g.boss!.hp).toBeCloseTo(g.boss!.hpMax - 90);
    const atk = g.ingest(act({ k: 'toolError', agent: null }), true); const a = kinds(atk, 'bossAttack')[0]; if (a) expect(a.n).toBe(2);
    expect(kinds(g.ingest(act({ k: 'tool', agent: null, cat: 'read' }), true), 'cast')[0].n).toBe(2);
  });
  it('hạ 2 boss một đòn: n tăng đúng và tổng sát thương = tổng đã đánh', () => {
    const { g } = mk();
    const hp1 = 5, hp2 = g.boss!.hpMax * 1.03 - 0; g.boss!.hp = hp1; const out: GameEvent[] = [];
    (g as any).dealToBoss(hp1 + g.boss!.hpMax * 1.03 + 50, MAIN_ID, 'main+charmander', S, 'hit', 0, 0, false, true, out);
    expect(kinds(out, 'bossDead').map((e) => e.n)).toEqual([1, 2]); expect(g.boss!.n).toBe(3); expect(g.boss!.hp).toBeCloseTo(g.boss!.hpMax - 50, 3); void hp2;
  });
});

describe('gục: mất XP, nằm 5 s, tự đứng dậy', () => {
  const faint = (g: Game) => { const c = g.combat.get(MAIN_ID)!; c.frac = 0.001; return g.combat.attack(null).concat([]); };
  it('mất tối đa 3 XP nhưng không bao giờ dưới đầu level (không mất level/tiến hóa)', () => {
    for (const [xp, loss] of [[40.5, 3], [35, 1], [34, 0], [0, 0], [xpForLevel(80), 0], [xpForLevel(16) + 0.5, 0.5]] as [number, number][]) {
      const { g } = mk(); g.xp['main+charmander'] = clampXp(xp);
      const lv = levelFromXp(g.xp['main+charmander']);
      const out = g.finalizeForTest(faint(g)); const h = kinds(out, 'bossAttack')[0].hits[0];
      expect(h.fainted).toBe(true); expect(h.xpLoss).toBeCloseTo(loss, 6); expect(g.xp['main+charmander']).toBeCloseTo(clampXp(xp) - loss, 6);
      expect(levelFromXp(g.xp['main+charmander'])).toBe(lv);
      if (loss > 0) expect(kinds(out, 'xp')).toHaveLength(1); else expect(kinds(out, 'xp')).toHaveLength(0);
    }
  });
  it('mỗi lần gục trừ đúng một lần; catch-up (emit=false) không trừ', () => {
    const { g, adv } = mk(); g.xp['main+charmander'] = 40.5;
    faint(g); expect(g.xp['main+charmander']).toBeCloseTo(37.5); adv(COMBAT.faintDownMs); adv(1000); expect(g.xp['main+charmander']).toBeCloseTo(37.5);
    const h = mk(); h.g.xp['main+charmander'] = 40.5; for (let i = 0; i < 20; i++) h.g.ingest(act({ k: 'toolError', agent: null, ts: 1000 + i * 9999 }), false); expect(h.g.xp['main+charmander']).toBe(40.5);
  });
  it('con gục không làm gì: không cast/miss, không đánh boss; sau 5 s đứng dậy 50% HP, nhả kho thành một đòn, bất tử 2 s', () => {
    const { g, adv } = mk(); const c = g.combat.get(MAIN_ID)!; c.stored = 30; faint(g);
    expect(kinds(g.ingest(act({ k: 'tool', agent: null, cat: 'edit' }), true), 'cast')).toHaveLength(0);
    expect(kinds(g.ingest(act({ k: 'toolError', agent: null }), true), 'miss')).toHaveLength(0);
    expect(kinds(g.ingest(act({ k: 'turnEnd' }), true), 'cast')).toHaveLength(0);
    const st = kinds(g.ingest(use(null, 2000, { totOutput: 2000 }), true), 'damage'); expect(st).toHaveLength(0);
    const hp = g.boss!.hp; adv(COMBAT.faintDownMs - 1); expect(c.fainted).toBe(true); expect(g.boss!.hp).toBe(hp);
    const o = adv(1); expect(kinds(o, 'revive')).toHaveLength(1); expect(c.fainted).toBe(false); expect(c.frac).toBe(0.5);
    const rel = kinds(o, 'damage'); expect(rel).toHaveLength(1); expect(rel[0].kind).toBe('release'); expect(rel[0].amount).toBeGreaterThan(30);
    for (let i = 0; i < 12; i++) g.ingest(act({ k: 'tool', agent: null, cat: 'edit' }), true); expect(c.frac).toBe(0.5); // bất tử: không ai đánh được
    adv(COMBAT.reviveInvulnMs);
  });
  it('main đứng một mình gục (wipe): boss hồi 15% một lần, không đánh trong lúc nằm, bộ đếm đứng yên; sau 5 s đứng dậy', () => {
    const { g, adv } = mk(); g.boss!.hp = g.boss!.hpMax * 0.5; faint(g);
    expect(g.boss!.hp).toBeCloseTo(g.boss!.hpMax * (0.5 + COMBAT.wipeBossHealFraction)); const hp = g.boss!.hp;
    const out: GameEvent[] = []; for (let i = 0; i < 30; i++) out.push(...g.ingest(act({ k: 'tool', agent: null, cat: 'edit' }), true));
    expect(kinds(out, 'bossAttack')).toHaveLength(0); expect(g.combat.toolCalls).toBe(0); expect(g.boss!.hp).toBe(hp);
    expect(kinds(adv(COMBAT.faintDownMs), 'revive')).toHaveLength(1); expect(g.combat.wiped).toBe(false);
  });
  it('subagent kết thúc khi đang gục: đòn cuối (last stand) rồi rời sân; kết thúc sau khi đứng dậy: Charge', () => {
    const { g, adv } = mk(); g.ingest(act({ k: 'agentStart', agent: 'agent-aaaa1111', agentType: 'coder' }), true);
    const id = [...g.combat.creatures.keys()].find((k) => k !== MAIN_ID)!; const c = g.combat.get(id)!;
    c.taskDealt = 100; c.stored = 40; c.frac = 0.001; g.combat.attack(c);
    expect(c.fainted).toBe(true);
    const end = g.ingest(act({ k: 'agentEnd', agent: 'agent-aaaa1111', completed: true }), true);
    expect(kinds(end, 'damage')[0].kind).toBe('laststand'); expect(kinds(end, 'damage')[0].amount).toBeCloseTo(70); expect(kinds(end, 'leave')).toHaveLength(1);
    void adv;
  });
  it('khởi động lại khi đang nằm: còn nằm đúng phần thời gian còn lại, XP không trừ lần hai, kho còn nguyên', () => {
    const { g, clock } = mk(); const c = g.combat.get(MAIN_ID)!; c.stored = 25; g.xp['main+charmander'] = 40.5; faint(g);
    clock.t += 2000; const saved = JSON.parse(JSON.stringify(g.serialize())) as SavedGame;
    expect(saved.mainDown!.ms).toBeCloseTo(COMBAT.faintDownMs - 2000, -1); expect(saved.mainDown!.stored).toBe(25); expect(saved.xp['main+charmander']).toBeCloseTo(37.5);
    const r = mk(saved); r.g.xp['main+charmander'] = saved.xp['main+charmander'];
    const snap = r.g.snapshot() as any; const me = snap.creatures.find((x: any) => x.id === MAIN_ID);
    expect(me.fainted).toBe(true); expect(me.downMs).toBeGreaterThan(2000); expect(me.downMs).toBeLessThanOrEqual(3000);
    r.adv(2999 - 1); expect(r.g.combat.get(MAIN_ID)!.fainted).toBe(true); const o = r.adv(2); expect(kinds(o, 'revive')).toHaveLength(1); expect(kinds(o, 'damage')[0].amount).toBe(25);
    expect(r.g.xp['main+charmander']).toBeCloseTo(37.5);
  });
  it('boss chết khi con đang nằm: con vẫn nằm đủ 5 s rồi đứng dậy và nhả kho lên boss mới', () => {
    const { g, adv } = mk(); const c = g.combat.get(MAIN_ID)!; c.stored = 10; faint(g);
    g.boss!.hp = 0.5; (g as any).dealToBoss(1, 'x', 'coder+chimchar', S, 'hit', 0, 0, false, true, []); expect(g.boss!.n).toBe(2); expect(c.fainted).toBe(true);
    const o = adv(COMBAT.faintDownMs); expect(kinds(o, 'revive')).toHaveLength(1); expect(kinds(o, 'damage')[0].n).toBe(2);
  });
});

describe('Arena: nâng cấp state cũ (D theo prompt) lên D theo message', () => {
  it('nạp lại M từ lịch sử CHỈ ĐỌC; giữ phần trăm HP, số prompt, XP, offsets; không dùng recentD cũ', async () => {
    const fs = await import('node:fs'); const path = await import('node:path');
    const { Arena } = await import('../server/arena'); const { asstLine, tmpDir, userLine, writeMain } = await import('./helpers');
    const dir = tmpDir(), st = path.join(tmpDir(), 's.json'); const t = Date.now() - 3_600_000;
    writeMain(dir, 'aaaaaaaa-1111', [userLine(t, 'typed'), asstLine(t + 1, 'm1', { output_tokens: 1000 }), asstLine(t + 2, 'm2', { output_tokens: 1000 }), userLine(t + 3, 'typed'), asstLine(t + 4, 'm3', { output_tokens: 4000 })]);
    const a = new Arena({ autoStart: true, dir, stateFile: st }); a.init(); a.game.setAssign('main', 'charmander'); a.game.boss!.hp = a.game.boss!.hpMax * 0.4; a.game.boss!.promptsOnBoss = 7; a.game.xp['main+charmander'] = 12; a.stop();
    const j = JSON.parse(fs.readFileSync(st, 'utf8')); // làm giả state phiên bản cũ
    delete j.game.dv; j.game.recentD = [172, 172, 172]; fs.writeFileSync(st, JSON.stringify(j));
    const off = JSON.stringify(j.offsets);
    const b = new Arena({ autoStart: true, dir, stateFile: st }); b.init();
    const g = b.game; expect(g.legacyD).toBe(false);
    expect(g.recentLog().filter((d) => d > 0)).toEqual([expect.closeTo(200, 3), expect.closeTo(200, 3)]); // prompt 1: 100+100, prompt 2: 200 (không phải 172)
    expect(g.medianM()).toBeCloseTo(200, 3); expect(g.boss!.hpMax).toBeCloseTo(200 * 20, 3);
    expect(g.boss!.hp / g.boss!.hpMax).toBeCloseTo(0.4, 6); expect(g.boss!.promptsOnBoss).toBe(7); expect(g.xp['main+charmander']).toBe(12);
    b.stop(); const j2 = JSON.parse(fs.readFileSync(st, 'utf8')); expect(j2.game.dv).toBe(BOSS.dVersion); expect(JSON.stringify(j2.offsets)).toBe(off);
  });
});
