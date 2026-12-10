import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseLine } from '../server/parser';
import { browserCandidates, classifyRel, fileKey, isNetworkPath, resolveClaudeDir } from '../server/paths';

describe('đường dẫn kiểu Windows và Linux', () => {
  it('thư mục Claude: ưu tiên ARENA_CLAUDE_DIR > cấu hình file > CLAUDE_CONFIG_DIR > ~/.claude', () => {
    const w = path.win32;
    expect(resolveClaudeDir({}, 'C:\\Users\\An', w)).toBe('C:\\Users\\An\\.claude');
    expect(resolveClaudeDir({ CLAUDE_CONFIG_DIR: 'D:\\cfg\\claude' }, 'C:\\Users\\An', w)).toBe('D:\\cfg\\claude');
    expect(resolveClaudeDir({ CLAUDE_CONFIG_DIR: 'D:\\a', ARENA_CLAUDE_DIR: '\\\\wsl$\\Ubuntu\\home\\an\\.claude' }, 'C:\\Users\\An', w)).toBe('\\\\wsl$\\Ubuntu\\home\\an\\.claude');
    expect(resolveClaudeDir({}, 'C:\\Users\\An', w, 'E:\\x\\.claude')).toBe('E:\\x\\.claude');
    expect(resolveClaudeDir({}, '/home/an', path.posix)).toBe('/home/an/.claude');
    expect(resolveClaudeDir({ CLAUDE_CONFIG_DIR: '~/cc' }, '/home/an', path.posix)).toBe('/home/an/cc');
    expect(path.win32.join(resolveClaudeDir({}, 'C:\\Users\\An', w), 'projects')).toBe('C:\\Users\\An\\.claude\\projects');
  });
  it('nhận diện session/subagent với dấu \\ hoặc /', () => {
    expect(classifyRel('C--proj\\abc-123.jsonl', path.win32)).toEqual({ session: 'abc-123', agent: null });
    expect(classifyRel('C--proj\\abc-123\\subagents\\agent-ff01.jsonl', path.win32)).toEqual({ session: 'abc-123', agent: 'agent-ff01' });
    expect(classifyRel('C--proj/abc-123/subagents/agent-ff01.jsonl', path.win32)).toEqual({ session: 'abc-123', agent: 'agent-ff01' });
    expect(classifyRel('-home-x/abc/subagents/agent-ff01.jsonl', path.posix)).toEqual({ session: 'abc', agent: 'agent-ff01' });
    expect(classifyRel('p\\abc\\subagents\\agent-ff01.meta.json', path.win32)).toBeNull();
    expect(classifyRel('p\\abc\\other\\x.jsonl', path.win32)).toBeNull();
  });
  it('khóa file không phân biệt hoa thường trên Windows, phân biệt trên Linux', () => {
    expect(fileKey('C:\\Users\\An\\.claude\\Projects\\A.jsonl', 'win32')).toBe(fileKey('c:/users/an/.claude/projects/a.JSONL', 'win32'));
    expect(fileKey('/a/B', 'linux')).not.toBe(fileKey('/a/b', 'linux'));
  });
  it('đường dẫn WSL/mạng được nhận ra (chỉ dùng polling)', () => {
    expect(isNetworkPath('\\\\wsl$\\Ubuntu\\home\\an\\.claude')).toBe(true);
    expect(isNetworkPath('\\\\wsl.localhost\\Ubuntu\\home\\an')).toBe(true);
    expect(isNetworkPath('C:\\Users\\An')).toBe(false); expect(isNetworkPath('/home/an')).toBe(false);
  });
  it('vị trí Chrome/Edge trên Windows', () => {
    const c = browserCandidates('win32', { ProgramFiles: 'C:\\Program Files', 'ProgramFiles(x86)': 'C:\\Program Files (x86)', LOCALAPPDATA: 'C:\\Users\\An\\AppData\\Local' });
    expect(c).toContain('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe');
    expect(c).toContain('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe');
    expect(c.every((x) => x.includes('\\'))).toBe(true);
  });
  it('dòng transcript kết thúc bằng CRLF vẫn đọc được', () => {
    const line = JSON.stringify({ type: 'user', timestamp: new Date(1000).toISOString(), promptSource: 'typed', message: { role: 'user', content: 'x' } }) + '\r';
    const r = (parseLine as any)(line, { session: 's', agent: null, usageSeen: new Map() });
    expect(JSON.stringify(r)).toContain('prompt');
  });
});
