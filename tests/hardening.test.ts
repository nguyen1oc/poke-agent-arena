import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { LINES, agentLabel, entryOf, isLine } from '../src/shared/config';
import { Game } from '../src/shared/game';
import type { Activity } from '../src/shared/types';
import { parseCmd } from '../server/api';
import { Arena } from '../server/arena';
import { Backend } from '../server/backend';
import { createArenaServer, COOKIE } from '../server/http';
import { openRegular, readHead } from '../server/safefs';
import { loadState, saveState, validateState } from '../server/statefile';
import { esc } from '../src/client/esc';
import { tmpDir, writeMain, userLine, asstLine } from './helpers';

const ev = (o: Partial<Activity> & { k: string }) => o as Activity;
const NAMES = ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf', 'isPrototypeOf'];

describe('tên agent trùng thuộc tính của Object.prototype', () => {
  it('nhãn, dòng và entryOf không lấy từ Object.prototype', () => {
    for (const n of NAMES) { expect(agentLabel(n)).toBe(n); expect(isLine(n)).toBe(false); }
    expect(entryOf('coder+constructor').forms[0].name).toBe(LINES.bulbasaur.forms[0].name);
    expect(parseCmd({ c: 'assign', agent: 'coder', line: 'toString' })).toBeNull();
    expect(parseCmd({ c: 'assign', agent: 'constructor', line: 'torchic' })).toEqual({ c: 'assign', agent: 'constructor', line: 'torchic' });
  });
  it('Game: assign/xp/heldXp an toàn, không làm ô nhiễm prototype, lưu rồi nạp lại', () => {
    const g = new Game(null, 0);
    for (const [i, n] of NAMES.entries()) {
      const out = g.ingest(ev({ k: 'agentStart', session: 's', agent: 'agent-' + i, agentType: n, ts: 1 + i }), true);
      expect(Array.isArray(out)).toBe(true);
      g.setAssign(n, 'torchic'); expect(g.assign[n]).toBe('torchic');
      g.ingest(ev({ k: 'prompt', session: 's', ts: 100 + i }), true);
    }
    expect(Object.hasOwn(g.assign, '__proto__')).toBe(true);
    expect(({} as any).torchic).toBeUndefined(); expect(({} as any).polluted).toBeUndefined();
    const s = JSON.parse(JSON.stringify(g.serialize()));
    const g2 = new Game(s, 0);
    for (const n of NAMES) expect(g2.assign[n]).toBe('torchic');
    expect(typeof g2.snapshot()).toBe('object');
  });
  it('nạp state: bỏ khóa rác như "constructor+function ..." và dòng không tồn tại', () => {
    const base = new Game(null, 0).serialize();
    const s: any = { ...base, xp: { 'main+charmander': 5, 'constructor+function Object() { [native code] }': 3, 'x+toString': 2, 'y+hasOwnProperty': 1, 'coder+chimchar': 4 }, assign: { main: 'charmander', coder: 'constructor', other: 'chimchar' }, heldXp: { constructor: 2 } };
    const g = new Game(s, 0);
    // XP đang giữ của loại 'constructor' được chuyển vào Pokémon tự gán (khóa là cặp thường, không đụng prototype)
    expect(Object.keys(g.xp).filter((k) => !k.startsWith('constructor+')).sort()).toEqual(['coder+chimchar', 'main+charmander']);
    expect(Object.keys(g.xp).filter((k) => k.startsWith('constructor+'))).toHaveLength(1); expect(g.xp['constructor+' + g.assign.constructor]).toBe(2);
    expect(g.assign.coder).toBeUndefined(); expect(g.assign.other).toBe('chimchar');
    expect(validateState({ version: 1, game: { ...base, assign: { coder: 'constructor' } }, offsets: {} })).toMatch(/badAssign/);
  });
  it('tên agent được thoát HTML ở giao diện', () => {
    expect(esc('<img src=x onerror=alert(1)>"\'&')).toBe('&lt;img src=x onerror=alert(1)&gt;&quot;&#39;&amp;');
  });
});

describe('server loopback: lỗi kết nối, tiêu đề, token', () => {
  let dir = '', port = 0, srv: ReturnType<typeof createArenaServer>, backend: Backend; const SESSION = 'sess-secret-for-test', ONCE = 'once-secret-for-test';
  beforeAll(async () => {
    dir = tmpDir(); fs.mkdirSync(path.join(dir, 'dist')); fs.writeFileSync(path.join(dir, 'dist', 'index.html'), '<!doctype html><title>t</title>');
    backend = new Backend({ root: dir, env: { ARENA_TRANSCRIPT_DIR: path.join(dir, 'tr'), ARENA_STATE_FILE: path.join(dir, 'st', 'state.json'), ARENA_CLAUDE_DIR: path.join(dir, 'claude') } });
    backend.arena.init();
    srv = createArenaServer({ backend, root: dir, dist: path.join(dir, 'dist'), port: () => port, sessionToken: SESSION, onceToken: ONCE });
    await new Promise<void>((r) => srv.server.listen(0, '127.0.0.1', r)); port = (srv.server.address() as net.AddressInfo).port;
  });
  afterAll(() => { for (const c of srv.wss.clients) c.terminate(); srv.server.close(); backend.stop(); });

  const req = (p: string, o: { method?: string; headers?: Record<string, string>; body?: string } = {}) => new Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }>((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, path: p, method: o.method ?? 'GET', headers: { Host: `127.0.0.1:${port}`, ...o.headers } }, (res) => { let b = ''; res.on('data', (c) => (b += c)); res.on('end', () => resolve({ status: res.statusCode!, headers: res.headers, body: b })); });
    r.on('error', reject); r.end(o.body);
  });
  const auth = { Cookie: `${COOKIE}=${SESSION}` };
  const origin = () => `http://127.0.0.1:${port}`;
  const openWs = (headers: Record<string, string>) => new Promise<WebSocket>((resolve, reject) => { const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { Origin: origin(), ...headers } }); ws.on('open', () => resolve(ws)); ws.on('error', reject); ws.on('unexpected-response', (_q, res) => reject(new Error('HTTP ' + res.statusCode))); });

  it('tin nhắn WebSocket 5000 byte: chỉ kết nối đó bị đóng, server vẫn chạy', async () => {
    const ws = await openWs(auth);
    const closed = new Promise<number>((r) => ws.on('close', (c) => r(c)));
    ws.on('error', () => { /* phía client */ });
    ws.send(Buffer.alloc(5000, 65));
    expect(await closed).toBe(1009);
    expect((await req('/')).status).toBe(200);
    const ws2 = await openWs(auth); ws2.close();
  });
  it('socket thô gửi rác / request hỏng không làm server chết', async () => {
    await new Promise<void>((r) => { const s = net.connect(port, '127.0.0.1', () => { s.write('GARBAGE\r\n\r\n'); }); s.on('data', () => {}); s.on('close', () => r()); s.on('error', () => r()); });
    await new Promise<void>((r) => { const s = net.connect(port, '127.0.0.1', () => { s.write('GET /ws HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n'); s.destroy(); r(); }); s.on('error', () => r()); });
    expect((await req('/')).status).toBe(200);
  });
  it('tiêu đề bảo mật trên mọi phản hồi (200, 404, 403)', async () => {
    for (const r of [await req('/'), await req('/nope.js'), await req('/', { headers: { Host: 'evil.example' } })]) {
      const csp = String(r.headers['content-security-policy']);
      expect(csp).toContain("frame-ancestors 'none'"); expect(csp).toContain("base-uri 'none'"); expect(csp).toContain("form-action 'none'");
      expect(r.headers['cross-origin-resource-policy']).toBe('same-origin'); expect(r.headers['x-content-type-options']).toBe('nosniff');
    }
    expect((await req('/')).status).toBe(200); expect((await req('/nope.js')).status).toBe(404);
  });
  it('Sec-Fetch-Site cross-site / same-site bị từ chối; same-origin và none được nhận', async () => {
    expect((await req('/', { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status).toBe(403);
    expect((await req('/', { headers: { 'Sec-Fetch-Site': 'same-site' } })).status).toBe(403);
    expect((await req('/', { headers: { 'Sec-Fetch-Site': 'same-origin' } })).status).toBe(200);
    expect((await req('/', { headers: { 'Sec-Fetch-Site': 'none' } })).status).toBe(200);
    await expect(openWs({ ...auth, 'Sec-Fetch-Site': 'cross-site' })).rejects.toThrow(/403/);
  });
  it('không token: WS, /api/cmd và /user-music bị từ chối; sai token cũng vậy', async () => {
    const cmd = (h: Record<string, string>) => req('/api/cmd', { method: 'POST', headers: { Origin: origin(), 'Content-Type': 'application/json', ...h }, body: '{"c":"agents"}' });
    expect((await cmd({})).status).toBe(403); expect((await cmd({ Cookie: `${COOKIE}=wrong` })).status).toBe(403);
    expect((await cmd(auth)).status).toBe(200);
    expect((await req('/user-music/list')).status).toBe(403); expect((await req('/user-music/list', { headers: auth })).status).toBe(200);
    await expect(openWs({})).rejects.toThrow(/403/); await expect(openWs({ Cookie: `${COOKIE}=wrong` })).rejects.toThrow(/403/);
  });
  it('URL dùng một lần đổi lấy cookie HttpOnly SameSite=Strict, chỉ một lần', async () => {
    expect((await req('/?k=wrong')).status).toBe(403);
    const r = await req(`/?k=${ONCE}&demo=1`);
    expect(r.status).toBe(303); expect(r.headers.location).toBe('/?demo=1');
    const c = String(r.headers['set-cookie']); expect(c).toContain('HttpOnly'); expect(c).toContain('SameSite=Strict'); expect(c).toContain(`${COOKIE}=${SESSION}`);
    expect((await req(`/?k=${ONCE}`)).status).toBe(403);
  });
});

describe('file: quyền, symlink, FIFO, meta giới hạn', () => {
  it.skipIf(process.platform === 'win32')('thư mục mới 0700, state/lock mới 0600, state có sẵn giữ nguyên quyền', () => {
    const d = tmpDir(), f = path.join(d, 'sub', 'state.json');
    const a = new Arena({ autoStart: true, dir: path.join(d, 'none'), stateFile: f, claudeDir: tmpDir() }); expect(a.acquire().ok).toBe(true); a.init(); a.save(true);
    expect(fs.statSync(path.join(d, 'sub')).mode & 0o777).toBe(0o700); expect(fs.statSync(f).mode & 0o777).toBe(0o600); expect(fs.statSync(f + '.lock').mode & 0o777).toBe(0o600);
    a.stop();
    fs.chmodSync(f, 0o640); a.init(); a.save(true); expect(fs.statSync(f).mode & 0o777).toBe(0o640);
  });
  it.skipIf(process.platform === 'win32')('file tạm là symlink: không ghi theo liên kết', () => {
    const d = tmpDir(), f = path.join(d, 's.json'), victim = path.join(d, 'victim.txt'); fs.writeFileSync(victim, 'keep');
    fs.symlinkSync(victim, f + '.tmp');
    saveState(f, { version: 1, game: new Game(null, 0).serialize(), offsets: {} }, (x, y) => fs.renameSync(x, y));
    expect(fs.readFileSync(victim, 'utf8')).toBe('keep'); expect(loadState(f).state).not.toBeNull();
  });
  it.skipIf(process.platform === 'win32')('transcript: symlink và FIFO bị bỏ qua, meta quá lớn bị cắt', () => {
    const dir = tmpDir(), st = path.join(tmpDir(), 's.json'); const now = Date.now();
    writeMain(dir, 'aaaaaaaa-1111', [userLine(now, undefined), asstLine(now, 'm1', { output_tokens: 5 })]);
    const real = path.join(dir, 'proj', 'aaaaaaaa-1111.jsonl');
    fs.symlinkSync(real, path.join(dir, 'proj', 'link-2222.jsonl'));
    const fifo = path.join(dir, 'proj', 'fifo-3333.jsonl'); try { execFileSync('mkfifo', [fifo]); } catch { /* không có mkfifo */ }
    const sd = path.join(dir, 'proj', 'aaaaaaaa-1111', 'subagents'); fs.mkdirSync(sd, { recursive: true });
    fs.symlinkSync(real, path.join(sd, 'agent-sym1.jsonl'));
    const a = new Arena({ autoStart: true, dir, stateFile: st, claudeDir: tmpDir() }); a.init();
    expect(a.stats.filesTracked).toBe(1);
    const big = path.join(tmpDir(), 'm.json'); fs.writeFileSync(big, 'x'.repeat(100000));
    expect(readHead(big, 4096)!.length).toBe(4096);
    expect(openRegular(path.join(dir, 'proj', 'link-2222.jsonl'))).toBe(-1);
    if (fs.existsSync(fifo)) expect(openRegular(fifo)).toBe(-1);
  });
});

describe('hermetic: không đọc ~/.claude thật', () => {
  it('HOME trỏ vào thư mục tạm; Backend dùng ARENA_CLAUDE_DIR được truyền vào', () => {
    expect(os.homedir()).toContain('.test-tmp');
    const claude = tmpDir(); fs.mkdirSync(path.join(claude, 'agents')); fs.writeFileSync(path.join(claude, 'agents', 'x.md'), '---\nname: only-in-env-dir\n---\nx');
    const b = new Backend({ root: tmpDir(), env: { ARENA_CLAUDE_DIR: claude, ARENA_TRANSCRIPT_DIR: tmpDir(), ARENA_STATE_FILE: path.join(tmpDir(), 's.json') } }); b.arena.init();
    expect(b.arena.agentsInfo().agents.some((a) => a.id === 'only-in-env-dir')).toBe(true);
    // thư mục agents trong HOME giả cũng không được đọc khi Arena không có claudeDir
    fs.mkdirSync(path.join(os.homedir(), '.claude', 'agents'), { recursive: true }); fs.writeFileSync(path.join(os.homedir(), '.claude', 'agents', 'h.md'), '---\nname: from-home\n---\nx');
    const a = new Arena({ autoStart: true, dir: tmpDir(), stateFile: path.join(tmpDir(), 's2.json') }); a.init();
    expect(a.agentsInfo().agents.some((x) => x.id === 'from-home')).toBe(false);
  });
});

describe('CREDITS: id Discord -> tên, Markdown an toàn, SHA ghim', () => {
  it('parse credit_names, đổi id, id lạ -> xem credits.txt, làm sạch Markdown', async () => {
    // @ts-ignore: script .mjs không có kiểu
    const m = await import('../scripts/spritecollab.mjs');
    const names = m.parseCreditNames('Name\tDiscord\tContact\nAudino\t<@!117780585635643396>\thttps://x\nEvil [x](http://e)\t<@222222222222222222>\t-\nbad line\n');
    expect(names.get('117780585635643396')).toBe('Audino');
    const a = m.authorsOf('t\t<@!117780585635643396>\tx\nt\t<@!999999999999999999>\tx\nt\tCHUNSOFT\tx\n', names);
    expect(a).toEqual({ names: ['Audino', 'CHUNSOFT'], unknown: true });
    expect(m.mdSafe('Evil [x](http://e) <b>*hi*</b>‮\n')).not.toMatch(/(^|[^\\])[\[\]()<>*]/);
    expect(m.SPRITECOLLAB_SHA).toMatch(/^[0-9a-f]{40}$/); expect(m.RAW).toContain(m.SPRITECOLLAB_SHA);
    expect(fs.readFileSync(path.join(m.ROOT, 'CREDITS.md'), 'utf8')).not.toMatch(/<@!?\d+>/);
    for (const f of ['fetch-sprites', 'fetch-portraits']) expect(fs.readFileSync(path.join(m.ROOT, 'scripts', f + '.mjs'), 'utf8')).not.toContain('/master/');
  });
});
