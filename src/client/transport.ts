// Kênh truyền tới backend: IPC (Electron, qua preload) hoặc WebSocket+HTTP (dev/test loopback). Demo có kênh riêng trong RAM.
import type { GameEvent } from '../shared/types';

export interface AgentInfo { id: string; label: string; source: string; model: string | null; used: boolean; line: string | null; collapsed: boolean }
export interface AgentsReply { ok: boolean; started: boolean; agents: AgentInfo[]; error?: string }
export interface Transport {
  kind: 'ipc' | 'ws' | 'demo';
  cmd(c: { c: 'agents' } | { c: 'start' } | { c: 'assign'; agent: string; line: string } | { c: 'choose'; agent: string; line: string } | { c: 'replay'; op: 'skip' } | { c: 'replay'; op: 'speed'; v: number }): Promise<AgentsReply>;
}
interface Bridge { cmd(c: unknown): Promise<AgentsReply>; onEvents(cb: (e: GameEvent[]) => void): void; onStatus(cb: (on: boolean) => void): void; ready(): void }

export function connectBackend(onEvents: (e: GameEvent[]) => void, onStatus: (on: boolean) => void): Transport {
  const bridge = (window as unknown as { arenaBridge?: Bridge }).arenaBridge;
  if (bridge) {
    bridge.onEvents(onEvents); bridge.onStatus(onStatus); bridge.ready();
    return { kind: 'ipc', cmd: (c) => bridge.cmd(c) };
  }
  const open = () => {
    const ws = new WebSocket(`ws://${location.host}/ws`);
    ws.onopen = () => onStatus(true);
    ws.onmessage = (m) => { try { const d = JSON.parse(m.data); onEvents(Array.isArray(d) ? d : [d]); } catch { /* bỏ gói hỏng */ } };
    ws.onclose = () => { onStatus(false); setTimeout(open, 2000); };
  };
  open();
  return { kind: 'ws', cmd: async (c) => (await fetch('/api/cmd', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) })).json() };
}
