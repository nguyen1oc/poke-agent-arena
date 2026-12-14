// Server local: HTTP tĩnh + WebSocket. Chỉ bind 127.0.0.1; kiểm tra Host/Origin cho cả HTTP và WS.
import fs from 'node:fs';
import { tr } from './lang';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVER } from '../src/shared/config';
import { spawn } from 'node:child_process';
import { Backend } from './backend';
import { loadSources } from './sources/registry';
import { findBrowser } from './paths';
import { createArenaServer } from './http';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
let PORT = process.env.PORT === '0' ? 0 : Number(process.env.PORT) || SERVER.port; // PORT=0: cổng ngẫu nhiên (chế độ cửa sổ dự phòng)
// Chế độ dev/test: server loopback. Ứng dụng thật chạy qua Electron (electron/main.ts).
const backend = new Backend({ root: ROOT, sources: await loadSources(ROOT, process.env) });
const arena = backend.arena;
const t0 = Date.now();
if (!backend.start()) { console.error('[arena] ' + backend.lockMessage); process.exit(3); } // bản khác đang dùng file lưu: không lưu, không mở gì
console.log(tr(`[arena] đã đọc lịch sử trong ${((Date.now() - t0) / 1000).toFixed(1)}s, ${arena.stats.filesTracked} file transcript`, `[arena] history read in ${((Date.now() - t0) / 1000).toFixed(1)}s, ${arena.stats.filesTracked} transcript files`));

const { server, launchUrl } = createArenaServer({ backend, root: ROOT, dist: DIST, port: () => PORT });

const shutdown = () => { try { backend.stop(); } catch { /* vẫn thoát */ } server.close(); process.exit(0); };
// lỗi không lường trước: lưu an toàn rồi thoát (không để server treo ở trạng thái lạ)
for (const ev of ['uncaughtException', 'unhandledRejection'] as const) process.on(ev, () => { console.error(tr('[arena] lỗi không lường trước: đã lưu và thoát', '[arena] unexpected error: saved and exiting')); try { backend.stop(); } catch { /* */ } process.exit(1); });
process.on('message', (m) => { if (m === 'stop') shutdown(); }); // launcher yêu cầu dừng êm (Windows không có SIGTERM)
/** PORT=0: chọn cổng ngẫu nhiên trong 20000-59999 (Chrome chặn một số cổng thấp như 6665-6669, 6697, 10080), thử lại nếu trùng. */
function listen(tries = 0) {
  const want = process.env.PORT === '0' ? 20000 + Math.floor(Math.random() * 40000) : PORT;
  const onErr = (e: NodeJS.ErrnoException) => { if (e.code === 'EADDRINUSE' && process.env.PORT === '0' && tries < 20) listen(tries + 1); else { console.error(tr('[arena] không mở được cổng:', '[arena] cannot open the port:'), e.code); process.exit(1); } };
  server.once('error', onErr);
  server.listen(want, SERVER.host, () => { server.off('error', onErr); started(); });
}
function started() {
  PORT = (server.address() as import('node:net').AddressInfo).port;
  const url = `http://127.0.0.1:${PORT}/`;
  console.log(tr(`[arena] mở ${url}  (chỉ localhost)  |  chế độ demo: ${url}?demo=1`, `[arena] open ${url}  (localhost only)  |  demo mode: ${url}?demo=1`));
  console.log('ARENA_URL=' + url);
  server.on('error', (e: NodeJS.ErrnoException) => console.error(tr('[arena] lỗi server:', '[arena] server error:'), e.code ?? 'unknown')); // chỉ mã lỗi, không bao giờ log token
  if (process.env.ARENA_OPEN === '1') openWindow(launchUrl());
  else console.log(tr(`[arena] URL kèm mã dùng một lần (hết hạn sau 10 phút, đổi lấy cookie phiên): ${launchUrl()}`, `[arena] URL with a one-time code (expires in 10 minutes, exchanged for a session cookie): ${launchUrl()}`)); // chế độ dev/serve: người dùng mở thủ công
}
listen();

/** Cửa sổ dự phòng: trình duyệt Chromium ở chế độ --app với profile riêng trong thư mục dự án; đóng cửa sổ thì dừng server. */
function openWindow(url: string) {
  const exe = findBrowser();
  if (!exe) { console.log(tr('[arena] Không tìm thấy Chrome/Edge/Chromium. Hãy mở địa chỉ này bằng trình duyệt bất kỳ (dùng một lần, hết hạn sau 10 phút): ', '[arena] Chrome/Edge/Chromium not found. Open this address in any browser (single use, expires in 10 minutes): ') + url + tr(' ; nhấn Ctrl+C để dừng.', ' ; press Ctrl+C to stop.')); return; }
  const profile = process.env.ARENA_PROFILE_DIR ? path.resolve(process.env.ARENA_PROFILE_DIR) : path.join(ROOT, 'data', 'browser-profile'); fs.mkdirSync(profile, { recursive: true, mode: 0o700 });
  const child = spawn(exe, [`--app=${url}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--window-size=1360,840', ...(process.env.ARENA_BROWSER_ARGS ? process.env.ARENA_BROWSER_ARGS.split(' ').filter(Boolean) : [])], { stdio: 'ignore' }); // ARENA_BROWSER_ARGS: chỉ để kiểm thử
  child.on('exit', () => shutdown());
  child.on('error', () => console.log(tr('[arena] Không mở được cửa sổ trình duyệt; hãy mở địa chỉ trên thủ công.', '[arena] Could not open a browser window; open the address above manually.')));
  process.on('exit', () => { try { child.kill(); } catch { /* đã thoát */ } });
}
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
