// Đường dẫn và nhận diện file, độc lập hệ điều hành (nhận path module để test bằng path.win32 / path.posix).
import fs from 'node:fs';
import os from 'node:os';
import nodePath from 'node:path';

type PathMod = typeof nodePath.posix;

/** Thư mục dữ liệu Claude: ARENA_CLAUDE_DIR > arena.config.json{claudeDir} > CLAUDE_CONFIG_DIR > <home>/.claude. */
export function resolveClaudeDir(env: Record<string, string | undefined>, home: string, pm: PathMod = nodePath, fileCfg?: string | null): string {
  const pick = env.ARENA_CLAUDE_DIR || fileCfg || env.CLAUDE_CONFIG_DIR;
  if (pick) return pm.normalize(pick.startsWith('~') ? pm.join(home, pick.slice(1)) : pick);
  return pm.join(home, '.claude');
}
export function readFileSetting(projectRoot: string): string | null {
  try {
    const j = JSON.parse(fs.readFileSync(nodePath.join(projectRoot, 'arena.config.json'), 'utf8'));
    return j && typeof j.claudeDir === 'string' && j.claudeDir.length < 400 ? j.claudeDir : null;
  } catch { return null; }
}
export const defaultClaudeDir = (projectRoot: string, env: Record<string, string | undefined> = process.env) => resolveClaudeDir(env, os.homedir(), nodePath, readFileSetting(projectRoot));

/** Khóa so sánh đường dẫn: Windows không phân biệt hoa thường và dùng cả \ lẫn /. */
export function fileKey(p: string, platform: string = process.platform): string {
  return platform === 'win32' ? p.replace(/\//g, '\\').toLowerCase() : p;
}
/** Đường dẫn mạng/WSL: theo dõi file không tin cậy, chỉ dùng polling (mặc định đã là polling). */
export const isNetworkPath = (p: string) => /^(\\\\|\/\/)(wsl\$|wsl\.localhost)[\\/]/i.test(p) || /^(\\\\|\/\/)[^\\/]+[\\/]/.test(p);

/** Từ đường dẫn tương đối dưới thư mục projects: <dự án>/<session>.jsonl hoặc <dự án>/<session>/subagents/agent-x.jsonl. */
export function classifyRel(rel: string, pm: PathMod = nodePath): { session: string; agent: string | null } | null {
  const parts = rel.split(pm.sep === '\\' ? /[\\/]/ : /\//).filter(Boolean);
  if (parts.length === 2 && /^[\w.-]+\.jsonl$/.test(parts[1])) return { session: parts[1].slice(0, -6), agent: null };
  if (parts.length === 4 && parts[2] === 'subagents' && /^agent-[\w-]+\.jsonl$/.test(parts[3])) return { session: parts[1], agent: parts[3].slice(0, -6) };
  return null;
}

/** Trình duyệt (Chrome/Edge/Chromium) để mở cửa sổ --app khi không dùng Electron. */
export function browserCandidates(platform: string, env: Record<string, string | undefined>): string[] {
  if (platform === 'win32') {
    const pf = [env['ProgramFiles'], env['ProgramFiles(x86)'], env['LOCALAPPDATA']].filter(Boolean) as string[];
    const out: string[] = [];
    for (const base of pf) for (const rel of ['Google\\Chrome\\Application\\chrome.exe', 'Microsoft\\Edge\\Application\\msedge.exe', 'Chromium\\Application\\chrome.exe']) out.push(nodePath.win32.join(base, rel));
    return out;
  }
  if (platform === 'darwin') return ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'];
  return ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge', '/snap/bin/chromium'];
}
export function findBrowser(platform = process.platform, env = process.env): string | null {
  for (const c of browserCandidates(platform, env)) { try { if (fs.existsSync(c)) return c; } catch { /* bỏ */ } }
  return null;
}
