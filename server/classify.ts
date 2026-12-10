// Phân loại thô tool -> nhóm. Lệnh Bash chỉ được đọc để phân loại rồi bị bỏ; không bao giờ được chuyển tiếp hay log.
import { TOOLS } from '../src/shared/config';
import type { ToolCat } from '../src/shared/types';

const NEUTRAL = new Set(['cd', 'pushd', 'popd', 'export', 'set', 'unset', ':']);

function segmentReadOnly(seg: string): boolean {
  let s = seg.trim();
  if (!s) return true;
  s = s.replace(/^(?:[A-Za-z_][A-Za-z0-9_]*=\S*\s+)+/, ''); // tiền tố ENV=val
  s = s.replace(/^[({!\s]+/, '');
  if (!s) return true;
  const first = s.split(/\s+/)[0];
  if (NEUTRAL.has(first)) return true;
  if (first === 'find' && /\s-(delete|exec|execdir|fprint|ok)\b/.test(s)) return false;
  if (first === 'sort' && /\s-o\b/.test(s)) return false;
  for (const entry of TOOLS.bashReadOnly) {
    if (entry.includes(' ') ? s === entry || s.startsWith(entry + ' ') : first === entry) return true;
  }
  return false;
}

export function classifyBash(cmd: string): ToolCat {
  if (typeof cmd !== 'string') return 'bash_run';
  if (cmd.includes('<<')) return 'bash_run';
  // bỏ các chuyển hướng vô hại, nếu còn '>' thì là ghi file
  const stripped = cmd.replace(/\d?>&\d/g, '').replace(/\d?>\s*\/dev\/null/g, '');
  if (stripped.includes('>')) return 'bash_run';
  if (/\$\(|`/.test(stripped) && !/^\s*(echo|printf)\b/.test(stripped)) return 'bash_run';
  const segs = stripped.split(/&&|\|\||;|\||\n/);
  return segs.every(segmentReadOnly) ? 'bash_read' : 'bash_run';
}

export function classifyTool(name: string, input: unknown): ToolCat | null {
  if (TOOLS.ignore.includes(name)) return null;
  if (TOOLS.agentTools.includes(name)) return 'agent';
  if (name === 'Bash' || name === 'bash') {
    const c = (input as { command?: unknown } | null)?.command;
    return classifyBash(typeof c === 'string' ? c : '');
  }
  if (TOOLS.tier1.includes(name)) return 'read';
  if (TOOLS.tier2.includes(name)) return 'edit';
  if (name.startsWith('mcp__')) return TOOLS.mcpTier === 1 ? 'read' : 'edit';
  return 'other';
}
