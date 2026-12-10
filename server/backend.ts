// Lõi phía "máy chủ" độc lập kênh truyền: dùng chung cho Electron (IPC) và chế độ dev/test (HTTP+WS loopback).
import os from 'node:os';
import path from 'node:path';
import { SERVER } from '../src/shared/config';
import type { GameEvent } from '../src/shared/types';
import { Arena } from './arena';
import { parseCmd } from './api';
import { defaultClaudeDir } from './paths';

export interface BackendOpts { root: string; env?: Record<string, string | undefined> }
const expand = (root: string, p: string) => (p.startsWith('~') ? path.join(os.homedir(), p.slice(1)) : path.resolve(root, p));

export class Backend {
  readonly arena: Arena;
  private iv: NodeJS.Timeout | null = null;
  constructor(o: BackendOpts) {
    const env = o.env ?? process.env;
    const claude = defaultClaudeDir(o.root);
    const dir = env.ARENA_TRANSCRIPT_DIR ? expand(o.root, env.ARENA_TRANSCRIPT_DIR) : path.join(claude, 'projects');
    const stateFile = expand(o.root, env.ARENA_STATE_FILE || SERVER.stateFile);
    this.arena = new Arena({ dir, stateFile, claudeDir: claude, autoStart: env.ARENA_AUTOSTART === '1' });
  }
  start() { this.arena.init(); this.iv = setInterval(() => { try { this.arena.poll(); } catch { /* giữ chạy */ } }, SERVER.pollMs); }
  stop() { if (this.iv) clearInterval(this.iv); this.iv = null; this.arena.stop(); }
  onEvents(fn: (e: GameEvent[]) => void) { this.arena.onEvents(fn); }
  snapshot() { return this.arena.snapshot(); }
  /** Thực thi một lệnh từ giao diện. Đầu vào luôn được kiểm tra; trả {ok, ...}. */
  exec(raw: unknown): { ok: boolean; error?: string; [k: string]: unknown } {
    const cmd = parseCmd(raw);
    if (!cmd) return { ok: false, error: 'lệnh không hợp lệ' };
    if (cmd.c === 'agents') return { ok: true, ...this.arena.agentsInfo() };
    if (cmd.c === 'assign') { this.arena.assign(cmd.agent, cmd.line); return { ok: true, ...this.arena.agentsInfo() }; }
    this.arena.begin(); return { ok: true, ...this.arena.agentsInfo() };
  }
}
