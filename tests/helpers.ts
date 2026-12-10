import fs from 'node:fs';
import path from 'node:path';

const TMP_ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '.test-tmp');
export const tmpDir = () => { fs.mkdirSync(TMP_ROOT, { recursive: true }); return fs.mkdtempSync(path.join(TMP_ROOT, 'arena-test-')); };
export const iso = (ms: number) => new Date(ms).toISOString();

export const userLine = (ts: number, source: string | undefined, content: unknown = 'x') =>
  JSON.stringify({ type: 'user', timestamp: iso(ts), isSidechain: false, ...(source ? { promptSource: source } : {}), message: { role: 'user', content } });
export const asstLine = (ts: number, id: string, usage: Partial<Record<'input_tokens' | 'output_tokens' | 'cache_creation_input_tokens' | 'cache_read_input_tokens', number>>, blocks: unknown[] = [{ type: 'text', text: 'x' }], stop: string | null = null) =>
  JSON.stringify({ type: 'assistant', timestamp: iso(ts), message: { id, role: 'assistant', model: 'm', stop_reason: stop, content: blocks, usage: { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, ...usage } } });
export const toolUse = (name: string, input: unknown = {}) => ({ type: 'tool_use', id: 't', name, input });
export const turnEnd = (ts: number) => JSON.stringify({ type: 'system', subtype: 'turn_duration', timestamp: iso(ts), durationMs: 1 });
export const toolErr = (ts: number) => JSON.stringify({ type: 'user', timestamp: iso(ts), message: { role: 'user', content: [{ type: 'tool_result', is_error: true, content: 'x' }] } });

/** Dựng thư mục transcript giả: <dir>/proj/<session>.jsonl + subagents */
export function writeMain(dir: string, session: string, lines: string[], append = false) {
  const d = path.join(dir, 'proj'); fs.mkdirSync(d, { recursive: true });
  const f = path.join(d, session + '.jsonl');
  (append ? fs.appendFileSync : fs.writeFileSync)(f, lines.map((l) => l + '\n').join(''));
}
export function writeSub(dir: string, session: string, agent: string, agentType: string | null, lines: string[], append = false) {
  const d = path.join(dir, 'proj', session, 'subagents'); fs.mkdirSync(d, { recursive: true });
  if (agentType) fs.writeFileSync(path.join(d, agent + '.meta.json'), JSON.stringify({ agentType, finished: false }));
  (append ? fs.appendFileSync : fs.writeFileSync)(path.join(d, agent + '.jsonl'), lines.map((l) => l + '\n').join(''));
}
