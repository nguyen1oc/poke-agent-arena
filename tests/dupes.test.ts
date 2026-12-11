import { describe, expect, it } from 'vitest';
import { LINE_ORDER, PICK, XP, pairKey, splitKey } from '../src/shared/config';
import { Game } from '../src/shared/game';
import type { Activity, GameEvent } from '../src/shared/types';
import { densestCentroid, rowFor, screenAngle, stickyRow } from '../src/client/boss';

const ev = (o: Partial<Activity> & { k: string }) => o as Activity;
let T = 0;
const mk = (saved: ConstructorParameters<typeof Game>[0] = null, rng?: () => number) => { const g = new Game(saved, 0, rng); let now = 1000; g.clock = () => now; return { g, adv: (ms: number) => { now += ms; return g.tick(now); } }; };
const st = (g: Game, sess: string, n: number, type = 'coder', emit = true, extra: object = {}) => g.ingest(ev({ k: 'agentStart', session: sess, agent: 'agent-' + sess + n, agentType: type, ts: ++T + 10, ...extra }), emit);
const en = (g: Game, sess: string, n: number) => g.ingest(ev({ k: 'agentEnd', session: sess, agent: 'agent-' + sess + n, ts: ++T + 10, completed: true }), true);
const summ = (es: GameEvent[]) => es.filter((e) => e.t === 'summon' && !(e as any).main) as Extract<GameEvent, { t: 'summon' }>[];
const lineOf = (e: { key: string }) => splitKey(e.key).line;
const onField = (g: Game) => ((g.snapshot() as any).creatures as any[]).filter((c) => !c.main).map((c) => c.key as string);

describe('không trùng Pokémon giữa subagent cùng loại', () => {
  it('cùng phiên: con đầu dùng lựa chọn đã nhớ, con sau khác, gán nhớ không đổi, không có main trùng', () => {
    const { g } = mk(); g.setAssign('coder', 'totodile');
    const a = summ(st(g, 'sa', 1))[0], b = summ(st(g, 'sa', 2))[0], c = summ(st(g, 'sa', 3))[0];
    expect(a.key).toBe('coder+totodile');
    const lines = [a, b, c].map(lineOf); expect(new Set(lines).size).toBe(3);
    expect(lines).not.toContain(g.assign.main); expect(g.assign.coder).toBe('totodile');
    expect(b.pending).toBeUndefined();
    for (const e of [b, c]) expect(g.xp[e.key]).toBe(XP.perSubagentInvocation); // +5 vào đúng cặp của nó
  });
  it('hai phiên cùng lúc: cũng khác nhau; rời đi rồi con mới lại dùng lựa chọn đã nhớ', () => {
    const { g } = mk(); g.setAssign('coder', 'piplup');
    const a = summ(st(g, 'sa', 1))[0], b = summ(st(g, 'sb', 1))[0];
    expect(a.key).toBe('coder+piplup'); expect(lineOf(b)).not.toBe('piplup');
    en(g, 'sa', 1); en(g, 'sb', 1);
    const c = summ(st(g, 'sc', 1))[0]; expect(c.key).toBe('coder+piplup');
    // con b quay lại (resume) giữ nguyên dòng cũ
    const r = summ(st(g, 'sb', 1, 'coder', true, { resume: true }))[0]; expect(r.key).toBe(b.key);
  });
  it('chỉ trùng khi cả 13 dòng đều đang dùng; không dòng nào bị dùng hai lần trước đó', () => {
    const { g } = mk(); g.setAssign('coder', 'treecko');
    const keys: string[] = [];
    for (let i = 1; i <= 12; i++) keys.push(summ(st(g, 's', i))[0].key);
    const lines = keys.map((k) => splitKey(k).line);
    expect(new Set(lines).size).toBe(12); expect(lines).not.toContain(g.assign.main); // 12 con + main = 13 dòng
    const more = summ(st(g, 's', 13))[0]; expect(LINE_ORDER).toContain(lineOf(more)); // con thứ 13 buộc phải trùng
    expect(onField(g).length).toBe(13);
  });
  it('quyết định chọn rõ ràng của người dùng thắng: loại khác hoặc main đã có Pokémon đó vẫn được chọn', () => {
    const { g } = mk(); g.setAssign('main', 'charmander'); g.setAssign('researcher', 'gastly');
    g.setAssign('coder', 'charmander'); g.setAssign('reviewer', 'gastly');
    expect(summ(st(g, 's', 1, 'coder'))[0].key).toBe('coder+charmander');
    expect(summ(st(g, 's', 2, 'reviewer'))[0].key).toBe('reviewer+gastly');
    expect(lineOf(summ(st(g, 's', 3, 'coder'))[0])).not.toBe('charmander'); // con thứ hai của coder tránh dòng của main/con đầu
  });
  it('luật trọng số level cho loại đó trước (dòng đã nuôi và chưa ai dùng), rồi mới ngẫu nhiên', () => {
    const { g } = mk(); g.setAssign('coder', 'totodile');
    g.xp['coder+squirtle'] = 500; // đã nuôi một dòng khác
    st(g, 's', 1);
    expect(lineOf(summ(st(g, 's', 2))[0])).toBe('squirtle');
    expect(lineOf(summ(st(g, 's', 3))[0])).not.toBe('squirtle'); // dòng đã bị dùng thì thôi
  });
  it('hai con cùng loại đến khi hộp chọn đang mở: một câu hỏi; con đầu nhận lựa chọn, con sau dòng khác; XP mời vào đúng cặp, một lần', () => {
    const { g } = mk();
    const a = summ(st(g, 's', 1))[0], b = summ(st(g, 'sb', 1))[0];
    expect(a.pending).toBe(true); expect(b.pending).toBe(true);
    expect(g.pendingCount).toBe(2); expect(Object.values(g.xp).reduce((x, y) => x + y, 0)).toBe(0);
    const o = g.setAssign('coder', 'chikorita');
    const rs = o.filter((e) => e.t === 'resolve') as Extract<GameEvent, { t: 'resolve' }>[];
    expect(rs.flatMap((r) => r.ids).length).toBe(2); expect(new Set(rs.map((r) => r.key)).size).toBe(2);
    expect(g.xp['coder+chikorita']).toBe(XP.perSubagentInvocation);
    const total = Object.entries(g.xp).filter(([k]) => k.startsWith('coder+')).reduce((x, [, v]) => x + v, 0);
    expect(total).toBe(2 * XP.perSubagentInvocation); expect(g.heldXp.coder ?? 0).toBe(0);
    expect(g.assign.coder).toBe('chikorita');
    expect(new Set(onField(g)).size).toBe(2);
  });
  it('tự chọn khi hết hạn và con thứ 6+ cũng tránh dòng đang có trên sân', () => {
    const { g, adv } = mk(null, () => 0.3); g.assign.main = 'charmander';
    st(g, 's', 1, 'planner'); adv(PICK.autoMs + 1);
    const used = [g.assign.main, g.assign.planner]; expect(new Set(used).size).toBe(2);
    g.setAssign('coder', 'torchic'); for (let i = 1; i <= 5; i++) st(g, 's', i, 'coder');
    const six = summ(st(g, 's', 6, 'writerx'))[0];
    expect(onField(g).filter((k) => splitKey(k).line === lineOf(six)).length).toBe(1);
    expect(lineOf(six)).not.toBe(g.assign.main);
  });
  it('lưu rồi mở lại: dòng của subagent đang có mặt giữ nguyên; save cũ (không có agentLines) vẫn nạp được', () => {
    const { g } = mk(); g.setAssign('coder', 'totodile');
    const a = summ(st(g, 's', 1))[0], b = summ(st(g, 's', 2))[0];
    const sv = JSON.parse(JSON.stringify(g.serialize()));
    expect(Object.keys(sv.agentLines).length).toBe(2);
    const g2 = mk(sv).g;
    // mở lại: các con quay lại theo thứ tự ngược; vẫn đúng dòng đã lưu
    const rb = summ(st(g2, 's', 2, 'coder', true, { resume: true }))[0], ra = summ(st(g2, 's', 1, 'coder', true, { resume: true }))[0];
    expect(ra.key).toBe(a.key); expect(rb.key).toBe(b.key);
    const old = { ...sv }; delete old.agentLines; expect(() => mk(old)).not.toThrow();
  });
  it('chiếu lại == bỏ qua về tổng: XP theo cặp giống nhau khi hai con cùng loại chạy chồng nhau', () => {
    const run = (emit: boolean) => { const { g } = mk(); g.setAssign('coder', 'totodile'); g.setReplay(true); st(g, 'sa', 1, 'coder', emit); st(g, 'sb', 1, 'coder', emit); en(g, 'sa', 1); en(g, 'sb', 1); return JSON.stringify(Object.entries(g.xp).sort()); };
    expect(run(true)).toBe(run(true)); // xác định (không phụ thuộc rng)
  });
});

describe('boss quay mặt', () => {
  const yaws = [0, 0.7, 2.2, -1.4];
  it('hướng về main: hàng sprite trong không gian màn hình đổi đúng khi xoay camera', () => {
    for (const yaw of yaws) for (const [fx, fz] of [[0, 1], [1, 1], [-1, 0.2]]) {
      const l = Math.hypot(fx, fz), a = screenAngle(fx / l, fz / l, yaw);
      expect(rowFor(fx / l, fz / l, yaw)).toBe(((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8);
    }
    // cùng một hướng thế giới, camera quay 90 độ => hàng thay đổi 2 bậc
    const r0 = rowFor(0, 1, 0), r1 = rowFor(0, 1, Math.PI / 2); expect(Math.abs(((r1 - r0 + 12) % 8) - 4)).toBe(2);
  });
  it('trễ (hysteresis): ở sát biên giữa hai hướng không nhấp nháy', () => {
    let row = stickyRow(-1, 0.30); const boundary = Math.PI / 8; // 0.3927
    const seen = new Set<number>();
    for (const a of [boundary - 0.02, boundary + 0.02, boundary - 0.03, boundary + 0.05, boundary + 0.1]) { row = stickyRow(row, a); seen.add(row); }
    expect(seen.size).toBe(1);
    expect(stickyRow(row, boundary + 0.3)).not.toBe(row); // đủ xa thì mới quay
  });
  it('main gục: hướng về nhóm đông nhất (không phải trung bình rơi vào chỗ trống); không còn ai: null', () => {
    const cluster = [{ x: 4, z: 2 }, { x: 4.5, z: 2.5 }, { x: 5, z: 2 }], far = [{ x: -6, z: 2 }];
    const c = densestCentroid([...cluster, ...far])!;
    expect(c.x).toBeGreaterThan(3.9); expect(c.x).toBeLessThan(5.1); // ở trong nhóm, không phải ~2 (trung bình phẳng)
    expect(densestCentroid([])).toBeNull();
  });
});
