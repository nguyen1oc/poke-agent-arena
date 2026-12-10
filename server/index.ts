// Server local: HTTP tĩnh + WebSocket. Chỉ bind 127.0.0.1; kiểm tra Host/Origin cho cả HTTP và WS.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import { SERVER } from '../src/shared/config';
import type { GameEvent } from '../src/shared/types';
import { spawn } from 'node:child_process';
import { Backend } from './backend';
import { findBrowser } from './paths';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
let PORT = process.env.PORT === '0' ? 0 : Number(process.env.PORT) || SERVER.port; // PORT=0: cổng ngẫu nhiên (chế độ cửa sổ dự phòng)
const hostOk = (h: string | undefined) => !!h && (h.toLowerCase() === `127.0.0.1:${PORT}` || h.toLowerCase() === `localhost:${PORT}`);
const originOk = (o: string | undefined, required: boolean) => (o === undefined ? !required : o.toLowerCase() === `http://127.0.0.1:${PORT}` || o.toLowerCase() === `http://localhost:${PORT}`);

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8', '.woff2': 'font/woff2',
};

// Chế độ dev/test: server loopback. Ứng dụng thật chạy qua Electron (electron/main.ts).
const backend = new Backend({ root: ROOT });
const arena = backend.arena;
const t0 = Date.now();
backend.start();
console.log(`[arena] đã đọc lịch sử trong ${((Date.now() - t0) / 1000).toFixed(1)}s, ${arena.stats.filesTracked} file transcript`);

const server = http.createServer((req, res) => {
  if (!hostOk(req.headers.host) || !originOk(req.headers.origin, false)) { res.writeHead(403).end('forbidden'); return; }
  if (req.method === 'POST' && req.url === '/api/cmd') { // lệnh từ giao diện: bắt buộc Origin hợp lệ + JSON + nhỏ
    if (!originOk(req.headers.origin, true) || !/^application\/json/i.test(req.headers['content-type'] ?? '')) { res.writeHead(403).end('forbidden'); return; }
    let size = 0; const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => { size += c.length; if (size > 512) { res.writeHead(413).end(); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      let body: unknown = null; try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { /* không hợp lệ */ }
      const r = backend.exec(body); res.writeHead(r.ok ? 200 : 400, { 'Content-Type': 'application/json' }).end(JSON.stringify(r));
    });
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
  let p: string;
  try { p = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(DIST, p));
  if (!file.startsWith(DIST + path.sep)) { res.writeHead(403).end('forbidden'); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws://127.0.0.1:" + PORT + ' ws://localhost:' + PORT,
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
});

const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
server.on('upgrade', (req, socket, head) => {
  if (req.url !== '/ws' || !hostOk(req.headers.host) || !originOk(req.headers.origin, true)) {
    socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); socket.destroy(); return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => {
    ws.send(JSON.stringify(arena.snapshot()));
    ws.on('message', () => { /* không nhận lệnh từ trình duyệt */ });
  });
});
const broadcast = (evs: GameEvent[]) => {
  const msg = JSON.stringify(evs);
  for (const c of wss.clients as Set<WebSocket>) if (c.readyState === 1) c.send(msg);
};
arena.onEvents(broadcast);

const shutdown = () => { backend.stop(); server.close(); process.exit(0); };
/** PORT=0: chọn cổng ngẫu nhiên trong 20000-59999 (Chrome chặn một số cổng thấp như 6665-6669, 6697, 10080), thử lại nếu trùng. */
function listen(tries = 0) {
  const want = process.env.PORT === '0' ? 20000 + Math.floor(Math.random() * 40000) : PORT;
  const onErr = (e: NodeJS.ErrnoException) => { if (e.code === 'EADDRINUSE' && process.env.PORT === '0' && tries < 20) listen(tries + 1); else { console.error('[arena] không mở được cổng:', e.code); process.exit(1); } };
  server.once('error', onErr);
  server.listen(want, SERVER.host, () => { server.off('error', onErr); started(); });
}
function started() {
  PORT = (server.address() as import('node:net').AddressInfo).port;
  const url = `http://127.0.0.1:${PORT}/`;
  console.log(`[arena] mở ${url}  (chỉ localhost)  |  chế độ demo: ${url}?demo=1`);
  console.log('ARENA_URL=' + url);
  if (process.env.ARENA_OPEN === '1') openWindow(url);
}
listen();

/** Cửa sổ dự phòng: trình duyệt Chromium ở chế độ --app với profile riêng trong thư mục dự án; đóng cửa sổ thì dừng server. */
function openWindow(url: string) {
  const exe = findBrowser();
  if (!exe) { console.log('[arena] Không tìm thấy Chrome/Edge/Chromium. Hãy mở địa chỉ trên bằng trình duyệt bất kỳ; nhấn Ctrl+C để dừng.'); return; }
  const profile = path.join(ROOT, 'data', 'browser-profile'); fs.mkdirSync(profile, { recursive: true });
  const child = spawn(exe, [`--app=${url}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--window-size=1360,840', ...(process.env.ARENA_BROWSER_ARGS ? process.env.ARENA_BROWSER_ARGS.split(' ').filter(Boolean) : [])], { stdio: 'ignore' }); // ARENA_BROWSER_ARGS: chỉ để kiểm thử
  child.on('exit', () => shutdown());
  child.on('error', () => console.log('[arena] Không mở được cửa sổ trình duyệt; hãy mở địa chỉ trên thủ công.'));
  process.on('exit', () => { try { child.kill(); } catch { /* đã thoát */ } });
}
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
