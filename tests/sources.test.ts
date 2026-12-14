import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { Arena } from '../server/arena';
import { Backend } from '../server/backend';
import { loadSources } from '../server/sources/registry';
import { parseSources, pickSources, type Source, type SourceFactory, type SourceItem, type SourceStatus } from '../server/sources/types';
import type { Activity, GameEvent } from '../src/shared/types';
import { tmpDir } from './helpers';

const BASE = Date.parse('2026-03-01T10:00:00Z');

/** Nguồn giả trong bộ nhớ: test đẩy sự kiện vào hàng đợi. */
class FakeSource implements Source {
  readonly id = 'fake'; readonly label = 'Fake'; readonly sessionPrefix = 'fk';
  st: SourceStatus = 'online'; queue: SourceItem[] = []; loaded: Record<string, number> = {}; started = 0; stopped = 0;
  status() { return this.st; }
  load(o: Record<string, number>) { this.loaded = { ...o }; }
  take() { const q = this.queue; this.queue = []; return q; }
  start() { this.started++; }
  stop() { this.stopped++; }
  push(ts: number, act: Activity, weight = 1, key = 'fake:s1') { this.queue.push({ ts, key, act, weight }); }
}
const SID = 'fk0a1b2c';
function setup() {
  let now = BASE + 60_000; const src = new FakeSource();
  const a = new Arena({ autoStart: true, dir: tmpDir(), stateFile: path.join(tmpDir(), 'state.json'), now: () => now, claudeDir: tmpDir(), replay: true, sources: [src] });
  a.init();
  return { a, src, tick: (ms: number) => { now += ms; }, clock: () => now };
}
const usage = (ts: number, agent: string | null, out = 8000): Activity => ({ k: 'usage', session: SID, agent, ts, input: 100, output: out, cacheCreate: 0, cacheRead: 0 });

describe('nguồn công việc chung', () => {
  it('ARENA_SOURCES: không đặt = tự phát hiện; có đặt = chỉ nguồn được liệt kê', () => {
    expect(parseSources({})).toEqual({ auto: true, ids: [] });
    expect(parseSources({ ARENA_SOURCES: 'claude' })).toEqual({ auto: false, ids: [] });
    expect(parseSources({ ARENA_SOURCES: 'claude, Fake' })).toEqual({ auto: false, ids: ['fake'] });
    const mk = (id: string, found: boolean): SourceFactory => ({ id, detect: () => found, create: () => Object.assign(new FakeSource(), { id }) as Source });
    const ids = (env: Record<string, string>, fs_: SourceFactory[]) => pickSources(env, fs_).map((s) => s.id);
    expect(ids({}, [mk('a', true), mk('b', false)])).toEqual(['a']);
    expect(ids({ ARENA_SOURCES: 'b' }, [mk('a', true), mk('b', false)])).toEqual(['b']);
    expect(ids({ ARENA_SOURCES: 'claude' }, [mk('a', true)])).toEqual([]);
    expect(pickSources({ ARENA_SOURCES: 'x' }, [{ id: 'x', detect: () => true, create: () => { throw new Error('lỗi'); } }])).toEqual([]);
  });
  it('thư mục nguồn cục bộ không có thì không sao', async () => {
    expect(await loadSources(tmpDir(), {})).toEqual([]);
  });
  it('Backend truyền nguồn vào Arena', () => {
    const d = tmpDir(), src = new FakeSource();
    const b = new Backend({ root: d, sources: [src], env: { ARENA_TRANSCRIPT_DIR: path.join(d, 'tr'), ARENA_STATE_FILE: path.join(d, 'st', 'state.json'), ARENA_CLAUDE_DIR: path.join(d, 'cl') } });
    expect(b.start()).toBe(true); expect(src.started).toBe(1); expect(JSON.stringify(b.snapshot())).toContain('"id":"fake"'); b.stop(); expect(src.stopped).toBe(1);
  });
  it('sự kiện trực tiếp: agent "fake:<tên>" vào game; snapshot có thông tin nguồn; offset được lưu', () => {
    const { a, src, tick } = setup(); const evs: GameEvent[] = []; a.onEvents((x) => evs.push(...x));
    const t = BASE + 61_000;
    src.push(t, { k: 'prompt', session: SID, ts: t });
    src.push(t, { k: 'agentStart', session: SID, agent: 'agent-1', agentType: 'fake:tester', ts: t }, 0.2);
    src.push(t + 500, usage(t + 500, 'agent-1'));
    src.push(t + 600, usage(t + 600, null));
    src.push(t + 700, { k: 'sessionGone', session: SID }, 0, 'fake:none');
    tick(5000); a.poll();
    expect(evs.some((x) => x.t === 'summon' && JSON.stringify(x).includes('fake:tester'))).toBe(true);
    expect(evs.some((x) => x.t === 'damage')).toBe(true);
    const snap = a.snapshot(); expect(snap.t === 'snapshot' && snap.sources).toEqual([{ id: 'fake', label: 'Fake', sessionPrefix: 'fk', online: true }]);
    a.stop();
    const offs = JSON.parse(fs.readFileSync(path.join(path.dirname((a as unknown as { opts: { stateFile: string } }).opts.stateFile), 'state.json'), 'utf8')).offsets as Record<string, number>;
    expect(offs['fake:s1']).toBeGreaterThan(0); expect(Object.keys(offs).some((k) => k.endsWith(':none'))).toBe(false);
  });
  it('offset đã lưu được nạp lại cho nguồn khi khởi động', () => {
    const d = tmpDir(), st = path.join(d, 'state.json'); let now = BASE + 60_000;
    const mk = (src: Source) => new Arena({ autoStart: true, dir: tmpDir(), stateFile: st, now: () => now, claudeDir: tmpDir(), sources: [src] });
    const s1 = new FakeSource(), a1 = mk(s1); a1.init(); s1.push(BASE + 61_000, { k: 'prompt', session: SID, ts: BASE + 61_000 }); now += 5000; a1.poll(); a1.stop();
    const s2 = new FakeSource(), a2 = mk(s2); a2.init(); expect(s2.loaded['fake:s1']).toBe(BASE + 61_000); a2.stop();
  });
  it('nguồn ngoại tuyến hiện trong snapshot, game không sập', () => {
    const { a, src, tick } = setup(); src.st = 'offline'; tick(5000); a.poll();
    const snap = a.snapshot(); expect(snap.t === 'snapshot' && snap.sources?.[0].online).toBe(false); a.stop();
  });
  it('việc trước mốc bắt đầu không tính; bỏ lỡ lúc game đóng: chiếu lại == tua nhanh', () => {
    const run = (mode: 'replay' | 'skip') => {
      const { a, src, tick, clock } = setup();
      src.push(BASE - 5000, usage(BASE - 5000, null, 99999));
      for (let i = 0; i < 40; i++) { src.push(BASE + 100_000 + i * 20_000, { k: 'prompt', session: SID, ts: BASE + 100_000 + i * 20_000 }); src.push(BASE + 105_000 + i * 20_000, usage(BASE + 105_000 + i * 20_000, null, 12000 + i * 300)); }
      tick(3_100_000 - 60_000); a.poll();
      expect(a.replaying).toBe(true);
      let n = 0, now = clock() + 1000; if (mode === 'skip') a.replayCmd('skip');
      while (a.replaying && n++ < 100000) { a.replayTick(now); now += 100; }
      const g = a.game, out = { xp: Object.fromEntries(Object.entries(g.xp).map(([k, v]) => [k, Math.round(v * 1e6) / 1e6])), boss: g.boss!.n, hp: Math.round(g.boss!.hp * 1e3) / 1e3 };
      a.stop(); return out;
    };
    const A = run('replay'), B = run('skip');
    expect(A).toEqual(B); expect(Object.values(A.xp).reduce((x, y) => x + y, 0)).toBeGreaterThan(0);
  });
});
