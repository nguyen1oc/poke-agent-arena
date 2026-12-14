// Theo dõi thư mục transcript (chỉ ĐỌC), đưa sự kiện vào Game, lưu state nguyên tử.
// Không log nội dung; chỉ đếm.
import fs from 'node:fs';
import path from 'node:path';
import { REPLAY, SERVER } from '../src/shared/config';
import { Game, creatureId } from '../src/shared/game';
import { ReplayEngine, type ReplayItem } from '../src/shared/replay';
import { BUILTIN_AGENTS, MAIN_AGENT, agentLabel } from '../src/shared/config';
import { agentKey } from '../src/shared/rules';
import { detectAgents, type Detected } from './detect';
import { fileKey } from './paths';
import { openRegular, readHead } from './safefs';
import { LineReader, MergedLines, scanPending, tailOf, type RLine } from './replaysource';
import { acquireLock, loadState, saveState, type Lock, type StateFile } from './statefile';
import type { Activity, GameEvent, NoticePart } from '../src/shared/types';
import type { Source, SourceItem } from './sources/types';
import { parseLine, parseTs, type FileCtx } from './parser';

interface FileState extends FileCtx {
  path: string; rel: string; main: boolean;
  offset: number; size: number; mtimeMs: number;
  started: boolean; firstSeenAt: number;
  alive: boolean; endTurnAt: number | null; lastDataAt: number; lastChangeAt: number;
  agentType: string | null;
}
interface RSrc { f: FileState; reader: LineReader }
interface SessState { lastAt: number; rested: boolean; gone: boolean }

const META_MAX = 4096; // .meta.json chỉ có vài chục byte; đọc tối đa 4 KB
const MAX_CHUNK = 16 * 1024 * 1024;
const LINE_RE = /"type"\s*:\s*"(assistant|user|system)"/;

export interface ArenaOpts { sources?: Source[]; dir: string; stateFile: string; now?: () => number; autoStart?: boolean; claudeDir?: string; /** Chiếu lại phần việc lúc game đóng (mặc định tắt: bắt kịp im lặng). */ replay?: boolean; replayCfg?: typeof REPLAY }
export interface AgentInfo { id: string; label: string; source: 'main' | 'user' | 'plugin' | 'project' | 'builtin' | 'seen'; model: string | null; used: boolean; line: string | null; collapsed: boolean }

export class Arena {
  private sources: Source[] = [];
  private srcStatus = '';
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
  /** Thông báo cho người dùng (state hỏng, bản mới hơn...). */
  notice: NoticePart[] | null = null; private readOnly = false; private lock: Lock | null = null; private usageSaved: Record<string, [string, number, number, number, number][]> = {};
  /** Khóa độc quyền theo file state; false = bản khác đang chạy (không lưu, không mở gì). */
  acquire(): { ok: boolean; pid?: number } { this.lock = acquireLock(this.opts.stateFile); return { ok: this.lock.ok, pid: this.lock.pid }; }
  private seenTypes = new Set<string>();

  constructor(private opts: ArenaOpts) { this.now = opts.now ?? Date.now; }

  onEvents(fn: (e: GameEvent[]) => void) { this.listeners.push(fn); }
  private emit(e: GameEvent[]) { if (e.length) for (const l of this.listeners) l(e); }

  // ---------- state ----------
  save(force = false) {
    if (this.readOnly) return; // state là bản mới hơn / không dời được file hỏng: tuyệt đối không ghi
    const t = this.now();
    if (!force && (!this.game.dirty && t - this.lastSave < 10000)) return;
    if (!force && t - this.lastSave < 2000) return;
    const usage: Record<string, [string, number, number, number, number][]> = {};
    for (const f of this.files.values()) if (f.usageSeen.size) usage[f.rel] = [...f.usageSeen].slice(-8).map(([id, u]) => [id, u.i, u.o, u.cc, u.cr]);
    const body: StateFile = { version: 1, game: this.game.serialize(), offsets: this.offsets, usage };
    fs.mkdirSync(path.dirname(this.opts.stateFile), { recursive: true, mode: 0o700 });
    saveState(this.opts.stateFile, body, (a, b) => this.replaceFile(a, b), t);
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
    const ld = loadState(this.opts.stateFile, this.now()); const saved = ld.state; this.notice = ld.notice; this.readOnly = ld.readOnly;
    this.game = new Game(saved?.game ?? null, this.opts.autoStart ? this.now() : null);
    this.game.clock = this.now; this.usageSaved = saved?.usage ?? {};
    this.detected = detectAgents({ claudeDir: this.opts.claudeDir, transcriptDir: this.opts.dir });
    this.offsets = saved?.offsets ?? {};
    this.sources = this.opts.sources ?? [];
    for (const src of this.sources) src.load(this.offsets);
    this.discover(false);
    if (this.game.legacyD) this.reseedFromHistory();
    // Đọc main trước (để có danh sách prompt), rồi subagent. Không phát hiệu ứng.
    const list = [...this.files.values()].sort((a, b) => Number(b.main) - Number(a.main));
    const plan = this.opts.replay ? this.planReplay(list) : null;
    for (const f of list) {
      if (plan?.has(f)) continue; // file có phần chưa xử lý đáng kể: sẽ được chiếu lại
      if (!f.main) this.startAgent(f, false);
      this.readNew(f, false);
    }
    this.game.ensureBoss();
    // Chỉ main được gán sẵn. Subagent được chọn Pokémon lúc xuất hiện (xem Game.agentStart), không gán trước.
    this.game.ensureAgent(MAIN_AGENT);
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
    if (plan) this.beginReplay(plan);
    for (const src of this.sources) src.start();
  }

  /** State cũ (D theo prompt): đọc lại lịch sử CHỈ ĐỌC vào một Game tạm để lấy M theo công thức mới. Không đụng offsets/XP/boss thật ngoài hpMax (giữ phần trăm). */
  private reseedFromHistory() {
    const real = this.game; const tmp = new Game(null, null); tmp.clock = this.now;
    const files = [...this.files.values()];
    const saved = files.map((f) => ({ f, offset: f.offset, size: f.size, seen: f.usageSeen, started: f.started, agentType: f.agentType, alive: f.alive }));
    const offs = { ...this.offsets }; const types = new Set(this.seenTypes); const lines = this.stats.linesParsed;
    try {
      this.game = tmp;
      for (const f of files) { f.offset = 0; f.usageSeen = new Map(); }
      for (const f of files.sort((a, b) => Number(b.main) - Number(a.main))) { if (!f.main) this.startAgent(f, false); this.readNew(f, false); }
    } finally {
      this.game = real;
      for (const s of saved) { s.f.offset = s.offset; s.f.size = s.size; s.f.usageSeen = s.seen; s.f.started = s.started; s.f.agentType = s.agentType; s.f.alive = s.alive; }
      this.offsets = offs; this.seenTypes = types; this.stats.linesParsed = lines;
    }
    real.reseed(tmp.recentLog()); real.dirty = true;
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
      let st: fs.Stats; try { st = fs.lstatSync(p); } catch { return; }
      if (!st.isFile()) return; // chỉ file thường: bỏ symlink, FIFO, thiết bị
      const rel = path.relative(root, p);
      const f: FileState = {
        path: p, rel, main: agent === null, session, agent,
        usageSeen: new Map((this.usageSaved[rel] ?? []).map(([id, i, o, cc, cr]) => [id, { i, o, cc, cr }] as const)),
        offset: this.offsets[rel] ?? 0, size: st.size, mtimeMs: st.mtimeMs,
        started: agent === null, firstSeenAt: this.now(), alive: false, endTurnAt: null, lastDataAt: 0, lastChangeAt: st.mtimeMs, agentType: null,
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
          let subs: fs.Dirent[] = [];
          try { subs = fs.readdirSync(sdir, { withFileTypes: true }); } catch { continue; }
          for (const n of subs) if (n.isFile() && /^agent-[\w-]+\.jsonl$/.test(n.name)) add(path.join(sdir, n.name), e.name, n.name.slice(0, -6));
        }
      }
    }
    this.stats.filesTracked = this.files.size;
    void live;
  }

  private readMeta(f: FileState): { agentType: string } | null {
    try {
      const head = readHead(f.path.replace(/\.jsonl$/, '.meta.json'), META_MAX); if (!head) return null;
      const j = JSON.parse(head.toString('utf8'));
      if (j && typeof j.agentType === 'string') return { agentType: j.agentType };
    } catch { /* chưa có */ }
    return null;
  }
  private firstTs(f: FileState): number {
    try {
      const fd = openRegular(f.path); if (fd < 0) return Math.floor(f.mtimeMs);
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
    if (live) { f.alive = true; f.lastDataAt = this.now(); } // file mới còn rỗng không bị coi là đã im lặng ngay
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
    if (size < f.offset) { f.offset = size; f.size = size; this.offsets[f.rel] = size; this.game.dirty = true; return; } // file bị cắt/ghi lại: KHÔNG đọc lại từ đầu (tránh đếm lại), chỉ theo dõi phần mới
    f.size = size;
    if (size === f.offset) return;
    const fd = openRegular(f.path); if (fd < 0) return;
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
          f.lastDataAt = wall; f.lastChangeAt = wall;
          const s = this.sessState(f.session, wall);
          s.lastAt = wall; s.rested = false; s.gone = false;
          if (!f.main) {
            if (!f.alive) { f.alive = true; this.dispatch([{ k: 'agentStart', session: f.session, agent: f.agent!, agentType: f.agentType ?? 'other', ts: wall, resume: true }], true); }
            if (endTurn) f.endTurnAt = wall; else if (events.length) f.endTurnAt = null; // đoạn không có sự kiện thật không xóa mốc end_turn
          }
        }
        this.dispatch(events, live);
        if (n < len) break;
      }
    } finally { fs.closeSync(fd); }
    this.offsets[f.rel] = f.offset;
    this.game.dirty = true;
  }

  // ---------- chiếu lại ----------
  private rp: { engine: ReplayEngine; merged: MergedLines<RSrc>; srcs: RSrc[]; alive: Set<FileState>; prelude: Activity[]; from: number; to: number } | null = null;
  private planInfo: { work: number; from: number; to: number; limits: Map<FileState, number> } | null = null;
  private rpChain = false;
  get replaying() { return !!this.rp; }
  /** Những file có phần chưa xử lý đáng kể (>= minWork) sau mốc bắt đầu; null = không chiếu (bắt kịp im lặng). */
  private planReplay(list: FileState[]): Set<FileState> | null {
    const startTs = this.game.startTs; if (startTs === null) return null; // lần đầu: không chiếu lịch sử trước mốc bắt đầu
    const cfg = this.opts.replayCfg ?? REPLAY, limits = new Map<FileState, number>();
    for (const f of list) { try { const st = fs.lstatSync(f.path); if (st.isFile() && st.size > f.offset) limits.set(f, st.size); } catch { /* bỏ */ } }
    if (!limits.size) return null;
    const scan = scanPending([...limits].map(([f, limit]) => ({ path: f.path, offset: f.offset, limit })), startTs);
    if (scan.work < cfg.minWork) return null;
    this.planInfo = { work: scan.work, from: scan.minTs, to: scan.maxTs, limits };
    return new Set(limits.keys());
  }
  private beginReplay(plan: Set<FileState>) {
    const info = this.planInfo!; this.planInfo = null; const startTs = this.game.startTs!;
    const srcs: RSrc[] = [...plan].map((f) => ({ f, reader: new LineReader(f.path, f.offset, info.limits.get(f)!) }));
    const merged = new MergedLines(srcs); const alive = new Set<FileState>(); const prelude: Activity[] = [];
    for (const f of this.files.values()) { // subagent đang dở lúc đóng (đã lưu sát thương task): đưa lại lên sân, khôi phục mốc end_turn/im lặng để kết thúc đúng chỗ như chiếu liền một mạch
      if (f.main || !this.game.hasTask(creatureId(f.session, f.agent))) continue;
      const tl = tailOf(f.path, f.offset); const ts = tl?.ts ?? f.mtimeMs;
      f.alive = true; f.lastDataAt = ts; f.endTurnAt = tl?.endTurn ? ts : null; alive.add(f);
      const start = this.agentStartAct(f, ts) as Extract<Activity, { k: 'agentStart' }>; f.started = true; // ts = dòng đầu của file: đúng bản ghi prompt như lúc bắt đầu ban đầu
      prelude.push({ ...start, resume: true });
    }
    const engine = new ReplayEngine({
      game: this.game, from: info.from, to: info.to, work: info.work, cfg: this.opts.replayCfg,
      source: { next: () => { const m = merged.next(); return m ? this.replayItem(m.src, m.line) : null; } },
      send: (e) => this.emit(e), onApplied: () => this.save(),
      finalize: () => this.finalizeReplay(),
      onDone: () => { this.rp = null; this.save(true); const ask = this.game.unassignedTypes(); if (ask.length) this.emit([{ t: 'replayAsk', agents: ask }]); },
    });
    this.rp = { engine, merged, srcs, alive, prelude, from: info.from, to: info.to };
  }
  private replayItem(src: RSrc, line: RLine): ReplayItem {
    const rp = this.rp!, f = src.f;
    return {
      ts: line.ts, weight: line.weight,
      apply: () => {
        const startTs = this.game.startTs ?? 0; const acts: Activity[] = [];
        if (rp.prelude.length) { acts.push(...rp.prelude); rp.prelude.length = 0; }
        acts.push(...this.expireAlive(rp, line.ts));
        if (!f.main) {
          if (!f.started) { acts.push(this.agentStartAct(f, line.ts)); f.started = true; f.alive = true; rp.alive.add(f); }
          else if (!f.alive) { acts.push({ k: 'agentStart', session: f.session, agent: f.agent!, agentType: f.agentType ?? 'other', ts: line.ts, resume: true }); f.alive = true; rp.alive.add(f); }
        }
        const r = parseLine(line.text, f, line.ts); this.stats.linesParsed++;
        if (!f.main) { f.lastDataAt = line.ts; f.lastChangeAt = line.ts; if (r.subEndTurn) f.endTurnAt = line.ts; else if (r.events.length) f.endTurnAt = null; }
        acts.push(...r.events);
        f.offset = line.end; f.size = Math.max(f.size, line.end); this.offsets[f.rel] = f.offset; this.game.dirty = true; // tiến độ khớp đúng các sự kiện đã áp
        const out: GameEvent[] = [];
        for (const a of acts) out.push(...this.game.ingest(a, 'ts' in a && a.ts >= startTs));
        return out;
      },
    };
  }
  private agentStartAct(f: FileState, ts: number): Activity {
    const meta = this.readMeta(f); f.agentType = meta?.agentType ?? 'other'; this.seenTypes.add(agentKey(f.agentType));
    return { k: 'agentStart', session: f.session, agent: f.agent!, agentType: f.agentType, ts: Math.min(ts, this.firstTs(f)) };
  }
  /** Subagent đã xong / im lặng quá lâu theo THỜI GIAN SỰ KIỆN (giống poll() ở chế độ trực tiếp). */
  private expireAlive(rp: { alive: Set<FileState> }, ts: number, wallNow = false): Activity[] {
    const acts: Activity[] = [];
    for (const f of rp.alive) {
      let completed: boolean;
      if (f.endTurnAt !== null && ts - f.endTurnAt >= SERVER.subagentQuietMs) completed = true;
      else if (f.endTurnAt === null && ts - f.lastDataAt > SERVER.turnIdleMs) completed = false;
      else continue;
      void wallNow; f.alive = false; f.endTurnAt = null; rp.alive.delete(f);
      acts.push({ k: 'agentEnd', session: f.session, agent: f.agent!, ts, completed });
    }
    return acts;
  }
  /** Cuối chiếu lại: kết thúc các subagent đã xong theo giờ thật, chốt vị trí đọc, đặt lại trạng thái nghỉ của các phiên. */
  private finalizeReplay(): GameEvent[] {
    const rp = this.rp!, startTs = this.game.startTs ?? 0, now = this.now(), out: GameEvent[] = [];
    for (const a of this.expireAlive(rp, now)) out.push(...this.game.ingest(a, a.k !== 'sessionRest' && 'ts' in a && a.ts >= startTs));
    for (const s of rp.srcs) { s.f.offset = Math.max(s.f.offset, s.reader.pos); this.offsets[s.f.rel] = s.f.offset; try { s.f.size = fs.statSync(s.f.path).size; } catch { /* bỏ */ } }
    for (const [session, s] of this.sess) if (s.rested && !s.gone) out.push(...this.game.ingest({ k: 'sessionRest', session }, true));
    this.game.dirty = true;
    return out;
  }
  /** Gọi định kỳ (Backend ~100 ms; test truyền giờ giả). */
  replayTick(nowMs = this.now()) {
    const rp = this.rp; if (!rp) return;
    try { rp.engine.tick(nowMs); } catch { this.abortReplay(); return; }
    if (this.rp && this.rp.engine.skipping && !this.rpChain) { this.rpChain = true; setImmediate(() => { this.rpChain = false; this.replayTick(); }); } // tua nhanh: chạy từng lát, không chặn server
  }
  private abortReplay() { this.rp = null; const ev = this.game.setReplay(false); this.save(true); this.emit([this.game.snapshot(), ...ev]); }
  replayCmd(op: 'skip' | 'speed', v?: number): boolean {
    const rp = this.rp; if (!rp) return false;
    if (op === 'skip') { rp.engine.skip(); setImmediate(() => this.replayTick()); } else if (v !== undefined) rp.engine.setSpeed(v);
    return true;
  }

  // ---------- nguồn ngoài (công cụ lập trình khác) ----------
  /** Lấy sự kiện từ các nguồn: phần cũ nhiều -> chiếu lại (trộn theo thời gian); còn lại áp ngay. Chỉ việc sau mốc bắt đầu mới tính. */
  private drainSources(t: number) {
    let items: SourceItem[] = [];
    for (const src of this.sources) items.push(...src.take());
    const sig = this.sources.map((x) => x.id + x.status()).join(',');
    if (sig !== this.srcStatus) { this.srcStatus = sig; this.emit([this.snapshot()]); }
    if (!items.length) return;
    items = items.sort((a, b) => a.ts - b.ts);
    const startTs = this.game.startTs;
    for (const it of items) { if (!it.key.endsWith(':none')) this.offsets[it.key] = Math.max(this.offsets[it.key] ?? 0, it.ts); }
    this.game.dirty = true;
    if (startTs === null) return; // chưa bắt đầu: bỏ qua phần việc trước mốc bắt đầu
    const cfg = this.opts.replayCfg ?? REPLAY;
    const work = items.filter((i) => i.ts >= startTs).reduce((a, i) => a + i.weight, 0);
    const old = items.find((i) => i.ts >= startTs && i.weight > 0 && t - i.ts > 60000);
    if (this.opts.replay && old && work >= cfg.minWork) { this.beginSourceReplay(items.filter((i) => i.ts >= startTs || i.weight === 0)); return; }
    const out: GameEvent[] = [];
    for (const it of items) {
      const a = it.act; if (a.k === 'agentStart') this.seenTypes.add(agentKey(a.agentType));
      out.push(...this.game.ingest(a, !('ts' in a) || a.ts >= startTs));
    }
    this.emit(out);
  }
  private beginSourceReplay(items: SourceItem[]) {
    const startTs = this.game.startTs ?? 0; const real = items.filter((i) => i.weight > 0);
    const from = Math.min(...real.map((i) => i.ts)), to = Math.max(...real.map((i) => i.ts)), work = real.reduce((a, i) => a + i.weight, 0);
    let idx = 0;
    const engine = new ReplayEngine({
      game: this.game, from, to, work, cfg: this.opts.replayCfg,
      source: { next: () => { const it = items[idx++]; if (!it) return null; return { ts: it.ts, weight: it.weight, apply: () => {
        const a = it.act; if (a.k === 'agentStart') this.seenTypes.add(agentKey(a.agentType));
        this.game.dirty = true; return this.game.ingest(a, !('ts' in a) || a.ts >= startTs);
      } }; } },
      send: (e) => this.emit(e), onApplied: () => this.save(),
      finalize: () => this.finalizeReplay(),
      onDone: () => { this.rp = null; this.save(true); const ask = this.game.unassignedTypes(); if (ask.length) this.emit([{ t: 'replayAsk', agents: ask }]); },
    });
    this.rp = { engine, merged: new MergedLines<RSrc>([]), srcs: [], alive: new Set(), prelude: [], from, to };
  }

  // ---------- vòng lặp ----------
  poll(): void {
    if (!this.ready) return;
    if (this.rp) return; // đang chiếu lại: sự kiện trực tiếp chờ trong file, sẽ được đọc ngay sau đó theo đúng thứ tự
    const t = this.now();
    if (this.cycle++ % 4 === 0) this.discover(true);
    for (const f of this.files.values()) {
      if (!f.main && !f.started && !this.startAgent(f, true)) continue;
      // chỉ stat file vừa đổi gần đây mỗi 700 ms; file cũ thì ~5 giây một lần (file mới vẫn được phát hiện qua discover trong ~3 giây)
      if (!(this.cycle % 8 === 1 || f.alive || t - f.lastChangeAt < 60000)) continue;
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
    this.drainSources(t);
    this.emit(this.game.tick(t)); // hết hạn chọn -> tự chọn
    this.save();
  }

  start() {
    this.init();
    this.timer = setInterval(() => { try { this.poll(); } catch { /* không để server chết */ } }, SERVER.pollMs);
  }
  stop() {
    this.rp = null; // tiến độ đã được ghi nhất quán sau từng dòng; save(true) bên dưới lưu đúng trạng thái hiện tại
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    for (const src of this.sources) src.stop();
    if (this.ready) this.save(true);
    this.lock?.release(); this.lock = null;
  }
  /** Nhịp nhanh (vài trăm ms): đòn thường rải đều, hết giờ nằm. */
  fast() { if (this.ready) this.emit(this.game.tick(this.now())); }
  snapshot(): GameEvent {
    const s = this.game.snapshot(); if (this.notice && s.t === 'snapshot') s.notice = this.notice;
    if (s.t === 'snapshot' && this.sources.length) s.sources = this.sources.map((x) => ({ id: x.id, label: x.label, sessionPrefix: x.sessionPrefix, online: x.status() === 'online' }));
    if (this.rp && s.t === 'snapshot') s.replay = { from: this.rp.from, to: this.rp.to, frac: this.rp.engine.frac, speed: this.rp.engine.speed };
    return s;
  }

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
  /** Chọn Pokémon cho loại agent đang chờ (viên nang). Không có con nào chờ thì bỏ qua. */
  choose(agent: string, line: string) { if (!this.game.hasPending(agent)) return false; return this.assign(agent, line); }
  assign(agent: string, line: string) { const ev = this.game.setAssign(agent, line); this.emit(ev); this.save(true); return ev.length > 0; }
  begin() { this.game.begin(this.now()); this.save(true); this.emit([this.game.snapshot()]); }
}
