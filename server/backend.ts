// Lõi phía "máy chủ" độc lập kênh truyền: dùng chung cho Electron (IPC) và chế độ dev/test (HTTP+WS loopback).
import { tr } from './lang';
import os from 'node:os';
import path from 'node:path';
import { REPLAY, SERVER } from '../src/shared/config';
import type { GameEvent } from '../src/shared/types';
import { Arena } from './arena';
import { parseCmd } from './api';
import { defaultClaudeDir } from './paths';
import type { Source } from './sources/types';

export interface BackendOpts { root: string; env?: Record<string, string | undefined>; /** Nguồn công việc thêm vào (ngoài Claude Code), thường từ loadSources(). */ sources?: Source[] }
const expand = (root: string, p: string) => (p.startsWith('~') ? path.join(os.homedir(), p.slice(1)) : path.resolve(root, p));

export class Backend {
  readonly arena: Arena;
  private iv: NodeJS.Timeout | null = null;
  private iv2: NodeJS.Timeout | null = null;
  private iv3: NodeJS.Timeout | null = null;
  constructor(o: BackendOpts) {
    const env = o.env ?? process.env;
    const claude = defaultClaudeDir(o.root, env);
    const dir = env.ARENA_TRANSCRIPT_DIR ? expand(o.root, env.ARENA_TRANSCRIPT_DIR) : path.join(claude, 'projects');
    const stateFile = expand(o.root, env.ARENA_STATE_FILE || SERVER.stateFile);
    this.arena = new Arena({ sources: o.sources ?? [], dir, stateFile, claudeDir: claude, autoStart: env.ARENA_AUTOSTART === '1', replay: env.ARENA_REPLAY !== '0' });
  }
  lockMessage = '';
  /** false = bản khác đang chạy trên cùng file lưu (không đọc, không lưu, không mở gì). */
  start(): boolean {
    const l = this.arena.acquire();
    if (!l.ok) { this.lockMessage = tr('Poke Agent Arena đang chạy ở một cửa sổ khác', 'Poke Agent Arena is already running in another window') + (l.pid ? ` (pid ${l.pid})` : '') + tr(' trên cùng file lưu. Hãy dùng cửa sổ đó (hoặc đóng nó) rồi chạy lại. Bản này thoát mà không lưu gì.', ' on the same save file. Use that window (or close it) and run again. This copy exits without saving anything.'); return false; }
    this.arena.init(); this.iv = setInterval(() => { try { this.arena.poll(); } catch { /* giữ chạy */ } }, SERVER.pollMs); this.iv2 = setInterval(() => { try { this.arena.fast(); } catch { /* giữ chạy */ } }, 250); this.iv3 = setInterval(() => { try { this.arena.replayTick(); } catch { /* giữ chạy */ } }, REPLAY.tickMs); return true;
  }
  stop() { if (this.iv) clearInterval(this.iv); this.iv = null; if (this.iv2) clearInterval(this.iv2); this.iv2 = null; if (this.iv3) clearInterval(this.iv3); this.iv3 = null; this.arena.stop(); }
  onEvents(fn: (e: GameEvent[]) => void) { this.arena.onEvents(fn); }
  snapshot() { return this.arena.snapshot(); }
  /** Thực thi một lệnh từ giao diện. Đầu vào luôn được kiểm tra; trả {ok, ...}. */
  exec(raw: unknown): { ok: boolean; error?: string; [k: string]: unknown } {
    const cmd = parseCmd(raw);
    if (!cmd) return { ok: false, error: 'invalid command' };
    if (cmd.c === 'replay') return { ok: this.arena.replayCmd(cmd.op, cmd.v), ...this.arena.agentsInfo() };
    if (cmd.c === 'agents') return { ok: true, ...this.arena.agentsInfo() };
    if (cmd.c === 'assign') { this.arena.assign(cmd.agent, cmd.line); return { ok: true, ...this.arena.agentsInfo() }; }
    if (cmd.c === 'choose') return { ok: this.arena.choose(cmd.agent, cmd.line) };
    this.arena.begin(); return { ok: true, ...this.arena.agentsInfo() };
  }
}
