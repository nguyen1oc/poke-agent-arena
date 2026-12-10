// Theo dõi thư mục transcript (chỉ ĐỌC), đưa sự kiện vào Game, lưu state nguyên tử.
// Không log nội dung; chỉ đếm.
import fs from 'node:fs';
import path from 'node:path';
import { SERVER } from '../src/shared/config';
import { Game, type SavedGame } from '../src/shared/game';
import { BUILTIN_AGENTS, MAIN_AGENT, agentLabel } from '../src/shared/config';
import { agentKey } from '../src/shared/rules';
import { detectAgents, type Detected } from './detect';
import { fileKey } from './paths';
import type { Activity, GameEvent } from '../src/shared/types';
import { parseLine, parseTs, type FileCtx } from './parser';

interface FileState extends FileCtx {
  path: string; rel: string; main: boolean;
  offset: number; size: number; mtimeMs: number;
  started: boolean; firstSeenAt: number;
  alive: boolean; endTurnAt: number | null; lastDataAt: number;
  agentType: string | null;
}
interface SessState { lastAt: number; rested: boolean; gone: boolean }
interface StateFile { version: 1; game: SavedGame; offsets: Record<string, number> }

const MAX_CHUNK = 16 * 1024 * 1024;
const LINE_RE = /"type"\s*:\s*"(assistant|user|system)"/;

export interface ArenaOpts { dir: string; stateFile: string; now?: () => number; autoStart?: boolean; claudeDir?: string }
export interface AgentInfo { id: string; label: string; source: 'main' | 'user' | 'plugin' | 'project' | 'builtin' | 'seen'; model: string | null; used: boolean; line: string | null; collapsed: boolean }

export class Arena {
  game!: Game;
  private files = new Map<string, FileState>();
  private sess = new Map<string, SessState>();
  private offsets: Record<string, number> = {};
  private listeners: ((e: GameEvent[]) => void)[] = [];
  private timer: NodeJS.Timeout | null = null;
  private lastSave = 0;
  private cycle = 0;
  private ready = false;
  private now: () => number;
  stats = { linesParsed: 0, filesTracked: 0 };
  private detected: Detected[] = [];
  private seenTypes = new Set<string>();

  constructor(private opts: ArenaOpts) { this.now = opts.now ?? Date.now; }

  onEvents(fn: (e: GameEvent[]) => void) { this.listeners.push(fn); }
  private emit(e: GameEvent[]) { if (e.length) for (const l of this.listeners) l(e); }

  // ---------- state ----------
  private loadState(): StateFile | null {
    try {
      const j = JSON.parse(fs.readFileSync(this.opts.stateFile, 'utf8'));
      if (j && j.version === 1 && j.game && (typeof j.game.startTs === 'number' || j.game.startTs === null)) return j as StateFile;
    } catch { /* chưa có hoặc hỏng: bắt đầu mới */ }
    return null;
  }
  save(force = false) {
    const t = this.now();
    if (!force && (!this.game.dirty && t - this.lastSave < 10000)) return;
    if (!force && t - this.lastSave < 2000) return;
    const body: StateFile = { version: 1, game: this.game.serialize(), offsets: this.offsets };
    fs.mkdirSync(path.dirname(this.opts.stateFile), { recursive: true });
    const tmp = this.opts.stateFile + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(body));
    this.replaceFile(tmp, this.opts.stateFile);
    this.game.dirty = false;
    this.lastSave = t;
  }

  /** Đổi tên nguyên tử; Windows có thể từ chối khi file đích đang bị khóa tạm (antivirus/trình khác): thử lại vài lần. */
  private replaceFile(tmp: string, dst: string) {
    for (let i = 0; ; i++) {
      try { fs.renameSync(tmp, dst); return; } catch (e) {
        const code = (e as NodeJS.ErrnoException).code;
        if (i >= 8 || !(code === 'EPERM' || code === 'EBUSY' || code === 'EACCES')) throw e;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25 * (i + 1));
      }
    }
  }

  // ---------- khởi động ----------
  init() {
    const saved = this.loadState();
    this.game = new Game(saved?.game ?? null, this.opts.autoStart ? this.now() : null);
    this.detected = detectAgents({ claudeDir: this.opts.claudeDir, transcriptDir: this.opts.dir });
    this.offsets = saved?.offsets ?? {};
    this.discover(false);
    // Đọc main trước (để có danh sách prompt), rồi subagent. Không phát hiệu ứng.
    const list = [...this.files.values()].sort((a, b) => Number(b.main) - Number(a.main));
    for (const f of list) {
      if (!f.main) this.startAgent(f, false);
      this.readNew(f, false);
    }
    this.game.ensureBoss();
    // agent do người dùng định nghĩa hoặc đã từng dùng: gán sẵn một dòng (mặc định cũ, còn lại dòng chưa dùng)
    this.game.ensureAgent(MAIN_AGENT);
    for (const a of ['coder', 'researcher', 'code-reviewer', 'data-auditor', 'ml-evaluator', 'quick-writer']) if (this.seenTypes.has(a) || this.detected.some((d) => d.id === a)) this.game.ensureAgent(a);
    for (const d of this.detected) this.game.ensureAgent(d.id);
    for (const t of this.seenTypes) this.game.ensureAgent(t);
    const t = this.now();
    for (const f of this.files.values()) {
      const s = this.sessState(f.session, f.mtimeMs);
      s.lastAt = Math.max(s.lastAt, f.mtimeMs);
    }
    for (const [session, s] of this.sess) {
      if (t - s.lastAt < SERVER.activeSessionMinutes * 60000) {
        this.game.ingest({ k: 'sessionActive', session, ts: t }, false);
        if (t - s.lastAt > SERVER.turnIdleMs) { s.rested = true; this.game.ingest({ k: 'sessionRest', session }, true); }
      } else s.gone = true;
    }
    this.ready = true;
    this.save(true);
  }

  private sessState(session: string, t: number): SessState {
    let s = this.sess.get(session);
    if (!s) { s = { lastAt: t, rested: false, gone: false }; this.sess.set(session, s); }
    return s;
  }

  // ---------- phát hiện file ----------
  private discover(live: boolean) {
    const root = this.opts.dir;
    let projects: fs.Dirent[] = [];
    try { projects = fs.readdirSync(root, { withFileTypes: true }); } catch { return; }
    const add = (p: string, session: string, agent: string | null) => {
      if (this.files.has(fileKey(p))) return;
      let st: fs.Stats; try { st = fs.statSync(p); } catch { return; }
      const rel = path.relative(root, p);
      const f: FileState = {
        path: p, rel, main: agent === null, session, agent, usageSeen: new Map(),
        offset: this.offsets[rel] ?? 0, size: st.size, mtimeMs: st.mtimeMs,
        started: agent === null, firstSeenAt: this.now(), alive: false, endTurnAt: null, lastDataAt: 0, agentType: null,
      };
      this.files.set(fileKey(p), f);
    };
    for (const pr of projects) {
      if (!pr.isDirectory()) continue;
      const pdir = path.join(root, pr.name);
      let ents: fs.Dirent[] = [];
      try { ents = fs.readdirSync(pdir, { withFileTypes: true }); } catch { continue; }
      for (const e of ents) {
        if (e.isFile() && e.name.endsWith('.jsonl')) add(path.join(pdir, e.name), e.name.slice(0, -6), null);
        else if (e.isDirectory()) {
          const sdir = path.join(pdir, e.name, 'subagents');
          let subs: string[] = [];
          try { subs = fs.readdirSync(sdir); } catch { continue; }
          for (const n of subs) if (/^agent-[\w-]+\.jsonl$/.test(n)) add(path.join(sdir, n), e.name, n.slice(0, -6));
        }
      }
    }
    this.stats.filesTracked = this.files.size;
    void live;
  }

  private readMeta(f: FileState): { agentType: string } | null {
    try {
      const j = JSON.parse(fs.readFileSync(f.path.replace(/\.jsonl$/, '.meta.json'), 'utf8'));
      if (j && typeof j.agentType === 'string') return { agentType: j.agentType };
    } catch { /* chưa có */ }
    return null;
  }
  private firstTs(f: FileState): number {
    try {
      const fd = fs.openSync(f.path, 'r');
      try {
        const buf = Buffer.alloc(Math.min(262144, Math.max(1, f.size)));
        const n = fs.readSync(fd, buf, 0, buf.length, 0);
        const nl = buf.subarray(0, n).indexOf(10);
        const line = buf.subarray(0, nl < 0 ? n : nl).toString('utf8');
        for (const l of [line]) { try { const t = parseTs(JSON.parse(l).timestamp); if (t) return t; } catch { /* bỏ */ } }
      } finally { fs.closeSync(fd); }
    } catch { /* bỏ */ }
    return Math.floor(f.mtimeMs);
  }
  /** Đăng ký subagent (summon/XP). Trả về false nếu meta chưa có và chưa hết thời gian chờ. */
  private startAgent(f: FileState, live: boolean): boolean {
    if (f.started) return true;
    const meta = this.readMeta(f);
    if (!meta && live && this.now() - f.firstSeenAt < 2500) return false;
    f.agentType = meta?.agentType ?? 'other';
    this.seenTypes.add(agentKey(f.agentType));
    f.started = true;
    const ev: Activity = { k: 'agentStart', session: f.session, agent: f.agent!, agentType: f.agentType, ts: this.firstTs(f) };
    this.dispatch([ev], live);
    if (live) f.alive = true;
    return true;
  }

  // ---------- đọc ----------
  private dispatch(events: Activity[], emit: boolean): GameEvent[] {
    const out: GameEvent[] = [];
    for (const ev of events) {
      for (const g of this.game.ingest(ev, emit)) out.push(g);
    }
    if (emit) this.emit(out);
    return out;
  }

  private readNew(f: FileState, live: boolean) {
    let size: number;
    try { size = fs.statSync(f.path).size; } catch { return; }
    if (size < f.offset) { f.offset = 0; f.usageSeen.clear(); } // file bị cắt/ghi lại
    f.size = size;
    if (size === f.offset) return;
    let fd: number;
    try { fd = fs.openSync(f.path, 'r'); } catch { return; }
    try {
      while (f.offset < size) {
        const len = Math.min(MAX_CHUNK, size - f.offset);
        const buf = Buffer.alloc(len);
        const n = fs.readSync(fd, buf, 0, len, f.offset);
        if (n <= 0) break;
        const end = buf.subarray(0, n).lastIndexOf(10);
        if (end < 0) { if (n < MAX_CHUNK) break; f.offset += n; continue; } // dòng quá dài: bỏ qua
        const text = buf.subarray(0, end).toString('utf8');
        f.offset += end + 1; // chỉ tiêu thụ tới dòng đầy đủ cuối cùng (bỏ qua dòng ghi dở)
        const wall = this.now();
        const events: Activity[] = [];
        let endTurn = false;
        for (const line of text.split('\n')) {
          if (!line || !LINE_RE.test(line)) continue;
          this.stats.linesParsed++;
          const r = parseLine(line, f, wall);
          if (r.subEndTurn) endTurn = true; else if (r.events.length) endTurn = false;
          for (const e of r.events) events.push(e);
        }
        if (live) {
          f.lastDataAt = wall;
          const s = this.sessState(f.session, wall);
          s.lastAt = wall; s.rested = false; s.gone = false;
          if (!f.main) {
            if (!f.alive) { f.alive = true; this.dispatch([{ k: 'agentStart', session: f.session, agent: f.agent!, agentType: f.agentType ?? 'other', ts: wall, resume: true }], true); }
            f.endTurnAt = endTurn ? wall : null;
          }
        }
        this.dispatch(events, live);
        if (n < len) break;
      }
    } finally { fs.closeSync(fd); }
    this.offsets[f.rel] = f.offset;
    this.game.dirty = true;
  }

  // ---------- vòng lặp ----------
  poll(): void {
    if (!this.ready) return;
    const t = this.now();
    if (this.cycle++ % 4 === 0) this.discover(true);
    for (const f of this.files.values()) {
      if (!f.main && !f.started && !this.startAgent(f, true)) continue;
      let st: fs.Stats; try { st = fs.statSync(f.path); } catch { continue; }
      if (st.size !== f.offset) this.readNew(f, true);
    }
    // thời gian chờ
    const idle: Activity[] = [];
    for (const f of this.files.values()) {
      if (f.main || !f.alive) continue;
      if (f.endTurnAt !== null && t - f.endTurnAt >= SERVER.subagentQuietMs) { f.alive = false; f.endTurnAt = null; idle.push({ k: 'agentEnd', session: f.session, agent: f.agent!, ts: t, completed: true }); }
      else if (f.endTurnAt === null && t - f.lastDataAt > SERVER.turnIdleMs) { f.alive = false; idle.push({ k: 'agentEnd', session: f.session, agent: f.agent!, ts: t, completed: false }); }
    }
    for (const [session, s] of this.sess) {
      if (s.gone) continue;
      if (t - s.lastAt > SERVER.activeSessionMinutes * 60000) { s.gone = true; idle.push({ k: 'sessionGone', session }); }
      else if (!s.rested && t - s.lastAt > SERVER.turnIdleMs) { s.rested = true; idle.push({ k: 'sessionRest', session }); }
    }
    this.dispatch(idle, true);
    this.save();
  }

  start() {
    this.init();
    this.timer = setInterval(() => { try { this.poll(); } catch { /* không để server chết */ } }, SERVER.pollMs);
  }
  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.ready) this.save(true);
  }
  snapshot(): GameEvent { return this.game.snapshot(); }

  // ---------- giao diện chọn Pokémon ----------
  /** Danh sách agent cho màn chọn: chỉ id/nhãn/model/nguồn/dòng gán; không có đường dẫn hay nội dung. */
  agentsInfo(): { started: boolean; agents: AgentInfo[] } {
    const g = this.game; const list: AgentInfo[] = [];
    const seen = new Set<string>();
    const push = (id: string, source: AgentInfo['source'], model: string | null, used: boolean) => {
      if (seen.has(id)) return; seen.add(id);
      const line = g.assign[id] ?? null;
      list.push({ id, label: id === MAIN_AGENT ? agentLabel(id) : agentLabel(id), source, model, used, line, collapsed: source === 'builtin' && !used && !line });
    };
    push(MAIN_AGENT, 'main', null, true);
    for (const d of this.detected) push(d.id, d.source, d.model, this.seenTypes.has(d.id));
    for (const t of this.seenTypes) push(t, BUILTIN_AGENTS.includes(t) ? 'builtin' : 'seen', null, true);
    for (const id of Object.keys(g.assign)) push(id, 'seen', null, true); // thêm khi đang chạy
    for (const b of BUILTIN_AGENTS) push(b, 'builtin', null, false);
    return { started: g.started, agents: list };
  }
  assign(agent: string, line: string) { const ev = this.game.setAssign(agent, line); this.emit(ev); this.save(true); return ev.length > 0; }
  begin() { this.game.begin(this.now()); this.save(true); this.emit([this.game.snapshot()]); }
}
