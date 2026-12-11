// Lệnh từ giao diện (HTTP dev hoặc IPC Electron): kiểm tra đầu vào chặt, không phụ thuộc kênh truyền.
import { isLine, REPLAY } from '../src/shared/config';

export type Cmd = { c: 'agents' } | { c: 'assign'; agent: string; line: string } | { c: 'choose'; agent: string; line: string } | { c: 'start' } | { c: 'replay'; op: 'skip' | 'speed'; v?: number };
const AGENT_RE = /^[A-Za-z0-9][A-Za-z0-9 ._:-]{0,59}$/;

/** Trả null nếu không hợp lệ. Chỉ nhận đúng các trường đã biết. */
export function parseCmd(x: unknown): Cmd | null {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const o = x as Record<string, unknown>;
  if (o.c === 'agents' && Object.keys(o).length === 1) return { c: 'agents' };
  if (o.c === 'start' && Object.keys(o).length === 1) return { c: 'start' };
  if (o.c === 'replay' && o.op === 'skip' && Object.keys(o).length === 2) return { c: 'replay', op: 'skip' };
  if (o.c === 'replay' && o.op === 'speed' && Object.keys(o).length === 3 && typeof o.v === 'number' && (REPLAY.speeds as number[]).includes(o.v)) return { c: 'replay', op: 'speed', v: o.v };
  if ((o.c === 'assign' || o.c === 'choose') && Object.keys(o).length === 3 && typeof o.agent === 'string' && typeof o.line === 'string') {
    if (!AGENT_RE.test(o.agent) || !isLine(o.line)) return null;
    return { c: o.c, agent: o.agent, line: o.line };
  }
  return null;
}
