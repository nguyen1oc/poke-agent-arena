import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PICK, XP } from '../src/shared/config';
import { Game } from '../src/shared/game';
import type { Activity } from '../src/shared/types';
import { Arena } from '../server/arena';
import { acquireLock, loadState, saveState, _resetBakClock } from '../server/statefile';
import { staticPath } from '../server/static';
import { asstLine, tmpDir, userLine, writeMain } from './helpers';

const ev = (o: Partial<Activity> & { k: string }) => o as Activity;
const BASE = Date.parse('2026-01-01T00:00:00Z');
const goodGame = () => new Game(null, 0).serialize();
const body = (extra: any = {}) => ({ version: 1, game: { ...goodGame(), ...extra }, offsets: {} });
const files = (d: string) => fs.readdirSync(d).sort();
const rename = (a: string, b: string) => fs.renameSync(a, b);

describe('1. file state: hỏng/mới hơn/sao lưu', () => {
  it('JSON hỏng: dời sang corrupt, không xóa, thông báo tiếng Việt', () => {
    const d = tmpDir(), f = path.join(d, 'state.json'); fs.writeFileSync(f, '{oops');
    const r = loadState(f, 123);
    expect(r.state).toBeNull(); expect(r.notice?.[0].code).toBe('corrupt'); expect(r.readOnly).toBe(false);
    expect(files(d)).toEqual(['state.corrupt-123.json']); expect(fs.readFileSync(path.join(d, 'state.corrupt-123.json'), 'utf8')).toBe('{oops');
  });
  it('hỏng + có .bak hợp lệ: khôi phục từ .bak', () => {
    const d = tmpDir(), f = path.join(d, 'state.json');
    fs.writeFileSync(f + '.bak', JSON.stringify(body({ xp: { 'coder+treecko': 50 } }))); fs.writeFileSync(f, 'rác');
    const r = loadState(f, 5); expect(r.state?.game.xp['coder+treecko']).toBe(50); expect(r.notice?.some((n) => n.code === 'restored')).toBe(true);
  });
  it('phiên bản mới hơn: không đụng, không ghi (readOnly)', () => {
    const d = tmpDir(), f = path.join(d, 'state.json'); const txt = JSON.stringify({ version: 9, game: {}, offsets: {} }); fs.writeFileSync(f, txt);
    const r = loadState(f); expect(r.readOnly).toBe(true); expect(r.notice?.[0].code).toBe('newer');
    expect(files(d)).toEqual(['state.json']);
    const a = new Arena({ autoStart: true, dir: path.join(d, 'none'), stateFile: f }); a.init(); a.save(true); a.stop();
    expect(fs.readFileSync(f, 'utf8')).toBe(txt);
  });
  it('kiểm tra nội dung: hp NaN/âm, xp âm, gán sai bị loại', () => {
    const bad = [
      body({ boss: { n: 1, hp: 'x', hpMax: 10, promptsOnBoss: 0, elite: false, armorCracked: false } }),
      body({ boss: { n: 1, hp: 5, hpMax: 0, promptsOnBoss: 0, elite: false, armorCracked: false } }),
      body({ xp: { 'coder+treecko': -1 } }), body({ xp: { a: null } }), body({ assign: { coder: 'khongco' } }),
    ];
    for (const b of bad) { const d = tmpDir(), f = path.join(d, 'state.json'); fs.writeFileSync(f, JSON.stringify(b)); const r = loadState(f, 1); expect(r.state).toBeNull(); expect(files(d)).toContain('state.corrupt-1.json'); }
  });
  it('lưu: .bak luân phiên + file hợp lệ + không để lại .tmp', () => {
    _resetBakClock(); const d = tmpDir(), f = path.join(d, 'state.json');
    saveState(f, body() as any, rename, 1000); saveState(f, body({ xp: { 'coder+treecko': 7 } }) as any, rename, 500000);
    expect(files(d)).toEqual(['state.json', 'state.json.bak']);
    expect(loadState(f).state?.game.xp['coder+treecko']).toBe(7);
    expect(JSON.parse(fs.readFileSync(f + '.bak', 'utf8')).game.xp['coder+treecko']).toBeUndefined();
  });
});

describe('1b. thông báo tới cửa sổ', () => {
  it('state hỏng: snapshot mang notice (mã + giá trị), state sạch không có', () => {
    const d = tmpDir(), f = path.join(d, 'state.json'); fs.writeFileSync(f, '{oops');
    const a = new Arena({ autoStart: true, dir: path.join(d, 'x'), stateFile: f }); a.init();
    expect((a.snapshot() as any).notice[0].code).toBe('corrupt'); a.stop();
    const f2 = path.join(d, 'ok.json'); const b = new Arena({ autoStart: true, dir: path.join(d, 'x'), stateFile: f2 }); b.init();
    expect((b.snapshot() as any).notice).toBeUndefined(); b.stop();
  });
});

describe('2. khóa độc quyền', () => {
  it('bản thứ hai bị từ chối; khóa của tiến trình đã chết được thu hồi', () => {
    const d = tmpDir(), f = path.join(d, 'state.json');
    const a = acquireLock(f, 111, () => true); expect(a.ok).toBe(true);
    const b = acquireLock(f, 222, (p) => p === 111); expect(b.ok).toBe(false); expect(b.pid).toBe(111);
    const c = acquireLock(f, 333, () => false); expect(c.ok).toBe(true); // 111 đã chết
    c.release(); expect(fs.existsSync(f + '.lock')).toBe(false);
  });
  it('Arena thứ hai không lưu gì vào state', () => {
    const d = tmpDir(), f = path.join(d, 'state.json');
    const a = new Arena({ autoStart: true, dir: path.join(d, 'x'), stateFile: f }); expect(a.acquire().ok).toBe(true); a.init(); a.save(true);
    const before = fs.readFileSync(f, 'utf8');
    const lock = acquireLock(f, 999999, () => false); // giả: tiến trình khác coi như chết -> thu hồi được
    lock.release();
    a.stop(); expect(fs.existsSync(f + '.lock')).toBe(false); expect(fs.readFileSync(f, 'utf8')).toBe(before);
  });
});

describe('3. đường dẫn tĩnh', () => {
  it('NUL / mã hóa hỏng bị từ chối, không ném lỗi', () => {
    const dist = path.resolve('/x/dist');
    expect(staticPath(dist, '/%00')).toBe(400); expect(staticPath(dist, '/%E0%A4%A')).toBe(400); expect(staticPath(dist, '/..%2f..%2fetc/passwd')).toBe(403);
    expect(staticPath(dist, '/')).toBe(path.join(dist, 'index.html'));
  });
  it('server thật: GET /%00 trả 400 và vẫn sống', async () => {
    const { spawn } = await import('node:child_process'); const d = tmpDir();
    const ch = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], { env: { ...process.env, PORT: '0', ARENA_STATE_FILE: path.join(d, 's.json'), ARENA_TRANSCRIPT_DIR: path.join(d, 't') }, stdio: ['ignore', 'pipe', 'ignore'] });
    try {
      const url: string = await new Promise((res, rej) => { let b = ''; ch.stdout!.on('data', (c) => { b += c; const m = /ARENA_URL=(\S+)/.exec(b); if (m) res(m[1]); }); setTimeout(() => rej(new Error('timeout')), 20000); });
      const port = new URL(url).port;
      const get = (p: string) => new Promise<number>((res, rej) => { http.get({ host: '127.0.0.1', port, path: p }, (r) => { r.resume(); res(r.statusCode!); }).on('error', rej); });
      expect(await get('/%00')).toBe(400); expect(await get('/%zz')).toBe(400); expect(await get('/nope')).toBe(404); expect(await get('/')).toBeLessThan(500);
    } finally { ch.kill('SIGTERM'); }
  }, 30000);
});

describe('6/7. XP giữ khi chờ chọn; hạn theo từng con', () => {
  const mk = () => { const g = new Game(null, 0); let now = 1000; g.clock = () => now; return { g, at: (t: number) => { now = t; return g.tick(now); }, now: () => now }; };
  const st = (g: Game, n: number) => g.ingest(ev({ k: 'agentStart', session: 's', agent: 'a' + n, agentType: 'coder', ts: 10 + n }), true);
  const en = (g: Game, n: number) => g.ingest(ev({ k: 'agentEnd', session: 's', agent: 'a' + n, ts: 20 + n, completed: true }), true);
  it('6: đóng game khi đang chờ: XP giữ được lưu và cộng đúng một lần khi chọn', () => {
    const { g } = mk(); st(g, 1);
    const saved = JSON.parse(JSON.stringify(g.serialize())); expect(saved.heldXp.coder).toBe(XP.perSubagentInvocation);
    const g2 = new Game(saved, 0); g2.clock = () => 5000;
    g2.setAssign('coder', 'treecko'); expect(g2.xp['coder+treecko']).toBe(XP.perSubagentInvocation);
    g2.setAssign('coder', 'treecko'); expect(g2.xp['coder+treecko']).toBe(XP.perSubagentInvocation);
    expect(g2.serialize().heldXp).toEqual({});
  });
  it('7: một con xong sớm không tự chọn thay cho con cùng loại còn trong hạn', () => {
    const { g, at, now } = mk(); st(g, 1); at(now() + 10000); st(g, 2);
    const r = en(g, 1); expect(r.some((e) => e.t === 'resolve')).toBe(false); expect(g.hasPending('coder')).toBe(true);
    expect(at(now() + PICK.autoMs - 1000).some((e) => e.t === 'resolve')).toBe(false); // con 2 mới tới 20 s trước? vẫn chưa hết hạn
    expect(at(now() + 2000).some((e) => e.t === 'resolve')).toBe(true);
  });
  it('7: con cuối cùng của loại rời sân thì tự chọn', () => {
    const { g } = mk(); st(g, 1); expect(en(g, 1).some((e) => e.t === 'resolve')).toBe(true);
  });
});

describe('8/9. transcript bị cắt, khởi động lại giữa message', () => {
  const dmg = (a: Arena) => { const b = a.game.serialize().boss; return b ? b.hpMax - b.hp : 0; };
  const mkA = (d: string, f: string) => new Arena({ autoStart: true, dir: d, stateFile: f, now: () => BASE });
  it('8: file bị cắt ngắn không bị đếm lại từ đầu', () => {
    const d = tmpDir(), f = path.join(d, 's.json'), dir = path.join(d, 't');
    writeMain(dir, 'aaaaaaaa-1', [userLine(BASE + 1, 'typed'), asstLine(BASE + 2, 'm1', { output_tokens: 1000 }), asstLine(BASE + 3, 'm2', { output_tokens: 1000 })]);
    const a = mkA(dir, f); a.init(); a.poll();
    const total = () => dmg(a); const t0 = total();
    writeMain(dir, 'aaaaaaaa-1', [userLine(BASE + 1, 'typed')]); // ngắn hơn
    a.poll(); a.poll(); expect(total()).toBe(t0);
    writeMain(dir, 'aaaaaaaa-1', [asstLine(BASE + 9, 'm9', { output_tokens: 1000 })], true); a.poll(); expect(total()).toBeGreaterThan(t0); a.stop();
  });
  it('9: khởi động lại giữa message stream không đếm trùng phần đã tính', () => {
    const d = tmpDir(), f = path.join(d, 's.json'), dir = path.join(d, 't');
    writeMain(dir, 'aaaaaaaa-2', [userLine(BASE + 1, 'typed'), asstLine(BASE + 2, 'ms', { output_tokens: 400 })]);
    const a = mkA(dir, f); a.init(); a.poll();
    const t0 = dmg(a); a.stop();
    writeMain(dir, 'aaaaaaaa-2', [asstLine(BASE + 3, 'ms', { output_tokens: 500 })], true); // cùng id, tăng thêm 100
    const b = mkA(dir, f); b.init(); b.poll();
    const t1 = dmg(b); b.stop();
    expect(t1 - t0).toBeGreaterThan(0); expect(t1 - t0).toBeLessThan(t0); // chỉ phần tăng thêm (100), không phải 500 đầy đủ
  });
});

describe('14. subagent chưa gán: XP chờ theo loại, không gán "other"', () => {
  it('bắt kịp lịch sử: XP giữ theo loại và cộng vào lựa chọn sau; usage lạ không tạo gán other', () => {
    const g = new Game({ ...goodGame(), startTs: 0 } as any, 0);
    g.ingest(ev({ k: 'agentStart', session: 's', agent: 'z1', agentType: 'coder', ts: 5 }), false);
    expect(Object.keys(g.xp).filter((k) => k.startsWith('coder+'))).toEqual([]); expect(g.heldXp.coder).toBe(XP.perSubagentInvocation);
    g.ingest(ev({ k: 'usage', session: 's', agent: 'ghost', ts: 6, input: 0, output: 100, cacheCreate: 0, cacheRead: 0 }), true);
    expect(g.assign.other).toBeUndefined();
    g.setAssign('coder', 'chimchar'); expect(g.xp['coder+chimchar']).toBe(XP.perSubagentInvocation);
  });
});
