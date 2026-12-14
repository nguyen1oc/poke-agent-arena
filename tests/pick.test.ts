import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LINE_ORDER, XP, splitKey } from '../src/shared/config';
import { Game } from '../src/shared/game';
import type { Activity, GameEvent } from '../src/shared/types';
import { parseCmd } from '../server/api';
import { Arena } from '../server/arena';
import { Backend } from '../server/backend';
import { asstLine, tmpDir, toolUse, writeMain, writeSub } from './helpers';

const ev = (o: Partial<Activity> & { k: string }) => o as Activity;
let T = 0;
const mkGame = (rng?: () => number) => { const g = new Game(null, 0, rng); let now = 1000; g.clock = () => now; return { g, adv: (ms: number) => { now += ms; return g.tick(now); } }; };
const start = (g: Game, n: number, type = 'coder', emit = true) => g.ingest(ev({ k: 'agentStart', session: 's', agent: 'agent-a' + n, agentType: type, ts: ++T + 10 }), emit);
const end = (g: Game, n: number, completed = true) => g.ingest(ev({ k: 'agentEnd', session: 's', agent: 'agent-a' + n, ts: ++T + 10, completed }), true);
const hit = (g: Game, n: number, out = 400) => g.ingest(ev({ k: 'usage', session: 's', agent: 'agent-a' + n, ts: ++T + 10, input: 0, output: out, cacheCreate: 0, cacheRead: 0 }), true);
const of = <K extends GameEvent['t']>(es: GameEvent[], t: K) => es.filter((e) => e.t === t) as Extract<GameEvent, { t: K }>[];
const xp = (g: Game, k: string) => g.xp[k] ?? 0;

describe('gán Pokémon ngẫu nhiên ngay từ đầu (không hỏi, không giới hạn)', () => {
  it('loại đã có gán (người dùng tự chọn): dùng luôn, không gán lại', () => {
    const { g } = mkGame(); g.setAssign('coder', 'totodile');
    const o = start(g, 1); const s = of(o, 'summon').find((e) => !e.main)!;
    expect(s.key).toBe('coder+totodile'); expect(of(o, 'assign')).toEqual([]); expect(xp(g, 'coder+totodile')).toBe(XP.perSubagentInvocation);
  });
  it('loại mới: tự gán ngẫu nhiên ngay, +XP vào đúng cặp, không có viên nang, đòn đánh tính luôn', () => {
    const { g } = mkGame(() => 0.5);
    const o = start(g, 1); const s = of(o, 'summon').find((e) => !e.main)!; const a = of(o, 'assign');
    expect(a).toHaveLength(1); expect(a[0]).toMatchObject({ agent: 'coder', auto: true });
    expect(g.assign.coder).toBe(a[0].line); expect(g.assign.coder).not.toBe(g.assign.main);
    expect(s.key).toBe('coder+' + g.assign.coder); expect(Object.keys(s)).not.toContain('pending');
    expect(xp(g, s.key)).toBe(XP.perSubagentInvocation);
    expect(of(hit(g, 1), 'damage')[0].key).toBe(s.key);
    expect(JSON.stringify(g.snapshot())).not.toContain('pending');
  });
  it('không giới hạn số lượng: 20 loại khác nhau đều được gán, 12 dòng đầu không trùng nhau', () => {
    const { g } = mkGame();
    for (let i = 1; i <= 20; i++) start(g, i, 'type' + i);
    for (let i = 1; i <= 20; i++) { expect(g.assign['type' + i]).toBeTruthy(); expect(xp(g, `type${i}+${g.assign['type' + i]}`)).toBe(XP.perSubagentInvocation); }
    const first12 = Array.from({ length: 12 }, (_, i) => g.assign['type' + (i + 1)]);
    expect(new Set(first12).size).toBe(12); expect(first12).not.toContain(g.assign.main);
    for (const l of Object.values(g.assign)) expect(LINE_ORDER).toContain(l);
  });
  it('lúc bắt kịp lịch sử (emit=false): cũng tự gán, XP cộng thẳng vào cặp (không giữ)', () => {
    const { g } = mkGame(() => 0.2);
    expect(start(g, 1, 'coder', false)).toEqual([]);
    expect(g.assign.coder).toBeTruthy(); expect(xp(g, 'coder+' + g.assign.coder)).toBe(XP.perSubagentInvocation);
    expect((g as any).heldXp).toBeUndefined();
    const g2 = new Game(null, 0, () => 0.2); g2.clock = () => 1; g2.setReplay(true);
    start(g2, 1, 'coder', true); expect(xp(g2, 'coder+' + g2.assign.coder)).toBe(XP.perSubagentInvocation);
  });
  it('resume không cộng thêm XP; chưa bấm Bắt đầu thì không tính XP nhưng vẫn gán', () => {
    const { g } = mkGame(() => 0.3);
    const r = g.ingest(ev({ k: 'agentStart', session: 's', agent: 'agent-a9', agentType: 'coder', ts: 99, resume: true }), true);
    expect(g.assign.coder).toBeTruthy(); expect(xp(g, 'coder+' + g.assign.coder)).toBe(0); expect(of(r, 'summon').length).toBeGreaterThan(0);
    const g2 = new Game(null, null); start(g2, 1); expect(g2.assign.coder).toBeTruthy(); expect(Object.keys(g2.xp)).toEqual([]);
  });
  it('lựa chọn thủ công được giữ mãi: không bị ngẫu nhiên lại, kể cả sau khi lưu/mở lại', () => {
    const { g } = mkGame(() => 0.5);
    start(g, 1); const auto = g.assign.coder; const other = LINE_ORDER.find((l) => l !== auto && l !== g.assign.main)!;
    g.setAssign('coder', other); end(g, 1);
    const o = start(g, 2); expect(of(o, 'summon').find((e) => !e.main)!.key).toBe('coder+' + other); expect(of(o, 'assign')).toEqual([]);
    const h = new Game(JSON.parse(JSON.stringify(g.serialize())), 0, () => 0.9); h.clock = () => 1;
    expect(h.assign.coder).toBe(other); start(h, 3); expect(h.assign.coder).toBe(other);
  });
  it('XP giữ lại từ bản lưu cũ (heldXp) được chuyển vào Pokémon được gán, không mất', () => {
    const base = new Game(null, 0).serialize();
    const saved = { ...base, heldXp: { coder: XP.perSubagentInvocation * 3, researcher: 2 }, assign: { ...base.assign, researcher: 'chikorita' } } as any;
    const g = new Game(saved, 0, () => 0.4);
    expect(g.assign.coder).toBeTruthy(); expect(xp(g, 'coder+' + g.assign.coder)).toBe(XP.perSubagentInvocation * 3);
    expect(xp(g, 'researcher+chikorita')).toBe(2); expect(JSON.stringify(g.serialize())).not.toContain('heldXp');
  });
  it('con thứ hai cùng loại vẫn nhận Pokémon khác; gán nhớ của loại không đổi', () => {
    const { g } = mkGame(() => 0.5);
    const a = of(start(g, 1), 'summon').find((e) => !e.main)!, b = of(start(g, 2), 'summon').find((e) => !e.main)!;
    expect(b.key).not.toBe(a.key); expect(g.assign.coder).toBe(splitKey(a.key).line);
    expect(xp(g, a.key)).toBe(XP.perSubagentInvocation); expect(xp(g, b.key)).toBe(XP.perSubagentInvocation);
  });
  it('pickLine: ngẫu nhiên có trọng số theo level trong các dòng đã nuôi; chưa nuôi dòng nào thì ngẫu nhiên, ưu tiên dòng chưa dùng', () => {
    let r = 0; const { g } = mkGame(() => r);
    g.xp['coder+chimchar'] = 0; g.xp['coder+mudkip'] = 1; // xp=0 không tính là đã nuôi
    g.xp['coder+gastly'] = 1000; // level cao
    const lv = (l: string) => g.levelOf('coder+' + l);
    expect(lv('gastly')).toBeGreaterThan(lv('mudkip'));
    const picks = (x: number) => { r = x; return g.pickLine('coder'); };
    const total = lv('gastly') + lv('mudkip');
    let gCount = 0, N = 1000;
    for (let i = 0; i < N; i++) if (picks(i / N) === 'gastly') gCount++;
    expect(gCount / N).toBeCloseTo(lv('gastly') / total, 1);
    expect(['gastly', 'mudkip']).toContain(picks(0.5));
    // chưa nuôi gì: ưu tiên dòng chưa ai dùng
    const h = mkGame(() => 0).g; // rng=0 -> phần tử đầu của nhóm "chưa dùng"
    expect(Object.values(h.assign)).toContain('charmander');
    expect(h.pickLine('x-agent')).not.toBe('charmander');
    const h2 = mkGame(() => 0.9999).g; expect(h2.pickLine('x-agent')).not.toBe('charmander');
  });
  it('khởi động lại: gán được giữ', () => {
    const { g } = mkGame(); start(g, 1, 'coder'); start(g, 2, 'researcher'); g.setAssign('researcher', 'chikorita');
    const h = new Game(JSON.parse(JSON.stringify(g.serialize())), null);
    expect(h.assign.researcher).toBe('chikorita'); expect(h.assign.coder).toBe(g.assign.coder);
  });
  it('lệnh choose đã bỏ; assign vẫn được kiểm tra', () => {
    expect(parseCmd({ c: 'choose', agent: 'coder', line: 'torchic' })).toBeNull();
    expect(parseCmd({ c: 'assign', agent: 'coder', line: 'torchic' })).toEqual({ c: 'assign', agent: 'coder', line: 'torchic' });
    for (const bad of [{ c: 'assign', agent: 'coder', line: 'mewtwo' }, { c: 'assign', agent: '../x', line: 'torchic' }, { c: 'assign', agent: 'coder' }]) expect(parseCmd(bad)).toBeNull();
  });
});

describe('Arena: gán tự động qua đường thật', () => {
  it('subagent thật xuất hiện -> tự gán, không có viên nang; đổi tay được giữ sau khi khởi động lại', () => {
    const dir = tmpDir(); const st = path.join(tmpDir(), 's.json'); let clock = Date.now();
    const a = new Arena({ dir, stateFile: st, claudeDir: tmpDir(), now: () => clock, autoStart: true }); a.init();
    expect(Object.keys(a.game.assign)).toEqual(['main']);
    const evs: GameEvent[] = []; a.onEvents((e) => evs.push(...e));
    writeMain(dir, 'aaaaaaaa-1111', [asstLine(clock, 'm1', { output_tokens: 5 })]);
    writeSub(dir, 'aaaaaaaa-1111', 'agent-bbbb2222', 'coder', [asstLine(clock + 1, 'x1', { output_tokens: 300 }, [toolUse('Read')])]);
    clock += 1000; a.poll(); clock += 3000; a.poll();
    expect(evs.some((e) => e.t === 'summon' && JSON.stringify(e).includes('pending'))).toBe(false);
    expect(a.game.assign.coder).toBeTruthy(); expect(evs.some((e) => e.t === 'assign' && (e as any).agent === 'coder' && (e as any).auto)).toBe(true);
    const other = LINE_ORDER.find((l) => l !== a.game.assign.coder && l !== a.game.assign.main)!;
    a.assign('coder', other); a.stop();
    const b = new Arena({ dir, stateFile: st, claudeDir: tmpDir(), now: () => clock }); b.init();
    clock += 2000; b.poll(); b.poll();
    expect(b.game.assign.coder).toBe(other);
    b.stop();
  });
  it('Backend.exec: choose bị từ chối, assign chạy', () => {
    const root = tmpDir(); const env = { ARENA_TRANSCRIPT_DIR: path.join(root, 't'), ARENA_STATE_FILE: path.join(root, 'st.json'), ARENA_CLAUDE_DIR: path.join(root, 'c') };
    fs.mkdirSync(env.ARENA_TRANSCRIPT_DIR, { recursive: true });
    const b = new Backend({ root, env }); b.arena.init();
    expect(b.exec({ c: 'choose', agent: 'coder', line: 'torchic' }).ok).toBe(false);
    expect(b.exec({ c: 'assign', agent: 'coder', line: 'torchic' }).ok).toBe(true); expect(b.arena.game.assign.coder).toBe('torchic');
    expect(b.exec({ c: 'assign', agent: 'coder', line: 'xx' }).ok).toBe(false);
    b.arena.stop();
  });
});
