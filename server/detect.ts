// Phát hiện agent của người dùng (CHỈ ĐỌC): frontmatter name/model của file định nghĩa agent.
// Không bao giờ trả nội dung thân file hay đường dẫn: chỉ id (name), model, nguồn.
import fs from 'node:fs';
import path from 'node:path';
import { openRegular } from './safefs';

export interface Detected { id: string; model: string | null; source: 'user' | 'plugin' | 'project' }

const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 ._:-]{0,59}$/;
const MODEL_RE = /^[A-Za-z0-9][A-Za-z0-9 ._:\[\]-]{0,39}$/;
const HEAD_BYTES = 8192, MAX_FILES = 600, MAX_DEPTH = 6;

/** Đọc frontmatter của một file .md; lỗi/định dạng lạ thì null. Không đọc quá HEAD_BYTES. */
export function parseFrontmatter(file: string): { name: string; model: string | null } | null {
  let fd = -1;
  try {
    fd = openRegular(file); if (fd < 0) return null; const buf = Buffer.alloc(HEAD_BYTES); const n = fs.readSync(fd, buf, 0, HEAD_BYTES, 0);
    const txt = buf.subarray(0, n).toString('utf8');
    const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(txt); if (!m) return null;
    let name: string | null = null, model: string | null = null;
    for (const line of m[1].split(/\r?\n/)) {
      const kv = /^(name|model)\s*:\s*(.*)$/.exec(line); if (!kv) continue;
      const v = kv[2].trim().replace(/^["']|["']$/g, '');
      if (kv[1] === 'name') name = v; else model = v;
    }
    if (!name || !NAME_RE.test(name)) return null;
    return { name, model: model && MODEL_RE.test(model) ? model : null };
  } catch { return null; } finally { if (fd >= 0) try { fs.closeSync(fd); } catch { /* bỏ */ } }
}

function mdIn(dir: string, depth = 2): string[] {
  const out: string[] = [];
  const walk = (d: string, k: number) => {
    let ents: fs.Dirent[]; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (out.length >= MAX_FILES) return;
      const p = path.join(d, e.name);
      if (e.isFile() && e.name.endsWith('.md')) out.push(p); else if (e.isDirectory() && k < depth) walk(p, k + 1);
    }
  };
  walk(dir, 0); return out;
}
/** Thư mục tên "agents" bên trong một cây (plugin), giới hạn độ sâu và số mục duyệt. */
function agentDirs(root: string): string[] {
  const out: string[] = []; let seen = 0;
  const walk = (d: string, k: number) => {
    if (k > MAX_DEPTH || seen > 8000) return;
    let ents: fs.Dirent[]; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      seen++; if (!e.isDirectory() || e.name === 'node_modules' || e.name === '.git') continue;
      const p = path.join(d, e.name); if (e.name === 'agents') out.push(p); else walk(p, k + 1);
    }
  };
  walk(root, 0); return out;
}
/** Thư mục làm việc (cwd) của một dự án, lấy từ vài dòng đầu transcript. Chỉ dùng nội bộ, không gửi đi. */
function projectCwd(pdir: string): string | null {
  let best: { f: string; m: number } | null = null;
  try { for (const e of fs.readdirSync(pdir, { withFileTypes: true })) if (e.isFile() && e.name.endsWith('.jsonl')) { const f = path.join(pdir, e.name); const m = fs.lstatSync(f).mtimeMs; if (!best || m > best.m) best = { f, m }; } } catch { return null; }
  if (!best) return null;
  let fd = -1;
  try {
    fd = openRegular(best.f); if (fd < 0) return null; const buf = Buffer.alloc(65536); const n = fs.readSync(fd, buf, 0, buf.length, 0);
    const m = /"cwd"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(buf.subarray(0, n).toString('utf8')); if (!m) return null;
    const cwd = JSON.parse('"' + m[1] + '"'); return typeof cwd === 'string' && path.isAbsolute(cwd) ? cwd : null;
  } catch { return null; } finally { if (fd >= 0) try { fs.closeSync(fd); } catch { /* bỏ */ } }
}

export interface DetectOpts { claudeDir?: string; transcriptDir: string }
export function detectAgents(o: DetectOpts): Detected[] {
  const claude = o.claudeDir; // không có thư mục Claude được chỉ định thì không đụng tới ~/.claude (test hermetic)
  const found = new Map<string, Detected>();
  const add = (file: string, source: Detected['source']) => {
    const fm = parseFrontmatter(file); if (!fm) return;
    const cur = found.get(fm.name);
    if (!cur || (cur.source !== 'user' && source === 'user')) found.set(fm.name, { id: fm.name, model: fm.model, source });
  };
  if (claude) {
    for (const f of mdIn(path.join(claude, 'agents'))) add(f, 'user');
    for (const d of agentDirs(path.join(claude, 'plugins'))) for (const f of mdIn(d, 1)) add(f, 'plugin');
  }
  try {
    const cwds = new Set<string>(); let n = 0;
    for (const e of fs.readdirSync(o.transcriptDir, { withFileTypes: true })) {
      if (!e.isDirectory() || n++ > 300) continue;
      const cwd = projectCwd(path.join(o.transcriptDir, e.name)); if (cwd) cwds.add(cwd);
    }
    for (const cwd of cwds) for (const f of mdIn(path.join(cwd, '.claude', 'agents'))) add(f, 'project');
  } catch { /* không có thư mục transcript */ }
  return [...found.values()];
}
