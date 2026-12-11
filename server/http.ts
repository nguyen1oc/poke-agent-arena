// HTTP + WebSocket loopback của chế độ dev/cửa sổ dự phòng. Tách khỏi index.ts để kiểm thử được.
// Bảo vệ: chỉ 127.0.0.1, kiểm tra Host/Origin/Sec-Fetch-Site, token mỗi lần chạy (cookie HttpOnly SameSite=Strict
// đổi từ URL dùng một lần), tiêu đề bảo mật trên mọi phản hồi, và mọi lỗi kết nối chỉ làm rớt đúng kết nối đó.
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import type { GameEvent } from '../src/shared/types';
import type { Backend } from './backend';
import { safeRead, staticPath } from './static';
import { musicDir, userMusicRoute } from './usermusic';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8', '.woff2': 'font/woff2',
};
export const COOKIE = 'arena_s';
const MAX_WS = 8, ONCE_TTL_MS = 10 * 60 * 1000;

const digest = (s: string) => crypto.createHash('sha256').update(s).digest();
/** So sánh thời gian hằng (băm trước để độ dài không lộ ra). */
export const sameSecret = (a: string, b: string) => crypto.timingSafeEqual(digest(a), digest(b));
export const newSecret = () => crypto.randomBytes(32).toString('base64url');

export interface ArenaServerOpts { backend: Backend; root: string; dist: string; port: () => number; sessionToken?: string; onceToken?: string }
export function createArenaServer(o: ArenaServerOpts) {
  const session = o.sessionToken ?? newSecret();
  let once: { code: string; until: number } | null = { code: o.onceToken ?? newSecret(), until: Date.now() + ONCE_TTL_MS };
  const PORT = o.port;
  const hostOk = (h: string | undefined) => !!h && (h.toLowerCase() === `127.0.0.1:${PORT()}` || h.toLowerCase() === `localhost:${PORT()}`);
  const originOk = (v: string | undefined, required: boolean) => (v === undefined ? !required : v.toLowerCase() === `http://127.0.0.1:${PORT()}` || v.toLowerCase() === `http://localhost:${PORT()}`);
  /** Trình duyệt tự gắn Sec-Fetch-Site: chỉ nhận cùng nguồn hoặc điều hướng trực tiếp (none); cross-site/same-site bị từ chối. */
  const fetchSiteOk = (v: string | string[] | undefined) => v === undefined || v === 'same-origin' || v === 'none';
  const cookieOf = (h: string | undefined) => { for (const part of (h ?? '').split(';')) { const i = part.indexOf('='); if (i > 0 && part.slice(0, i).trim() === COOKIE) return part.slice(i + 1).trim(); } return ''; };
  const authed = (h: string | undefined) => { const c = cookieOf(h); return c.length > 0 && c.length < 200 && sameSecret(c, session); };
  const headers = (): Record<string, string> => ({
    'Content-Security-Policy': `default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws://127.0.0.1:${PORT()} ws://localhost:${PORT()}; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
    'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin', 'Cross-Origin-Opener-Policy': 'same-origin',
    'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'Cache-Control': 'no-store',
  });

  const server = http.createServer((req, res) => {
    for (const [k, v] of Object.entries(headers())) res.setHeader(k, v); // mọi phản hồi, kể cả lỗi
    res.on('error', () => { /* client đã đi */ }); req.on('error', () => res.destroy());
    if (!hostOk(req.headers.host) || !originOk(req.headers.origin, false) || !fetchSiteOk(req.headers['sec-fetch-site'])) { res.writeHead(403).end('forbidden'); return; }
    const url = req.url ?? '/';
    if (req.method === 'GET' && /^\/\?(?:.*&)?k=/.test(url)) { // URL dùng một lần của cửa sổ: đổi lấy cookie phiên rồi chuyển về trang chính
      const u = new URL(url, 'http://x'); const code = u.searchParams.get('k') ?? '';
      if (once && Date.now() < once.until && code.length < 200 && sameSecret(code, once.code)) {
        once = null; u.searchParams.delete('k'); const rest = u.searchParams.toString();
        res.writeHead(303, { 'Set-Cookie': `${COOKIE}=${session}; HttpOnly; SameSite=Strict; Path=/`, Location: '/' + (rest ? '?' + rest : '') }).end(); return;
      }
      res.writeHead(403).end('forbidden'); return;
    }
    if (req.method === 'POST' && url === '/api/cmd') { // lệnh: Origin hợp lệ + token + JSON nhỏ
      if (!originOk(req.headers.origin, true) || !authed(req.headers.cookie) || !/^application\/json/i.test(req.headers['content-type'] ?? '')) { res.writeHead(403).end('forbidden'); return; }
      let size = 0; const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => { size += c.length; if (size > 512) { res.writeHead(413).end(); req.destroy(); } else chunks.push(c); });
      req.on('end', () => {
        if (res.writableEnded) return;
        let body: unknown = null; try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { /* không hợp lệ */ }
        const r = o.backend.exec(body); res.writeHead(r.ok ? 200 : 400, { 'Content-Type': 'application/json' }).end(JSON.stringify(r));
      });
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    const um = /^\/user-music\/([a-z]{1,8})(?:\?.*)?$/.exec(url);
    if (um) {
      if (!authed(req.headers.cookie)) { res.writeHead(403).end('forbidden'); return; }
      const r = userMusicRoute(musicDir(o.root), um[1]);
      if (r) { res.writeHead(r.status, { 'Content-Type': r.type, 'Cache-Control': 'no-cache' }).end(req.method === 'HEAD' ? undefined : r.body); return; }
    }
    const file = staticPath(o.dist, url);
    if (file === 400) { res.writeHead(400).end(); return; }
    if (file === 403) { res.writeHead(403).end('forbidden'); return; }
    safeRead(file, (data) => {
      if (!data) { res.writeHead(404).end('not found'); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' }).end(req.method === 'HEAD' ? undefined : data);
    });
  });
  // lỗi của một kết nối chỉ làm rớt kết nối đó, không bao giờ làm chết server
  server.on('clientError', (_e, socket: Duplex) => { try { if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); else socket.destroy(); } catch { socket.destroy(); } });
  server.on('connection', (s) => s.on('error', () => s.destroy()));

  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  wss.on('error', () => { /* không để lỗi của WebSocketServer thành uncaughtException */ });
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => socket.destroy());
    if (req.url !== '/ws' || !hostOk(req.headers.host) || !originOk(req.headers.origin, true) || !fetchSiteOk(req.headers['sec-fetch-site']) || !authed(req.headers.cookie) || wss.clients.size >= MAX_WS) {
      try { socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); } catch { /* bỏ */ } socket.destroy(); return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      ws.on('error', () => ws.terminate()); // ví dụ gói > 1 KB: ws phát 'error' rồi đóng; chỉ kết nối này bị bỏ
      ws.on('message', () => { /* không nhận lệnh từ trình duyệt */ });
      try { ws.send(JSON.stringify(o.backend.arena.snapshot())); } catch { ws.terminate(); }
    });
  });
  const broadcast = (evs: GameEvent[]) => {
    const msg = JSON.stringify(evs);
    for (const c of wss.clients as Set<WebSocket>) if (c.readyState === 1) { try { c.send(msg, (err) => { if (err) c.terminate(); }); } catch { c.terminate(); } }
  };
  o.backend.arena.onEvents(broadcast);
  /** URL dùng một lần cho cửa sổ ứng dụng (đổi lấy cookie phiên; hết hạn sau 10 phút). */
  const launchUrl = () => `http://127.0.0.1:${PORT()}/?k=${once?.code ?? ''}`;
  return { server, wss, launchUrl, sessionToken: session };
}
