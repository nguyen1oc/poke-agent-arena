import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_ASSIGN } from '../src/shared/config';
import { Game } from '../src/shared/game';
import type { Activity } from '../src/shared/types';
import { parseCmd } from '../server/api';
import { Arena } from '../server/arena';
import { asstLine, tmpDir, toolUse, userLine, writeMain, writeSub } from './helpers';

const ev = (o: Partial<Activity> & { k: string }) => o as Activity;
const prompt = (g: Game, ts: number) => g.ingest(ev({ k: 'prompt', session: 's', ts }), true);
const xp = (g: Game, k: string) => g.xp[k] ?? 0;

describe('gán Pokémon cho agent: XP theo cặp', () => {
  it('đổi, đổi lại: cặp cũ giữ XP, cặp mới bắt đầu từ 0, quay lại thì khôi phục', () => {
    const g = new Game(null, 0); g.setAssign('main', 'charmander');
    prompt(g, 1); prompt(g, 2);
    expect(xp(g, 'main+charmander')).toBe(2);
    g.setAssign('main', 'cyndaquil');
    prompt(g, 3);
    expect(xp(g, 'main+cyndaquil')).toBe(1); expect(xp(g, 'main+charmander')).toBe(2);
    g.setAssign('main', 'charmander');
    prompt(g, 4);
    expect(xp(g, 'main+charmander')).toBe(3); expect(xp(g, 'main+cyndaquil')).toBe(1);
  });
  it('phần 0,2 mỗi prompt chỉ vào cặp đang gán', () => {
    const g = new Game(null, 0); g.setAssign('coder', DEFAULT_ASSIGN.coder);
    prompt(g, 1);
    expect(xp(g, 'coder+chimchar')).toBeCloseTo(0.2, 6);
    g.setAssign('coder', 'totodile'); prompt(g, 2);
    expect(xp(g, 'coder+totodile')).toBeCloseTo(0.2, 6); expect(xp(g, 'coder+chimchar')).toBeCloseTo(0.2, 6);
  });
  it('main đổi ngay; subagent đã triệu hồi giữ cặp lúc triệu hồi (XP về cặp đó), subagent mới dùng cặp mới', () => {
    const g = new Game(null, 0); g.setAssign('coder', DEFAULT_ASSIGN.coder);
    const o1 = g.ingest(ev({ k: 'agentStart', session: 's', agent: 'agent-a1', agentType: 'coder', ts: 1 }), true);
    expect(o1.find((e) => e.t === 'summon' && !(e as any).main)).toMatchObject({ key: 'coder+chimchar' });
    const sw = g.setAssign('coder', 'totodile'); g.setAssign('main', 'torchic');
    expect(sw[0]).toMatchObject({ t: 'assign', agent: 'coder', line: 'totodile', key: 'coder+totodile' });
    const snap = g.snapshot() as any;
    expect(snap.creatures.find((c: any) => c.main).key).toBe('main+torchic');
    expect(snap.creatures.find((c: any) => !c.main).key).toBe('coder+chimchar');
    const before = xp(g, 'coder+chimchar');
    const d = g.ingest(ev({ k: 'usage', session: 's', agent: 'agent-a1', ts: 2, input: 0, output: 500, cacheCreate: 0, cacheRead: 0 }), true).find((e) => e.t === 'damage') as any;
    expect(d.key).toBe('coder+chimchar'); expect(xp(g, 'coder+chimchar')).toBe(before);
    g.ingest(ev({ k: 'agentEnd', session: 's', agent: 'agent-a1', ts: 2.5, completed: true }), true);
    const o2 = g.ingest(ev({ k: 'agentStart', session: 's', agent: 'agent-a2', agentType: 'coder', ts: 3 }), true);
    expect(o2.filter((e) => e.t === 'summon').map((e: any) => e.key)).toContain('coder+totodile');
    expect(xp(g, 'coder+totodile')).toBeGreaterThanOrEqual(5); // +5 khi gọi, vào cặp đang gán
  });
  it('khởi động lại giữ gán và XP; không đếm đôi', () => {
    const g = new Game(null, 0); g.setAssign('coder', DEFAULT_ASSIGN.coder); g.setAssign('main', 'charmander');
    prompt(g, 1); g.setAssign('main', 'treecko'); prompt(g, 2); g.setAssign('main', 'charmander');
    const saved = JSON.parse(JSON.stringify(g.serialize()));
    const h = new Game(saved, null);
    expect(h.assign.main).toBe('charmander'); expect(xp(h, 'main+treecko')).toBe(1); expect(xp(h, 'main+charmander')).toBe(1);
    expect(JSON.stringify(h.serialize())).toBe(JSON.stringify(g.serialize()));
    prompt(h, 1); // ts cũ nhưng startTs=0 => tính; chỉ để chắc không có XP lạ xuất hiện
    expect(Object.keys(h.xp).every((k) => k.includes('+'))).toBe(true);
  });
  it('trạng thái định dạng cũ (khóa theo vai trò) được chuyển sang cặp mặc định', () => {
    const h = new Game({ startTs: 5, xp: { main: 3, coder: 2, other: 1 }, boss: null, recentD: [], seenAgents: [] }, null);
    expect(xp(h, 'main+charmander')).toBe(3); expect(xp(h, 'coder+chimchar')).toBe(2); expect(xp(h, 'general-purpose+bulbasaur')).toBe(1);
  });
  it('chưa bấm Bắt đầu thì không tính gì; sau đó chỉ tính sự kiện từ mốc bắt đầu', () => {
    const g = new Game(null, null); g.setAssign('main', 'charmander');
    prompt(g, 10); expect(xp(g, 'main+charmander')).toBe(0); expect(g.started).toBe(false);
    g.begin(100); g.begin(999); expect(g.startTs).toBe(100);
    prompt(g, 50); expect(xp(g, 'main+charmander')).toBe(0);
    prompt(g, 150); expect(xp(g, 'main+charmander')).toBe(1);
    expect(g.boss!.promptsOnBoss).toBe(1);
  });
  it('agent mới được gán dòng chưa dùng; dòng có thể dùng chung (hết dòng trống)', () => {
    const g = new Game(null, 0);
    const out: any[] = []; const l1 = g.ensureAgent('my-agent', out);
    expect(out[0]).toMatchObject({ t: 'assign', auto: true, agent: 'my-agent' });
    const used = new Set(Object.values(g.assign)); expect(used.size).toBe(Object.keys(g.assign).length); // chưa trùng
    for (let i = 0; i < 20; i++) g.ensureAgent('a' + i);
    expect(Object.keys(g.assign).length).toBe(22); expect(l1).toBeTruthy();
  });
  it('setAssign từ chối dòng/agent không hợp lệ', () => {
    const g = new Game(null, 0);
    expect(g.setAssign('coder', 'mewtwo')).toEqual([]); expect(g.setAssign('a+b', 'torchic')).toEqual([]);
  });
});

describe('API: kiểm tra lệnh', () => {
  it('chỉ nhận lệnh đúng dạng', () => {
    expect(parseCmd({ c: 'agents' })).toEqual({ c: 'agents' });
    expect(parseCmd({ c: 'assign', agent: 'coder', line: 'torchic' })).toEqual({ c: 'assign', agent: 'coder', line: 'torchic' });
    expect(parseCmd({ c: 'assign', agent: 'coder', line: 'mewtwo' })).toBeNull();
    expect(parseCmd({ c: 'assign', agent: '../x', line: 'torchic' })).toBeNull();
    expect(parseCmd({ c: 'assign', agent: 'coder', line: 'torchic', extra: 1 })).toBeNull();
    expect(parseCmd({ c: 'assign', agent: 'coder', line: '__proto__' })).toBeNull();
    expect(parseCmd({ c: 'start', x: 1 })).toBeNull(); expect(parseCmd('start')).toBeNull(); expect(parseCmd(null)).toBeNull(); expect(parseCmd([])).toBeNull();
  });
});

describe('Arena: phát hiện agent và bắt đầu', () => {
  const mkClaude = () => {
    const claude = tmpDir(); const a = path.join(claude, 'agents'); fs.mkdirSync(a, { recursive: true });
    fs.writeFileSync(path.join(a, 'one.md'), '---\r\nname: reviewer-x\r\nmodel: sonnet\r\ndescription: SECRET-BODY\r\n---\r\nBÍ-MẬT thân file\r\n');
    fs.writeFileSync(path.join(a, 'bad.md'), '---\nname: "../../etc"\n---\nx');
    fs.writeFileSync(path.join(a, 'nofm.md'), 'không có frontmatter');
    const pl = path.join(claude, 'plugins', 'cache', 'mk', 'pl', '1.0', 'agents'); fs.mkdirSync(pl, { recursive: true });
    fs.writeFileSync(path.join(pl, 'p.md'), '---\nname: plugin-agent\nmodel: opus\n---\nbody');
    return claude;
  };
  it('đọc frontmatter name/model, loại tên xấu, không lộ thân file hay đường dẫn', () => {
    const claude = mkClaude(); const dir = tmpDir(); const st = path.join(tmpDir(), 's.json');
    // dự án có .claude/agents riêng, cwd lấy từ transcript
    const proj = tmpDir(); fs.mkdirSync(path.join(proj, '.claude', 'agents'), { recursive: true });
    fs.writeFileSync(path.join(proj, '.claude', 'agents', 'q.md'), '---\nname: proj-agent\n---\nx');
    fs.mkdirSync(path.join(dir, 'proj'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'proj', 'sess1.jsonl'), JSON.stringify({ type: 'user', cwd: proj, timestamp: new Date().toISOString(), message: { role: 'user', content: 'x' } }) + '\n');
    writeSub(dir, 'sess1', 'agent-aaaa1111', 'coder', [asstLine(Date.now(), 'm1', { output_tokens: 5 }, [toolUse('Read')])]);
    const a = new Arena({ dir, stateFile: st, claudeDir: claude }); a.init();
    const info = a.agentsInfo(); const ids = info.agents.map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(['main', 'reviewer-x', 'plugin-agent', 'proj-agent', 'coder', 'general-purpose']));
    expect(ids).not.toContain('../../etc');
    const r = info.agents.find((x) => x.id === 'reviewer-x')!; expect(r.model).toBe('sonnet'); expect(r.source).toBe('user');
    expect(info.agents.find((x) => x.id === 'coder')).toMatchObject({ used: true, collapsed: false }); expect(typeof info.agents.find((x) => x.id === 'coder')!.line).toBe('string') // subagent tự được gán ngẫu nhiên khi xuất hiện;
    expect(info.agents.find((x) => x.id === 'general-purpose')).toMatchObject({ used: false, collapsed: true });
    const dump = JSON.stringify(info);
    expect(dump).not.toMatch(/SECRET-BODY|BÍ-MẬT/); expect(dump).not.toContain(claude); expect(dump).not.toContain(proj);
    expect(info.started).toBe(false);
    a.stop();
  });
  it('Bắt đầu đặt mốc, lưu vào state; trước đó prompt không tính XP; agent lạ khi chạy tự được thêm', () => {
    const dir = tmpDir(); const st = path.join(tmpDir(), 's.json'); let clock = Date.now();
    const a = new Arena({ dir, stateFile: st, claudeDir: tmpDir(), now: () => clock }); a.init(); a.game.setAssign('main', 'charmander');
    const t0 = clock;
    writeMain(dir, 'bbbbbbbb-2222', [userLine(t0 + 1, 'typed')]); clock += 1000; a.poll();
    expect(a.game.xp['main+charmander'] ?? 0).toBe(0);
    a.begin(); expect(a.game.started).toBe(true);
    writeMain(dir, 'bbbbbbbb-2222', [userLine(clock + 5, 'typed')], true); clock += 1000; a.poll();
    expect(a.game.xp['main+charmander']).toBe(1);
    writeSub(dir, 'bbbbbbbb-2222', 'agent-eeee5555', 'brand-new-agent', [asstLine(clock + 6, 'z1', { output_tokens: 10 }, [toolUse('Read')])]);
    for (let i = 0; i < 6; i++) { clock += 1000; a.poll(); }
    clock += 31000; a.poll(); // quá hạn chọn -> tự chọn và giữ làm gán
    expect(a.agentsInfo().agents.find((x) => x.id === 'brand-new-agent')?.line).toBeTruthy();
    a.assign('main', 'torchic'); a.stop();
    const j = JSON.parse(fs.readFileSync(st, 'utf8')); expect(j.game.assign.main).toBe('torchic'); expect(j.game.startTs).not.toBeNull();
    const b = new Arena({ dir, stateFile: st, claudeDir: tmpDir(), now: () => clock }); b.init();
    expect(b.game.assign.main).toBe('torchic'); expect(b.game.started).toBe(true); expect(b.game.xp['main+charmander']).toBe(1);
    b.stop();
  });
});
