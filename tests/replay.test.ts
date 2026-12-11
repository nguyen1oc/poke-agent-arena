import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPLAY } from '../src/shared/config';
import { Game } from '../src/shared/game';
import { ReplayEngine, compressEvents, type ReplayItem } from '../src/shared/replay';
import type { GameEvent } from '../src/shared/types';
import { Arena } from '../server/arena';
import { asstLine, toolUse, turnEnd, userLine, tmpDir, writeMain, writeSub } from './helpers';

const BASE = Date.parse('2026-03-01T10:00:00Z');
const DAY = 86_400_000;
type Mode = 'replay' | 'skip';

/** Lần chạy đầu (bấm Bắt đầu ở BASE) rồi đóng game; trả đường dẫn state. */
function firstRun(dir: string) {
  const st = path.join(tmpDir(), 'state.json');
  const a = new Arena({ autoStart: true, dir, stateFile: st, now: () => BASE, claudeDir: tmpDir(), replay: true }); a.init(); a.stop();
  return st;
}
/** Công việc lúc vắng mặt: nhiều phiên xen kẽ, subagent xong (Charge), nhiều boss. */
function history(dir: string, o: { msgs?: number; sessions?: number; sub?: boolean; overlap?: boolean } = {}) {
  const msgs = o.msgs ?? 260, S = o.sessions ?? 3;
  const mainL: string[][] = Array.from({ length: S }, () => []);
  let t = BASE + 3600_000, id = 0;
  for (let i = 0; i < msgs; i++) {
    const s = i % S; t += 4000 + (i % 7) * 1000;
    if (i % 9 === 0) mainL[s].push(userLine(t, 'typed'));
    mainL[s].push(asstLine(t + 1, 'm' + ++id, { output_tokens: 6000 + (i % 5) * 1500 }, [toolUse(i % 4 === 0 ? 'Edit' : 'Read')]));
    if (i % 40 === 39) mainL[s].push(userLine(t + 2, 'typed', [{ type: 'tool_result', is_error: true, content: 'x' }]));
    if (i % 25 === 24) mainL[s].push(turnEnd(t + 3));
  }
  mainL.forEach((l, s) => writeMain(dir, `ses${s}0000-aaaa-bbbb`, l, false));
  if (o.sub !== false) {
    for (let k = 0; k < 4; k++) {
      const t0 = BASE + 3600_000 + k * (o.overlap ? 2000 : 400_000);
      writeSub(dir, o.overlap && k >= 2 ? 'ses10000-aaaa-bbbb' : 'ses00000-aaaa-bbbb', 'agent-sub' + k + '0000', o.overlap ? 'coder' : k % 2 ? 'researcher' : 'coder', [
        asstLine(t0, 'sa' + k, { output_tokens: 3000 }, [toolUse('Read')]), asstLine(t0 + 5000, 'sb' + k, { output_tokens: 4000 }, [toolUse('Edit')]),
        asstLine(t0 + 9000, 'sc' + k, { output_tokens: 500 }, [{ type: 'text', text: 'x' }], 'end_turn')]);
    }
  }
}
const snap = (g: Game, a: Arena) => ({ xp: Object.fromEntries(Object.entries(g.xp).map(([k, v]) => [k, Math.round(v * 1e6) / 1e6])), boss: { ...g.boss!, hp: Math.round(g.boss!.hp * 1e4) / 1e4, hpMax: Math.round(g.boss!.hpMax * 1e4) / 1e4 }, held: { ...g.heldXp }, rec: g.recentLog(), offsets: Object.fromEntries(Object.entries((a as any).offsets as Record<string, number>).sort()) });
/** Chạy tới khi xong. ticks: chạy từng nhịp 100 ms; dừng sớm sau `stopAfter` nhịp (giả lập đóng game giữa chừng). */
function run(a: Arena, mode: Mode, stopAfter = Infinity, t0 = BASE + DAY) {
  const evs: GameEvent[] = []; a.onEvents((e) => evs.push(...e));
  let now = t0, n = 0;
  if (mode === 'skip') a.replayCmd('skip');
  while (a.replaying && n++ < 100000) { if (n > stopAfter) break; a.replayTick(now); now += 100; }
  return { evs, now, finished: !a.replaying };
}
const mkArena = (dir: string, st: string, now = BASE + DAY, replayCfg?: typeof REPLAY) => new Arena({ autoStart: true, dir, stateFile: st, now: () => now, claudeDir: tmpDir(), replay: true, replayCfg });
const endSummary = (evs: GameEvent[]) => evs.find((e) => e.t === 'replay' && e.phase === 'end') as Extract<GameEvent, { t: 'replay'; phase: 'end' }> | undefined;

describe('chiếu lại: tổng bằng nhau giữa chiếu, tua và dừng-rồi-tiếp', () => {
  it('chiếu đủ == tua ngay == dừng giữa chừng rồi mở lại (nhiều điểm dừng), cả XP, boss, XP giữ, vị trí đọc', () => {
    const dir = tmpDir(); const st0 = firstRun(dir); history(dir);
    const stFull = path.join(tmpDir(), 'a.json'); fs.copyFileSync(st0, stFull);
    const A = mkArena(dir, stFull); A.init(); expect(A.replaying).toBe(true);
    const full = run(A, 'replay'); expect(full.finished).toBe(true); const ref = snap(A.game, A); A.stop();
    const sum = endSummary(full.evs)!.summary; expect(sum.bosses).toBeGreaterThanOrEqual(2); expect(sum.prompts).toBeGreaterThan(20);
    expect(A.game.boss!.n).toBe(1 + sum.bosses); expect(sum.damage).toBeGreaterThan(1000);
    // tua ngay
    const stSkip = path.join(tmpDir(), 'b.json'); fs.copyFileSync(st0, stSkip);
    const B = mkArena(dir, stSkip); B.init(); const sk = run(B, 'skip'); expect(sk.finished).toBe(true);
    expect(snap(B.game, B)).toEqual(ref); expect(endSummary(sk.evs)!.summary).toMatchObject({ prompts: sum.prompts, bosses: sum.bosses, damage: sum.damage, tokens: sum.tokens, skipped: true }); B.stop();
    // dừng ở nhiều điểm rồi mở lại
    for (const stop of [1, 4, 9, 20, 41, 90]) {
      const st = path.join(tmpDir(), `c${stop}.json`); fs.copyFileSync(st0, st);
      const C = mkArena(dir, st); C.init(); const part = run(C, 'replay', stop); expect(part.finished).toBe(false); C.stop(); // đóng giữa chừng: stop() lưu đúng trạng thái đang có
      const C2 = mkArena(dir, st); C2.init(); expect(C2.replaying).toBe(true);
      const rest = run(C2, 'replay'); expect(rest.finished).toBe(true);
      expect(snap(C2.game, C2)).toEqual(ref); C2.stop();
      const s2 = endSummary(rest.evs)!.summary; expect(s2.prompts).toBeLessThanOrEqual(sum.prompts); if (stop >= 20) expect(s2.prompts).toBeLessThan(sum.prompts); // phần còn lại, không tính lại phần đã chiếu
    }
  });
  it('đóng đột ngột (không stop): tiến độ đã lưu định kỳ vẫn nhất quán, mở lại không mất không đếm đôi', () => {
    const dir = tmpDir(); const st0 = firstRun(dir); history(dir, { msgs: 120 });
    const stRef = path.join(tmpDir(), 'r.json'); fs.copyFileSync(st0, stRef); const R = mkArena(dir, stRef); R.init(); run(R, 'replay'); const ref = snap(R.game, R); R.stop();
    const st = path.join(tmpDir(), 'x.json'); fs.copyFileSync(st0, st);
    let clock = BASE + DAY; const C = new Arena({ autoStart: true, dir, stateFile: st, now: () => clock, claudeDir: tmpDir(), replay: true }); C.init();
    let now = clock; for (let i = 0; i < 60 && C.replaying; i++) { clock = now; C.replayTick(now); now += 100; if (i % 20 === 19) clock += 15_000; } // thời gian trôi: save() định kỳ chạy
    expect(C.replaying).toBe(true); // bỏ C (không gọi stop): coi như tiến trình bị giết; file state là lần save() gần nhất
    const D = mkArena(dir, st); D.init(); run(D, 'replay'); expect(snap(D.game, D)).toEqual(ref); D.stop();
  });
});

describe('chiếu lại với subagent cùng loại chạy chồng nhau (nhiều phiên): không trùng Pokémon, tổng bằng nhau', () => {
  it('chiếu == tua == dừng giữa chừng rồi mở lại; mỗi con một Pokémon khác nhau', () => {
    const dir = tmpDir(); const st0 = firstRun(dir); history(dir, { msgs: 120, overlap: true });
    const mk1 = (name: string) => { const f = path.join(tmpDir(), name); fs.copyFileSync(st0, f); return f; };
    const A = mkArena(dir, mk1('a.json')); A.init(); run(A, 'replay'); const ref = snap(A.game, A);
    const coderPairs = Object.keys(ref.xp).filter((k) => k.startsWith('coder+')); expect(coderPairs.length).toBeGreaterThanOrEqual(3); A.stop(); // 4 con coder -> 4 cặp khác nhau (nếu có XP)
    const B = mkArena(dir, mk1('b.json')); B.init(); run(B, 'skip'); expect(snap(B.game, B)).toEqual(ref); B.stop();
    for (const stop of [2, 7, 30]) {
      const f = mk1(`c${stop}.json`); const C = mkArena(dir, f); C.init(); run(C, 'replay', stop); C.stop();
      const C2 = mkArena(dir, f); C2.init(); run(C2, 'replay'); expect(snap(C2.game, C2)).toEqual(ref); C2.stop();
    }
  });
});

describe('chiếu lại: thứ tự, nhiều boss, XP giữ, luật không phạt, sự kiện trực tiếp', () => {
  it('trộn nhiều phiên theo thời gian', () => {
    const dir = tmpDir(); const st = firstRun(dir); history(dir, { msgs: 90, sub: false });
    const A = mkArena(dir, st); A.init(); const { evs } = run(A, 'replay');
    const order = evs.filter((e) => e.t === 'damage').map((e: any) => e.session);
    expect(new Set(order).size).toBeGreaterThan(1);
    const prompts = evs.filter((e) => e.t === 'prompt').length; expect(prompts).toBeGreaterThan(5);
    // damage 'hit' của message theo thứ tự thời gian: thứ tự phiên luân phiên 0,1,2,0,1,2...
    const hits = evs.filter((e: any) => e.t === 'damage' && e.kind === 'hit' && e.id === 'main').length; expect(hits).toBeGreaterThan(30);
    // thứ tự thời gian: các message có tokens (đòn kỹ năng) xuất hiện luân phiên phiên
    const seq = evs.filter((e: any) => e.t === 'damage' && e.kind === 'hit' && e.tokens > 0).map((e: any) => e.session.slice(0, 4));
    const exp = ['ses0', 'ses1', 'ses2']; expect(seq.slice(0, 9)).toEqual([...exp, ...exp, ...exp]); A.stop();
  });
  it('luật không phạt: không ai gục, không mất XP, đầy máu ở cuối, boss vẫn đánh cho có', () => {
    const dir = tmpDir(); const st = firstRun(dir); history(dir); const A = mkArena(dir, st); A.init();
    const evs: GameEvent[] = []; A.onEvents((e) => evs.push(...e)); let now = BASE + DAY; let prevXp = { ...A.game.xp }; let ok = true;
    while (A.replaying) { A.replayTick(now); now += 100; for (const [k, v] of Object.entries(A.game.xp)) if (v < (prevXp[k] ?? 0) - 1e-9) ok = false; prevXp = { ...A.game.xp }; }
    expect(ok).toBe(true);
    const attacks = evs.filter((e) => e.t === 'bossAttack') as Extract<GameEvent, { t: 'bossAttack' }>[]; expect(attacks.length).toBeGreaterThan(0);
    expect(attacks.every((a) => a.hits.every((h) => !h.fainted && h.frac > 0))).toBe(true);
    expect(evs.some((e) => e.t === 'wipe' || e.t === 'revive')).toBe(false);
    expect(A.snapshot().t === 'snapshot' && (A.snapshot() as any).creatures.every((c: any) => c.frac === 1 && !c.fainted)).toBe(true);
    expect(A.game.replay).toBe(false); A.stop();
  });
  it('subagent chưa có Pokémon: viên nang (không hạn tự chọn), XP giữ, hỏi một lần cho mỗi loại, chọn xong XP được cộng đúng một lần', () => {
    const dir = tmpDir(); const st = firstRun(dir); history(dir, { msgs: 60 }); const A = mkArena(dir, st); A.init();
    const { evs } = run(A, 'replay');
    const caps = evs.filter((e: any) => e.t === 'summon' && e.pending); expect(caps.length).toBeGreaterThan(0);
    expect(A.game.pendingCount).toBe(0); expect(A.game.hasPending('coder')).toBe(false);
    const held = { ...A.game.heldXp }; expect(held.coder).toBeGreaterThan(0); expect(held.researcher).toBeGreaterThan(0);
    const ask = evs.filter((e) => e.t === 'replayAsk') as any[]; expect(ask).toHaveLength(1); expect(ask[0].agents.sort()).toEqual(['coder', 'researcher']);
    expect(evs.some((e) => e.t === 'resolve')).toBe(false); // không tự chọn
    const before = A.game.xp['coder+chimchar'] ?? 0; A.assign('coder', 'chimchar');
    expect(A.game.xp['coder+chimchar']).toBeCloseTo(before + held.coder, 6); expect(A.game.heldXp.coder).toBeUndefined(); A.stop();
  });
  it('sự kiện trực tiếp trong lúc chiếu: xếp hàng sau, đúng thứ tự, không mất', () => {
    const dir = tmpDir(); const st = firstRun(dir); history(dir, { msgs: 60, sub: false }); const A = mkArena(dir, st); A.init();
    const evs: GameEvent[] = []; A.onEvents((e) => evs.push(...e)); let now = BASE + DAY;
    for (let i = 0; i < 5; i++) { A.replayTick(now); now += 100; }
    const f = path.join(dir, 'proj', 'ses00000-aaaa-bbbb.jsonl'); const live = BASE + DAY - 1000;
    fs.appendFileSync(f, userLine(live, 'typed') + '\n' + asstLine(live + 1, 'live1', { output_tokens: 8000 }, [toolUse('Edit')]) + '\n');
    const promptsBefore = evs.filter((e) => e.t === 'prompt').length; A.poll(); // đang chiếu: poll không đụng tới
    expect(evs.filter((e) => e.t === 'prompt').length).toBe(promptsBefore);
    while (A.replaying) { A.replayTick(now); now += 100; }
    const total = evs.filter((e) => e.t === 'prompt').length; expect(total).toBeGreaterThan(promptsBefore);
    const n0 = evs.length; A.poll(); const liveEvs = evs.slice(n0);
    expect(liveEvs.some((e) => e.t === 'prompt')).toBe(true); expect(liveEvs.some((e) => e.t === 'damage' && e.kind === 'hit')).toBe(true); // đọc đúng phần sau, một lần
    A.poll(); expect(evs.length - n0).toBe(liveEvs.length); A.stop();
  });
  it('ít việc hoặc lần đầu: không chiếu', () => {
    const dir = tmpDir(); const st = firstRun(dir); history(dir, { msgs: 2, sub: false });
    const A = mkArena(dir, st); A.init(); expect(A.replaying).toBe(false); A.stop();
    const dir2 = tmpDir(); history(dir2, { msgs: 100 }); // chưa từng bấm Bắt đầu
    const B = new Arena({ dir: dir2, stateFile: path.join(tmpDir(), 'n.json'), now: () => BASE + DAY, claudeDir: tmpDir(), replay: true }); B.init(); expect(B.replaying).toBe(false); B.stop();
  });
});

describe('chiếu lại: thời lượng và nén', () => {
  it('thời lượng 10-60 s theo khối lượng, trần cứng 60 s; ít việc thì gần bình thường', () => {
    const mk = (work: number) => new ReplayEngine({ game: new Game(null, 0), source: { next: () => null }, from: 0, to: 1, work, send: () => {} });
    expect(mk(6).seconds).toBeGreaterThanOrEqual(10); expect(mk(6).seconds).toBeLessThan(13); expect(mk(0).seconds).toBe(10); expect(mk(6).step).toBeLessThanOrEqual(1.2);
    expect(mk(60).seconds).toBeGreaterThan(10); expect(mk(60).seconds).toBeLessThan(60);
    for (const w of [200, 2000, 1e6]) expect(mk(w).seconds).toBe(60);
    // chạy thật với 1500 item: kết thúc trong <= 60 s thời gian giả
    const g = new Game(null, 0); const n = 1500; let i = 0;
    const items: ReplayItem = { ts: 0, weight: 1, apply: () => (i++ % 10 === 0 ? g.ingest({ k: 'prompt', session: 's', ts: 1 }, true) : g.ingest({ k: 'usage', session: 's', agent: null, ts: 2, input: 0, output: 5000, cacheCreate: 0, cacheRead: 0 }, true)) };
    const eng = new ReplayEngine({ game: g, source: { next: () => (i < n ? items : null) }, from: 0, to: 1, work: n, send: () => {} });
    let now = 0; while (!eng.tick(now, 1e9) && now < 70_000) now += 100; expect(now).toBeLessThanOrEqual(60_500);
  });
  it('nén giữ nguyên tổng sát thương, HP boss cuối, XP cuối, mọi boss chết / lên cấp', () => {
    const g = new Game(null, 0); g.begin(0); const raw: GameEvent[] = [];
    for (let i = 0; i < 400; i++) { raw.push(...g.ingest({ k: 'tool', session: 's', agent: null, ts: 1 + i, cat: 'edit' }, true)); raw.push(...g.ingest({ k: 'usage', session: 's', agent: null, ts: 1 + i, input: 0, output: 9000, cacheCreate: 0, cacheRead: 0 }, true)); if (i % 5 === 0) raw.push(...g.ingest({ k: 'prompt', session: 's', ts: 1 + i }, true)); }
    const dmg = (l: GameEvent[]) => l.reduce((s, e) => s + (e.t === 'damage' ? e.amount : 0), 0);
    for (const lv of [1, 2] as const) {
      const c = compressEvents(raw, lv); expect(c.length).toBeLessThan(lv === 1 ? raw.length * 0.85 : raw.length * 0.8);
      expect(dmg(c)).toBeCloseTo(dmg(raw), 6);
      for (const t of ['bossDead', 'bossSpawn', 'levelup'] as const) expect(c.filter((e) => e.t === t).length).toBe(raw.filter((e) => e.t === t).length);
      const lastHp = (l: GameEvent[]) => [...l].reverse().find((e) => e.t === 'damage') as any; expect(lastHp(c).hpAfter).toBeCloseTo(lastHp(raw).hpAfter, 6);
      const xpOf = (l: GameEvent[]) => { const m: Record<string, number> = {}; for (const e of l) if (e.t === 'xp') m[e.info.key] = e.info.xp; return m; }; expect(xpOf(c)).toEqual(xpOf(raw));
    }
  });
});
