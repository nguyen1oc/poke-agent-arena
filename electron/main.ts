// Ứng dụng desktop (Electron): theo dõi transcript + lưu state ở tiến trình chính, cửa sổ nhận dữ liệu giới hạn qua IPC.
// Không mở cổng mạng. Đóng cửa sổ hoặc Ctrl+C là dừng hết.
import { app, BrowserWindow, dialog, ipcMain, net, protocol, session } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Backend } from '../server/backend';
import { loadSources } from '../server/sources/registry';
import { staticPath } from '../server/static';
import { musicDir, userMusicRoute } from '../server/usermusic';

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const ORIGIN = 'app://arena';
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.woff': 'font/woff',
};

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

let win: BrowserWindow | null = null;
let backend: Backend | null = null;

function serveFile(url: string): Response {
  const um = /^\/user-music\/([a-z]{1,8})$/.exec(new URL(url).pathname);
  if (um) { const r = userMusicRoute(musicDir(ROOT), um[1]); if (r) return new Response(typeof r.body === 'string' ? r.body : new Uint8Array(r.body), { status: r.status, headers: { 'Content-Type': r.type, 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff' } }); }
  const file = staticPath(DIST, new URL(url).pathname);
  if (file === 400) return new Response('bad request', { status: 400 });
  if (file === 403) return new Response('forbidden', { status: 403 });
  let data: Buffer; try { data = fs.readFileSync(file); } catch { return new Response('not found', { status: 404 }); }
  return new Response(new Uint8Array(data), { status: 200, headers: { 'Content-Type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream', 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff' } });
}

function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 820, minWidth: 900, minHeight: 600, backgroundColor: '#070a1c', title: 'Poke Agent Arena', autoHideMenuBar: true, icon: path.join(__dirname, '..', 'electron', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true,
      spellcheck: false, devTools: false, webviewTag: false, allowRunningInsecureContent: false, experimentalFeatures: false,
    },
  });
  win.removeMenu();
  const wc = win.webContents;
  wc.on('will-navigate', (e) => e.preventDefault());           // không cho điều hướng đi đâu
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));         // không mở cửa sổ mới
  wc.on('will-attach-webview', (e) => e.preventDefault());
  void win.loadURL(ORIGIN + '/index.html');
  win.on('closed', () => { win = null; });
}

const lock = app.requestSingleInstanceLock();
if (!lock) { app.quit(); }
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(async () => {
    // chặn mọi yêu cầu ngoài app:// (không có nội dung từ xa), mọi quyền đều bị từ chối
    session.defaultSession.setPermissionRequestHandler((_w, _p, cb) => cb(false));
    session.defaultSession.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(app|data|blob):/i.test(d.url) }));
    protocol.handle('app', (req) => (new URL(req.url).host === 'arena' ? serveFile(req.url) : new Response('forbidden', { status: 403 })));
    void net; void pathToFileURL;

    backend = new Backend({ root: ROOT, sources: await loadSources(ROOT, process.env) });
    if (!backend.start()) { // bản khác đang dùng file lưu: báo bằng tiếng Việt, thoát, không lưu, không mở cửa sổ
      dialog.showErrorBox('Poke Agent Arena', backend.lockMessage); backend = null; app.exit(3); return;
    }
    const trusted = (e: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent) => !!e.senderFrame && e.senderFrame.url.startsWith(ORIGIN + '/');
    ipcMain.handle('arena:cmd', (e, raw) => (trusted(e) ? backend!.exec(raw) : { ok: false, error: 'untrusted sender' }));
    ipcMain.on('arena:ready', (e) => { if (trusted(e) && win) { win.webContents.send('arena:status', true); win.webContents.send('arena:events', [backend!.snapshot()]); } });
    backend.onEvents((evs) => { if (win && !win.isDestroyed()) win.webContents.send('arena:events', evs); });
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => { backend?.stop(); backend = null; });
  for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, () => app.quit());
  for (const ev of ['uncaughtException', 'unhandledRejection'] as const) process.on(ev, () => { try { backend?.stop(); } catch { /* */ } app.exit(1); });
}
