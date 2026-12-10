import { describe, expect, it } from 'vitest';
import { classifyBash, classifyTool } from '../server/classify';
import { parseLine, type FileCtx } from '../server/parser';
import { asstLine, toolErr, toolUse, turnEnd, userLine } from './helpers';

const ctx = (agent: string | null = null): FileCtx => ({ session: 'sess1234abcd', agent, usageSeen: new Map() });
const T = 1_800_000_000_000;

describe('parser: dedupe theo message.id', () => {
  it('cùng id lặp trên nhiều dòng chỉ tính 1 lần; usage tăng thì chỉ tính phần chênh', () => {
    const c = ctx();
    const a = parseLine(asstLine(T, 'm1', { input_tokens: 10, output_tokens: 5, cache_creation_input_tokens: 100 }), c, T);
    const b = parseLine(asstLine(T, 'm1', { input_tokens: 10, output_tokens: 5, cache_creation_input_tokens: 100 }, [toolUse('Read')]), c, T);
    const d = parseLine(asstLine(T, 'm1', { input_tokens: 10, output_tokens: 20, cache_creation_input_tokens: 100 }), c, T);
    const u = (r: any) => r.events.filter((e: any) => e.k === 'usage');
    expect(u(a)).toHaveLength(1);
    expect(u(b)).toHaveLength(0);
    expect(b.events.some((e) => e.k === 'tool')).toBe(true);
    expect(u(d)[0]).toMatchObject({ input: 0, output: 15, cacheCreate: 0 });
  });
  it('bỏ qua dòng hỏng / sai kiểu / synthetic', () => {
    const c = ctx();
    expect(parseLine('{"type":"assistant","message":', c, T).events).toEqual([]);
    expect(parseLine('[]', c, T).events).toEqual([]);
    expect(parseLine(JSON.stringify({ type: 'assistant', message: { id: 'x', model: '<synthetic>', usage: { output_tokens: 9 } } }), c, T).events).toEqual([]);
    expect(parseLine(JSON.stringify({ type: 'assistant', message: { id: 5, usage: 'bad' } }), c, T).events).toEqual([]);
    expect(parseLine(JSON.stringify({ type: 'assistant', message: { id: 'q', usage: { output_tokens: -4, input_tokens: 'x' } } }), c, T).events).toEqual([]);
  });
  it('lỗi API -> apiError, lỗi tool -> toolError', () => {
    expect(parseLine(JSON.stringify({ type: 'assistant', isApiErrorMessage: true, message: { id: 'e', usage: {} } }), ctx(), T).events[0].k).toBe('apiError');
    expect(parseLine(toolErr(T), ctx('agent-a1'), T).events[0]).toMatchObject({ k: 'toolError', agent: 'agent-a1' });
  });
  it('subagent end_turn được báo', () => {
    expect(parseLine(asstLine(T, 'z', { output_tokens: 1 }, [], 'end_turn'), ctx('agent-a'), T).subEndTurn).toBe(true);
    expect(parseLine(asstLine(T, 'z2', { output_tokens: 1 }, [], 'end_turn'), ctx(), T).subEndTurn).toBe(false);
  });
});

describe('parser: lọc prompt (promptSource)', () => {
  it('chỉ typed/queued tính; system, sdk, meta, thiếu, tool_result thì không', () => {
    const p = (l: string) => parseLine(l, ctx(), T).events.filter((e) => e.k === 'prompt').length;
    expect(p(userLine(T, 'typed'))).toBe(1);
    expect(p(userLine(T, 'queued'))).toBe(1);
    expect(p(userLine(T, 'system'))).toBe(0);
    expect(p(userLine(T, 'sdk'))).toBe(0);
    expect(p(userLine(T, undefined))).toBe(0);
    expect(p(JSON.stringify({ type: 'user', promptSource: 'typed', isMeta: true, message: { content: 'x' } }))).toBe(0);
    expect(p(userLine(T, 'typed', [{ type: 'tool_result', content: 'x' }]))).toBe(0);
    expect(p(userLine(T, 'typed', [{ type: 'text', text: 'x' }]))).toBe(1);
  });
  it('transcript subagent không sinh prompt', () => {
    expect(parseLine(userLine(T, 'typed'), ctx('agent-a'), T).events).toEqual([]);
  });
  it('turn_duration -> turnEnd (main)', () => { expect(parseLine(turnEnd(T), ctx(), T).events[0].k).toBe('turnEnd'); });
});

describe('phân loại tool', () => {
  it('nhóm tool', () => {
    expect(classifyTool('Read', {})).toBe('read'); expect(classifyTool('Grep', {})).toBe('read'); expect(classifyTool('WebFetch', {})).toBe('read');
    expect(classifyTool('Edit', {})).toBe('edit'); expect(classifyTool('Write', {})).toBe('edit');
    expect(classifyTool('Agent', {})).toBe('agent'); expect(classifyTool('SubagentHandback', {})).toBeNull();
  });
  it('Bash thô', () => {
    expect(classifyBash('ls -la /x')).toBe('bash_read');
    expect(classifyBash('git status && git diff | head -20')).toBe('bash_read');
    expect(classifyBash('cd /x && grep -r foo . | wc -l')).toBe('bash_read');
    expect(classifyBash('cat a 2>&1')).toBe('bash_read');
    expect(classifyBash('npm install')).toBe('bash_run');
    expect(classifyBash('echo hi > file')).toBe('bash_run');
    expect(classifyBash('cat <<EOF\nx\nEOF')).toBe('bash_run');
    expect(classifyBash('ls; rm -rf x')).toBe('bash_run');
    expect(classifyBash('find . -name x -delete')).toBe('bash_run');
    expect(classifyBash('sed -i s/a/b/ f')).toBe('bash_run');
    expect(classifyBash('FOO=1 python3 x.py')).toBe('bash_run');
  });
});
