// Trình khởi chạy dùng chung cho Linux/Windows: kiểm tra Node, cài thư viện, tải sprite, build nếu cần, rồi mở game.
// Ưu tiên cửa sổ Electron; nếu sandbox của Electron bị chặn (thường gặp trên Linux không có quyền) thì dùng
// server loopback cổng ngẫu nhiên + cửa sổ Chrome/Edge --app riêng. Đóng cửa sổ hoặc Ctrl+C là dừng hết.
import { spawn, spawnSync } from 'node:child_process';
import { tr } from './lang.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';
const say = (m) => console.log('[poke-arena] ' + m);
const fail = (m) => { console.error(tr('[poke-arena] LỖI: ', '[poke-arena] ERROR: ') + m); process.exit(1); };
const run = (cmd, args, opt = {}) => spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit', shell: isWin && /\.(cmd|bat)$/i.test(cmd), ...opt });
const npm = isWin ? 'npm.cmd' : 'npm';
const forceFallback = process.argv.includes('--window-fallback') || process.env.ARENA_FORCE_FALLBACK === '1';

if (Number(process.versions.node.split('.')[0]) < 22) fail(tr(`Cần Node.js 22 trở lên (đang là ${process.versions.node}). Tải tại https://nodejs.org`, `Node.js 22 or newer is required (this is ${process.versions.node}). Download it at https://nodejs.org`));

// 1. thư viện: có package-lock.json khớp package.json thì dùng `npm ci` (đúng phiên bản đã khóa), không thì `npm install`
const lockMatches = () => {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')), lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8')), root = lock.packages?.[''];
    if (!root) return false;
    const same = (a = {}, b = {}) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
    return same(pkg.dependencies, root.dependencies) && same(pkg.devDependencies, root.devDependencies);
  } catch { return false; }
};
if (!fs.existsSync(path.join(ROOT, 'node_modules', 'vite'))) {
  const useCi = lockMatches();
  say(tr(`Lần đầu chạy: đang cài thư viện (${useCi ? 'npm ci, đúng phiên bản trong package-lock.json' : 'npm install'})...`, `First run: installing dependencies (${useCi ? 'npm ci, exact versions from package-lock.json' : 'npm install'})...`));
  if (run(npm, [useCi ? 'ci' : 'install']).status !== 0) fail(`${useCi ? 'npm ci' : 'npm install'} ` + tr('thất bại. Kiểm tra kết nối mạng rồi chạy lại.', 'failed. Check your network connection and run again.'));
}
// 2. sprite và chân dung (không nằm trong kho mã nguồn)
const countDirs = (sub, file) => { try { return fs.readdirSync(path.join(ROOT, 'public', sub)).filter((d) => fs.existsSync(path.join(ROOT, 'public', sub, d, file))).length; } catch { return 0; } };
const NEED = 59;
if (countDirs('sprites', 'anim.json') < NEED || countDirs('portraits', 'Normal.png') < NEED) {
  say(tr('Thiếu sprite/chân dung Pokémon: đang tải từ PMD SpriteCollab (một lần, vài phút)...', 'Pokémon sprites/portraits are missing: downloading from PMD SpriteCollab (once, a few minutes)...'));
  const a = run(process.execPath, ['scripts/fetch-sprites.mjs']), b = run(process.execPath, ['scripts/fetch-portraits.mjs']);
  if (a.status !== 0 || b.status !== 0 || countDirs('sprites', 'anim.json') < NEED) {
    console.error(tr('[poke-arena] CẢNH BÁO: không tải đủ hình (có thể đang offline). Hãy kết nối mạng rồi chạy lại; game vẫn mở nhưng thiếu hình Pokémon.', '[poke-arena] WARNING: not all images were downloaded (maybe offline). Connect to the network and run again; the game still opens but Pokémon images are missing.'));
  }
}
// 2b. nhạc nền CC0 (không bắt buộc: offline thì game dùng nhạc 8-bit tự sinh)
if (!fs.existsSync(path.join(ROOT, 'public', 'music', 'manifest.json'))) {
  say(tr('Đang tải nhạc nền CC0 từ OpenGameArt (một lần; bỏ qua nếu offline)...', 'Downloading CC0 background music from OpenGameArt (once; skipped when offline)...'));
  run(process.execPath, ['scripts/fetch-music.mjs']);
}
// 3. build khi thiếu hoặc mã nguồn mới hơn
const newest = (dir) => { let m = 0; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else m = Math.max(m, fs.statSync(p).mtimeMs); } }; try { walk(dir); } catch { /* chưa có */ } return m; };
const mt = (f) => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } };
const srcM = Math.max(newest(path.join(ROOT, 'src')), newest(path.join(ROOT, 'server')), newest(path.join(ROOT, 'electron')), mt(path.join(ROOT, 'package.json')), mt(path.join(ROOT, 'vite.config.ts')), mt(path.join(ROOT, 'index.html')), newest(path.join(ROOT, 'public'))); // tài nguyên public (sprite tải sau lần build đầu) hoặc cấu hình vite mới hơn dist thì build lại
if (mt(path.join(ROOT, 'dist', 'index.html')) < srcM || mt(path.join(ROOT, 'dist-electron', 'main.cjs')) < srcM) {
  say(tr('Đang build giao diện...', 'Building the interface...'));
  if (run(process.execPath, [path.join('node_modules', 'vite', 'bin', 'vite.js'), 'build']).status !== 0) fail(tr('build giao diện thất bại.', 'the interface build failed.'));
  if (run(process.execPath, ['scripts/build-electron.mjs']).status !== 0) fail(tr('build Electron thất bại.', 'the Electron build failed.'));
}

let child = null;
// Dừng êm: server nhận tin 'stop' qua IPC (Windows không có SIGTERM, kill() là TerminateProcess nên không kịp lưu); Electron tự lưu khi thoát.
let stopping = false;
const stopAll = () => {
  if (stopping || !child) return; stopping = true;
  try { if (child.connected) child.send('stop'); else if (!isWin) child.kill('SIGTERM'); } catch { /* đã thoát */ }
  setTimeout(() => { try { child?.kill(); } catch { /* đã thoát */ } }, 5000).unref();
};
process.on('SIGINT', () => { stopAll(); setTimeout(() => process.exit(130), 6000).unref(); if (!child) process.exit(130); });
process.on('SIGTERM', () => { stopAll(); setTimeout(() => process.exit(143), 6000).unref(); if (!child) process.exit(143); });
process.on('exit', () => { try { child?.kill(); } catch { /* đã thoát */ } });

/** Linux: sandbox Chromium cần SUID root hoặc user namespace không bị hạn chế. Không dùng --no-sandbox, không sudo. */
function linuxSandboxBlocked(exe) {
  if (process.platform !== 'linux') return false;
  try { const st = fs.statSync(path.join(path.dirname(exe), 'chrome-sandbox')); if (st.uid === 0 && (st.mode & 0o4000)) return false; } catch { /* thiếu */ }
  const rd = (p) => { try { return fs.readFileSync(p, 'utf8').trim(); } catch { return null; } };
  if (rd('/proc/sys/kernel/unprivileged_userns_clone') === '0') return true;
  if (rd('/proc/sys/kernel/apparmor_restrict_unprivileged_userns') === '1') return true;
  if (rd('/proc/sys/user/max_user_namespaces') === '0') return true;
  return false;
}
function startFallback(reason) {
  say(tr(`Dùng chế độ cửa sổ dự phòng (${reason}): server loopback cổng ngẫu nhiên + cửa sổ Chrome/Edge riêng.`, `Using the fallback window mode (${reason}): loopback server on a random port + its own Chrome/Edge window.`));
  // chạy node trực tiếp (--import tsx) để không có tiến trình trung gian bị bỏ mồ côi
  child = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], { cwd: ROOT, stdio: ['inherit', 'inherit', 'inherit', 'ipc'], env: { ...process.env, PORT: '0', ARENA_OPEN: '1' } });
  child.on('exit', (code) => process.exit(code ?? 0));
}
function startElectron() {
  let exe = null; try { exe = fs.readFileSync(path.join(ROOT, 'node_modules', 'electron', 'path.txt'), 'utf8').trim(); exe = path.join(ROOT, 'node_modules', 'electron', 'dist', exe); } catch { /* chưa có binary */ }
  if (!exe || !fs.existsSync(exe)) {
    say(tr('Chưa có binary Electron: thử tải...', 'The Electron binary is missing: trying to download it...'));
    run(process.execPath, [path.join('node_modules', 'electron', 'install.js')]);
    try { exe = path.join(ROOT, 'node_modules', 'electron', 'dist', fs.readFileSync(path.join(ROOT, 'node_modules', 'electron', 'path.txt'), 'utf8').trim()); } catch { exe = null; }
  }
  if (!exe || !fs.existsSync(exe)) return startFallback(tr('không có Electron', 'no Electron'));
  if (linuxSandboxBlocked(exe)) return startFallback(tr('sandbox Electron bị chặn trên máy này', 'the Electron sandbox is blocked on this machine'));
  say(tr('Đang mở cửa sổ game (Electron)...', 'Opening the game window (Electron)...'));
  const t0 = Date.now(); let err = '';
  child = spawn(exe, [ROOT], { cwd: ROOT, stdio: ['ignore', 'inherit', 'pipe'] });
  child.stderr.on('data', (d) => { err += d; process.stderr.write(d); });
  child.on('exit', (code) => {
    if (code && Date.now() - t0 < 10000 && /sandbox/i.test(err)) return startFallback(tr('sandbox Electron lỗi', 'the Electron sandbox failed'));
    process.exit(code ?? 0);
  });
}
if (forceFallback) startFallback(tr('theo yêu cầu', 'as requested')); else startElectron();
