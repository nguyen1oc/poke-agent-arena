// Parse từng dòng transcript (JSON) -> Activity. Chỉ trích ID, loại, số token, thời gian.
// Parse phòng thủ: bất kỳ trường thiếu/sai kiểu đều bị bỏ qua, không ném lỗi.
import { SERVER } from '../src/shared/config';
import type { Activity } from '../src/shared/types';
import { classifyTool } from './classify';

export interface FileCtx {
  session: string;
  agent: string | null;          // null = transcript main
  usageSeen: Map<string, { i: number; o: number; cc: number; cr: number }>;
}
export interface ParseResult { events: Activity[]; subEndTurn: boolean }

const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : 0);
const isObj = (x: unknown): x is Record<string, any> => typeof x === 'object' && x !== null;

export function parseTs(x: unknown): number | null {
  if (typeof x !== 'string') return null;
  const t = Date.parse(x);
  return Number.isFinite(t) ? t : null;
}

export function parseLine(line: string, ctx: FileCtx, fallbackTs: number): ParseResult {
  const res: ParseResult = { events: [], subEndTurn: false };
  let o: unknown;
  try { o = JSON.parse(line); } catch { return res; }
  if (!isObj(o)) return res;
  const ts = parseTs(o.timestamp) ?? fallbackTs;
  const { session, agent } = ctx;
  const sub = agent !== null;

  if (o.type === 'assistant' && isObj(o.message)) {
    const m = o.message;
    if (o.isApiErrorMessage === true) { res.events.push({ k: 'apiError', session, ts }); return res; }
    if (m.model === '<synthetic>') return res;
    if (isObj(m.usage) && typeof m.id === 'string') {
      const u = m.usage;
      const cur = { i: num(u.input_tokens), o: num(u.output_tokens), cc: num(u.cache_creation_input_tokens), cr: num(u.cache_read_input_tokens) };
      const prev = ctx.usageSeen.get(m.id) ?? { i: 0, o: 0, cc: 0, cr: 0 };
      // cùng message.id lặp trên nhiều dòng: chỉ tính phần tăng thêm
      const d = { i: Math.max(0, cur.i - prev.i), o: Math.max(0, cur.o - prev.o), cc: Math.max(0, cur.cc - prev.cc), cr: Math.max(0, cur.cr - prev.cr) };
      ctx.usageSeen.delete(m.id); // đưa lên cuối (mới nhất) để chỉ lưu vài message gần nhất
      ctx.usageSeen.set(m.id, { i: Math.max(prev.i, cur.i), o: Math.max(prev.o, cur.o), cc: Math.max(prev.cc, cur.cc), cr: Math.max(prev.cr, cur.cr) });
      if (ctx.usageSeen.size > 5000) ctx.usageSeen.delete(ctx.usageSeen.keys().next().value!);
      if (d.i || d.o || d.cc || d.cr) res.events.push({ k: 'usage', session, agent, ts, input: d.i, output: d.o, cacheCreate: d.cc, cacheRead: d.cr, totInput: Math.max(prev.i, cur.i), totOutput: Math.max(prev.o, cur.o), totCacheCreate: Math.max(prev.cc, cur.cc) });
    }
    if (Array.isArray(m.content)) {
      for (const b of m.content) {
        if (isObj(b) && b.type === 'tool_use' && typeof b.name === 'string') {
          const cat = classifyTool(b.name, b.input);
          if (cat) res.events.push({ k: 'tool', session, agent, ts, cat });
        }
      }
    }
    if (sub && m.stop_reason === 'end_turn') res.subEndTurn = true;
    return res;
  }

  if (o.type === 'user' && isObj(o.message)) {
    const c = o.message.content;
    if (Array.isArray(c) && c.some((b) => isObj(b) && b.type === 'tool_result' && b.is_error === true)) {
      res.events.push({ k: 'toolError', session, agent, ts });
      return res;
    }
    if (!sub && o.isSidechain !== true && o.isMeta !== true && typeof o.promptSource === 'string'
        && SERVER.countPromptSources.includes(o.promptSource)) {
      const typedContent = typeof c === 'string' || (Array.isArray(c) && c.some((b) => isObj(b) && b.type === 'text'));
      if (typedContent) res.events.push({ k: 'prompt', session, ts });
    }
    return res;
  }

  if (o.type === 'system' && o.subtype === 'turn_duration' && !sub) {
    res.events.push({ k: 'turnEnd', session, ts });
  }
  return res;
}
