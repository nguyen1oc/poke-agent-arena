import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PICK, XP } from '../src/shared/config';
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

describe('chọn Pokémon khi subagent xuất hiện', () => {
  it('loại đã có gán: dùng luôn, không hỏi', () => {
    const { g } = mkGame(); g.setAssign('coder', 'totodile');
    const s = of(start(g, 1), 'summon').find((e) => !e.main)!;
    expect(s.key).toBe('coder+totodile'); expect(s.pending).toBeUndefined(); expect(xp(g, 'coder+totodile')).toBe(XP.perSubagentInvocation);
  });
  it('chưa có gán, <=5 trên sân: viên nang chờ; đòn đánh vẫn tính; XP giữ lại; chọn xong cộng đúng một lần vào cặp được chọn', () => {
    const { g } = mkGame();
    const s = of(start(g, 1), 'summon').find((e) => !e.main)!;
    expect(s).toMatchObject({ pending: true, agent: 'coder', pendingMs: PICK.autoMs });
    expect(Object.values(g.xp).reduce((a, b) => a + b, 0)).toBe(0); // XP giữ lại, chưa vào cặp nào
    const d = of(hit(g, 1), 'damage'); expect(d.length).toBe(1); // đòn vẫn tính
    expect(g.assign.coder).toBeUndefined();
    const o = g.setAssign('coder', 'treecko');
    expect(of(o, 'resolve')[0]).toMatchObject({ agent: 'coder', line: 'treecko', key: 'coder+treecko', auto: false });
    expect(xp(g, 'coder+treecko')).toBe(XP.perSubagentInvocation);
    // gọi lại không cộng thêm; không còn chờ
    expect(g.setAssign('coder', 'treecko').some((e) => e.t === 'resolve')).toBe(false);
    expect(xp(g, 'coder+treecko')).toBe(XP.perSubagentInvocation);
    const snap = g.snapshot() as any; expect(snap.creatures.find((c: any) => !c.main)).toMatchObject({ key: 'coder+treecko' });
    expect(snap.creatures.some((c: any) => c.pending)).toBe(false);
    expect(of(hit(g, 1), 'damage')[0].key).toBe('coder+treecko');
  });
  it('hàng chờ: mỗi loại một câu hỏi; chọn cho một loại không động tới loại kia; cùng loại thì cùng được giải quyết', () => {
    const { g } = mkGame();
    start(g, 1, 'coder'); start(g, 2, 'researcher'); start(g, 3, 'coder');
    const pend = (g.snapshot() as any).creatures.filter((c: any) => c.pending);
    expect(pend.map((c: any) => c.agent).sort()).toEqual(['coder', 'coder', 'researcher']);
    expect(new Set(pend.map((c: any) => c.agent)).size).toBe(2); // 2 câu hỏi
    const o = g.setAssign('coder', 'piplup');
    const rs = of(o, 'resolve'); expect(rs.flatMap((r) => r.ids).length).toBe(2); expect(new Set(rs.map((r) => r.key)).size).toBe(2); // con thứ hai nhận Pokémon khác
    expect(rs[0]).toMatchObject({ key: 'coder+piplup' });
    expect((g.snapshot() as any).creatures.filter((c: any) => c.pending).map((c: any) => c.agent)).toEqual(['researcher']);
    expect(xp(g, 'coder+piplup')).toBe(XP.perSubagentInvocation);
    expect(rs.reduce((a, r) => a + xp(g, r.key), 0)).toBe(2 * XP.perSubagentInvocation); // mỗi con +5 vào đúng cặp của nó
  });
  it('hết 30 giây: tự chọn và giữ làm gán; chưa đủ giờ thì chưa', () => {
    const { g, adv } = mkGame(() => 0.1);
    start(g, 1);
    expect(adv(PICK.autoMs - 1)).toEqual([]);
    const o = adv(1);
    expect(of(o, 'assign')[0]).toMatchObject({ agent: 'coder', auto: true });
    expect(of(o, 'resolve')[0]).toMatchObject({ auto: true });
    expect(g.assign.coder).toBeTruthy();
    expect(xp(g, `coder+${g.assign.coder}`)).toBe(XP.perSubagentInvocation);
    expect(adv(60000)).toEqual([]); // không lặp lại
  });
  it('kết thúc trước khi chọn: tự chọn rồi mới rời sân; XP không mất', () => {
    const { g } = mkGame(() => 0.1);
    start(g, 1);
    const o = end(g, 1);
    const ts = o.map((e) => e.t);
    expect(ts.indexOf('resolve')).toBeGreaterThanOrEqual(0); expect(ts.indexOf('resolve')).toBeLessThan(ts.indexOf('leave'));
    expect(g.assign.coder).toBeTruthy(); expect(xp(g, `coder+${g.assign.coder}`)).toBe(XP.perSubagentInvocation);
  });
  it('ranh giới 5/6: con thứ 5 vẫn hỏi, con thứ 6 không hỏi và không tạo gán', () => {
    const { g } = mkGame();
    const o: GameEvent[][] = [];
    for (let i = 1; i <= 6; i++) o.push(start(g, i, i <= 5 ? 'coder' : 'researcher'));
    for (let i = 0; i < 5; i++) expect(of(o[i], 'summon').find((e) => !e.main)!.pending).toBe(true);
    const six = of(o[5], 'summon').find((e) => !e.main)!;
    expect(six.pending).toBeUndefined();
    expect(g.assign.researcher).toBeUndefined(); // không tạo gán
    expect(six.key.startsWith('researcher+')).toBe(true);
    expect(xp(g, six.key)).toBe(XP.perSubagentInvocation); // XP về cặp được chọn
  });
  it('chọn ngẫu nhiên có trọng số theo level trong các dòng đã nuôi; chưa nuôi dòng nào thì ngẫu nhiên, ưu tiên dòng chưa dùng', () => {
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
  it('chọn riêng cho con thứ 6+ không đổi gán sẵn có', () => {
    const { g } = mkGame(() => 0.5);
    for (let i = 1; i <= 5; i++) start(g, i, 'coder'); g.setAssign('coder', 'torchic');
    const six = of(start(g, 6, 'coder'), 'summon').find((e) => !e.main)!;
    expect(six.key).not.toBe('coder+torchic'); // đã có con cùng loại trên sân -> Pokémon khác (gán nhớ vẫn là torchic)
    const seven = of(start(g, 7, 'planner'), 'summon').find((e) => !e.main)!;
    expect(seven.pending).toBeUndefined(); expect(g.assign.planner).toBeUndefined();
    expect(g.assign.coder).toBe('torchic');
  });
  it('lịch sử/bắt kịp (emit=false) và resume: không hỏi, không tạo gán, không viên nang', () => {
    const { g } = mkGame();
    expect(start(g, 1, 'coder', false)).toEqual([]);
    expect(g.pendingCount).toBe(0); expect(g.assign.coder).toBeUndefined();
    const r = g.ingest(ev({ k: 'agentStart', session: 's', agent: 'agent-a9', agentType: 'coder', ts: 99, resume: true }), true);
    expect(of(r, 'summon').find((e) => !e.main)!.pending).toBeUndefined(); expect(g.pendingCount).toBe(0);
    // chưa bấm Bắt đầu: không hỏi
    const g2 = new Game(null, null); expect(of(start(g2, 1), 'summon').find((e) => !e.main)!.pending).toBeUndefined();
  });
  it('khởi động lại: viên nang chưa chọn không được lưu; gán đã chọn thì giữ', () => {
    const { g } = mkGame(); start(g, 1, 'coder'); start(g, 2, 'researcher'); g.setAssign('researcher', 'chikorita');
    const h = new Game(JSON.parse(JSON.stringify(g.serialize())), null);
    expect(h.pendingCount).toBe(0); expect(h.assign.researcher).toBe('chikorita'); expect(h.assign.coder).toBeUndefined();
    expect(JSON.stringify(g.serialize())).not.toContain('pending');
  });
  it('lệnh choose được kiểm tra như các lệnh khác', () => {
    expect(parseCmd({ c: 'choose', agent: 'coder', line: 'torchic' })).toEqual({ c: 'choose', agent: 'coder', line: 'torchic' });
    for (const bad of [{ c: 'choose', agent: 'coder', line: 'mewtwo' }, { c: 'choose', agent: '../x', line: 'torchic' }, { c: 'choose', agent: 'coder' }, { c: 'choose', agent: 'coder', line: 'torchic', x: 1 }, { c: 'choose', agent: 'coder', line: '__proto__' }]) expect(parseCmd(bad)).toBeNull();
  });
});

describe('Arena: chọn qua Backend (cùng đường với IPC/HTTP)', () => {
  it('subagent thật xuất hiện -> viên nang; choose giải quyết; choose khi không chờ thì bị bỏ qua; khởi động lại không hỏi lại', () => {
    const dir = tmpDir(); const st = path.join(tmpDir(), 's.json'); let clock = Date.now();
    const a = new Arena({ dir, stateFile: st, claudeDir: tmpDir(), now: () => clock, autoStart: true }); a.init();
    expect(Object.keys(a.game.assign)).toEqual(['main']); // chỉ main được gán sẵn
    const evs: GameEvent[] = []; a.onEvents((e) => evs.push(...e));
    writeMain(dir, 'aaaaaaaa-1111', [asstLine(clock, 'm1', { output_tokens: 5 })]);
    writeSub(dir, 'aaaaaaaa-1111', 'agent-bbbb2222', 'coder', [asstLine(clock + 1, 'x1', { output_tokens: 300 }, [toolUse('Read')])]);
    clock += 1000; a.poll(); clock += 3000; a.poll();
    expect(evs.find((e) => e.t === 'summon' && (e as any).pending)).toBeTruthy();
    expect(a.choose('researcher', 'torchic')).toBe(false);
    expect(a.choose('coder', 'torchic')).toBe(true);
    expect(a.game.assign.coder).toBe('torchic');
    expect(a.choose('coder', 'mudkip')).toBe(false);
    a.stop();
    const b = new Arena({ dir, stateFile: st, claudeDir: tmpDir(), now: () => clock }); const ev2: GameEvent[] = []; b.onEvents((e) => ev2.push(...e)); b.init();
    clock += 2000; b.poll(); b.poll();
    expect(ev2.some((e) => e.t === 'summon' && (e as any).pending)).toBe(false);
    expect(b.game.pendingCount).toBe(0); expect(b.game.assign.coder).toBe('torchic');
    b.stop();
  });
  it('Backend.exec chấp nhận choose, từ chối đầu vào xấu', () => {
    const root = tmpDir(); const env = { ARENA_TRANSCRIPT_DIR: path.join(root, 't'), ARENA_STATE_FILE: path.join(root, 'st.json'), ARENA_CLAUDE_DIR: path.join(root, 'c') };
    fs.mkdirSync(env.ARENA_TRANSCRIPT_DIR, { recursive: true });
    const b = new Backend({ root, env }); b.arena.init();
    expect(b.exec({ c: 'choose', agent: 'coder', line: 'torchic' })).toEqual({ ok: false });
    expect(b.exec({ c: 'choose', agent: 'coder', line: 'xx' }).ok).toBe(false);
    b.arena.stop();
  });
});
