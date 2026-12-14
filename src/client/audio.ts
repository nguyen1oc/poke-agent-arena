// Âm thanh: hiệu ứng và nhạc 8-bit sinh bằng mã (Web Audio), hoàn toàn nguyên bản, không dùng âm thanh/giai điệu của game Pokémon.
// Nhạc nền có thể là file CC0 (public/music) hoặc nhạc riêng của người dùng (thư mục music/), xem music.ts; nhạc tự sinh là phương án dự phòng offline.
// Hiệu ứng + nhạc nền (chiến đấu / elite / yên) chia sẻ cùng chuỗi master: gain -> compressor (giới hạn) -> loa.
// Các hàm tổng hợp nhận BaseAudioContext nên chạy được cả trong OfflineAudioContext để kiểm thử.
export type SfxId = 'click' | 'confirm' | 'prompt' | 'summon' | 'levelup' | 'evolve' | 'hit' | 'miss' | 'charge' | 'release' | 'bossAttack' | 'faint' | 'revive' | 'bossEnter' | 'bossDefeat' | 'wipe'
  | 'atk:fire' | 'atk:water' | 'atk:grass' | 'atk:electric' | 'atk:ice' | 'atk:mystic' | 'atk:earth' | 'atk:normal';
export type MusicMode = 'battle' | 'elite' | 'calm';
import { FileMusic, MODES, MusicLibrary, SOURCES, type MusicSource, type Plan } from './music';
export const ALL_SFX: SfxId[] = ['click', 'confirm', 'prompt', 'summon', 'levelup', 'evolve', 'hit', 'miss', 'charge', 'release', 'bossAttack', 'faint', 'revive', 'bossEnter', 'bossDefeat', 'wipe', 'atk:fire', 'atk:water', 'atk:grass', 'atk:electric', 'atk:ice', 'atk:mystic', 'atk:earth', 'atk:normal'];

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const noiseBufs = new WeakMap<BaseAudioContext, AudioBuffer>();
function noiseBuf(ctx: BaseAudioContext) {
  let b = noiseBufs.get(ctx);
  if (!b) { b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = b.getChannelData(0); let s = 12345; for (let i = 0; i < d.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = (s / 4294967296) * 2 - 1; } noiseBufs.set(ctx, b); }
  return b;
}
interface ToneO { type?: OscillatorType; f0: number; f1?: number; t: number; dur: number; vol: number; att?: number; vib?: [number, number] }
function tone(ctx: BaseAudioContext, out: AudioNode, o: ToneO) {
  const osc = ctx.createOscillator(), g = ctx.createGain(); osc.type = o.type ?? 'square';
  osc.frequency.setValueAtTime(o.f0, o.t); if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), o.t + o.dur);
  const a = o.att ?? 0.004; g.gain.setValueAtTime(0.0001, o.t); g.gain.linearRampToValueAtTime(o.vol, o.t + a); g.gain.exponentialRampToValueAtTime(0.0001, o.t + o.dur);
  osc.connect(g); g.connect(out);
  if (o.vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; l.connect(lg); lg.connect(osc.frequency); l.start(o.t); l.stop(o.t + o.dur + 0.03); }
  osc.start(o.t); osc.stop(o.t + o.dur + 0.03);
}
interface NoiseO { t: number; dur: number; vol: number; type?: BiquadFilterType; f0: number; f1?: number; q?: number }
function noise(ctx: BaseAudioContext, out: AudioNode, o: NoiseO) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf(ctx); s.loop = true;
  f.type = o.type ?? 'lowpass'; f.Q.value = o.q ?? 1; f.frequency.setValueAtTime(o.f0, o.t); if (o.f1) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.f1), o.t + o.dur);
  g.gain.setValueAtTime(0.0001, o.t); g.gain.linearRampToValueAtTime(o.vol, o.t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, o.t + o.dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(o.t, 0, o.dur + 0.05); s.stop(o.t + o.dur + 0.03);
}
const seq = (ctx: BaseAudioContext, out: AudioNode, t: number, notes: number[], step: number, type: OscillatorType, vol: number, last = step) => notes.forEach((m, i) => tone(ctx, out, { type, f0: mtof(m), t: t + i * step, dur: i === notes.length - 1 ? last : step * 0.95, vol }));

/** Phát một hiệu ứng tại thời điểm t; p = hệ số cao độ (biến thiên nhẹ). Trả về thời lượng (giây). */
export function playSfx(ctx: BaseAudioContext, out: AudioNode, id: SfxId, t: number, p = 1): number {
  const T = (o: ToneO) => tone(ctx, out, { ...o, f0: o.f0 * p, f1: o.f1 ? o.f1 * p : undefined });
  const N = (o: NoiseO) => noise(ctx, out, { ...o, f0: o.f0 * p, f1: o.f1 ? o.f1 * p : undefined });
  switch (id) {
    case 'click': T({ f0: 880, t, dur: 0.05, vol: 0.22 }); return 0.1;
    case 'confirm': T({ f0: 660, t, dur: 0.07, vol: 0.25 }); T({ f0: 990, t: t + 0.07, dur: 0.12, vol: 0.25 }); return 0.25;
    case 'prompt': seq(ctx, out, t, [72, 76, 79], 0.08, 'triangle', 0.3, 0.2); return 0.45;
    case 'summon': seq(ctx, out, t, [67, 72, 76, 79, 84], 0.055, 'square', 0.16, 0.18); N({ t, dur: 0.3, vol: 0.08, type: 'highpass', f0: 4000 }); return 0.5;
    case 'levelup': seq(ctx, out, t, [72, 76, 79, 84], 0.085, 'square', 0.2, 0.3); seq(ctx, out, t, [60, 64, 67, 72], 0.085, 'triangle', 0.2, 0.3); return 0.7;
    case 'evolve': T({ type: 'sawtooth', f0: 220, f1: 1760, t, dur: 1.2, vol: 0.14 }); N({ t, dur: 1.2, vol: 0.1, type: 'bandpass', f0: 500, f1: 6000, q: 3 });
      [60, 64, 67, 72, 76].forEach((m) => T({ type: 'square', f0: mtof(m), t: t + 1.2, dur: 0.6, vol: 0.1 })); return 1.9;
    case 'hit': N({ t, dur: 0.1, vol: 0.32, type: 'bandpass', f0: 1400, f1: 300, q: 1.5 }); T({ f0: 200, f1: 70, t, dur: 0.09, vol: 0.25 }); return 0.15;
    case 'miss': T({ type: 'triangle', f0: 520, f1: 180, t, dur: 0.2, vol: 0.2 }); N({ t, dur: 0.12, vol: 0.08, type: 'highpass', f0: 3000 }); return 0.25;
    case 'charge': T({ type: 'sawtooth', f0: 140, f1: 900, t, dur: 0.6, vol: 0.14, vib: [14, 20] }); N({ t, dur: 0.6, vol: 0.06, type: 'bandpass', f0: 300, f1: 3000, q: 4 }); return 0.65;
    case 'release': N({ t, dur: 0.45, vol: 0.4, type: 'lowpass', f0: 4000, f1: 150 }); T({ f0: 700, f1: 50, t, dur: 0.4, vol: 0.28 }); T({ type: 'sawtooth', f0: 350, f1: 40, t, dur: 0.4, vol: 0.15 }); return 0.5;
    case 'bossAttack': T({ type: 'sawtooth', f0: 130, f1: 38, t, dur: 0.55, vol: 0.3 }); N({ t, dur: 0.5, vol: 0.4, type: 'lowpass', f0: 900, f1: 90 }); T({ f0: 90, f1: 40, t: t + 0.02, dur: 0.3, vol: 0.3 }); return 0.6;
    case 'faint': T({ f0: 440, f1: 90, t, dur: 0.55, vol: 0.2 }); T({ type: 'triangle', f0: 220, f1: 55, t: t + 0.05, dur: 0.55, vol: 0.2 }); return 0.65;
    case 'revive': seq(ctx, out, t, [55, 59, 62, 67, 71, 74], 0.07, 'triangle', 0.26, 0.3); return 0.75;
    case 'bossEnter': T({ type: 'sawtooth', f0: 50, f1: 110, t, dur: 1.1, vol: 0.28, vib: [6, 6] }); N({ t, dur: 1.1, vol: 0.3, type: 'lowpass', f0: 200, f1: 700 }); T({ f0: 220, f1: 110, t: t + 1.0, dur: 0.35, vol: 0.2 }); return 1.4;
    case 'bossDefeat': N({ t, dur: 0.6, vol: 0.35, type: 'lowpass', f0: 3500, f1: 100 }); seq(ctx, out, t + 0.3, [60, 64, 67, 72, 76, 79], 0.1, 'square', 0.16, 0.5); return 1.2;
    case 'wipe': [57, 52, 45].forEach((m, i) => T({ type: 'sawtooth', f0: mtof(m), t: t + i * 0.25, dur: 0.3, vol: 0.2 })); return 0.9;
    case 'atk:fire': N({ t, dur: 0.32, vol: 0.28, type: 'bandpass', f0: 400, f1: 2200, q: 2 }); T({ type: 'sawtooth', f0: 200, f1: 420, t, dur: 0.28, vol: 0.12 }); return 0.4;
    case 'atk:water': [0, 0.08, 0.17].forEach((d, i) => T({ type: 'sine', f0: 380 + i * 80, f1: 900 + i * 120, t: t + d, dur: 0.1, vol: 0.28 })); N({ t, dur: 0.25, vol: 0.06, type: 'highpass', f0: 5000 }); return 0.35;
    case 'atk:grass': [0, 0.05, 0.1, 0.15].forEach((d, i) => T({ type: 'triangle', f0: [600, 820, 700, 960][i], t: t + d, dur: 0.06, vol: 0.28 })); N({ t, dur: 0.18, vol: 0.1, type: 'highpass', f0: 4500 }); return 0.3;
    case 'atk:electric': for (let i = 0; i < 6; i++) T({ f0: i % 2 ? 700 : 1600, t: t + i * 0.035, dur: 0.035, vol: 0.2 }); N({ t, dur: 0.25, vol: 0.14, type: 'bandpass', f0: 3000, q: 2 }); return 0.3;
    case 'atk:ice': [2000, 2600, 3300].forEach((f, i) => T({ type: 'sine', f0: f, t: t + i * 0.07, dur: 0.18, vol: 0.18 })); N({ t, dur: 0.2, vol: 0.08, type: 'highpass', f0: 7000 }); return 0.35;
    case 'atk:mystic': T({ type: 'triangle', f0: 640, f1: 300, t, dur: 0.45, vol: 0.26, vib: [9, 25] }); T({ type: 'sine', f0: 960, f1: 450, t: t + 0.05, dur: 0.4, vol: 0.12, vib: [7, 30] }); return 0.5;
    case 'atk:earth': N({ t, dur: 0.3, vol: 0.38, type: 'lowpass', f0: 320, f1: 80 }); T({ f0: 95, f1: 45, t, dur: 0.25, vol: 0.3 }); return 0.35;
    default: T({ f0: 320, f1: 150, t, dur: 0.1, vol: 0.24 }); N({ t, dur: 0.07, vol: 0.12, type: 'bandpass', f0: 1500 }); return 0.15;
  }
}
export const sfxForElement = (el: string): SfxId => el === 'fire' ? 'atk:fire' : el === 'water' ? 'atk:water' : el === 'grass' ? 'atk:grass' : el === 'electric' ? 'atk:electric' : el === 'ice' ? 'atk:ice' : el === 'ghost' || el === 'psychic' ? 'atk:mystic' : el === 'ground' || el === 'rock' || el === 'bug' ? 'atk:earth' : 'atk:normal';

// ---------------- nhạc nền: ba bản nguyên bản, mỗi bản là chuỗi ô nhịp lặp ----------------
interface Theme { step: number; bars: number; roots: number[]; lead: number[][]; leadType: OscillatorType; leadVol: number; drums: 'rock' | 'four' | 'none'; arp?: boolean; thirds?: number[] }
const THEMES: Record<MusicMode, Theme> = {
  battle: { step: 0.2, bars: 8, roots: [45, 41, 48, 43, 45, 41, 40, 40], leadType: 'square', leadVol: 0.1, drums: 'rock', lead: [
    [69, 72, 76, 72, 69, 72, 76, 79], [77, 0, 76, 0, 72, 0, 69, 0], [72, 76, 79, 76, 72, 76, 79, 84], [83, 0, 79, 0, 74, 0, 71, 0],
    [69, 72, 76, 72, 69, 72, 76, 81], [77, 81, 77, 72, 77, 81, 77, 72], [76, 0, 80, 0, 83, 0, 80, 76], [76, 80, 83, 88, 0, 0, 0, 0]] },
  elite: { step: 0.16, bars: 8, roots: [50, 46, 43, 45, 50, 46, 43, 45], leadType: 'sawtooth', leadVol: 0.075, drums: 'four', lead: [
    [74, 77, 81, 77, 74, 77, 81, 86], [82, 0, 81, 82, 86, 0, 82, 79], [79, 82, 86, 82, 79, 82, 86, 91], [85, 0, 81, 0, 85, 0, 88, 0],
    [74, 81, 77, 81, 74, 81, 86, 81], [82, 86, 89, 86, 82, 86, 89, 94], [91, 90, 91, 86, 91, 90, 91, 86], [85, 88, 91, 97, 0, 0, 0, 0]] },
  calm: { step: 0.4167, bars: 4, roots: [57, 53, 60, 55], thirds: [3, 4, 4, 4], leadType: 'triangle', leadVol: 0.09, drums: 'none', arp: true, lead: [[], [], [], []] },
};
export const musicBarSeconds = (m: MusicMode) => THEMES[m].step * 8;
export const musicLoopSeconds = (m: MusicMode) => musicBarSeconds(m) * THEMES[m].bars;
/** Xếp lịch một ô nhịp của bản nhạc `mode` tại t. Mọi nốt kết thúc trong ô nhịp (đuôi ngắn) nên vòng lặp liền mạch. */
export function scheduleBar(ctx: BaseAudioContext, out: AudioNode, mode: MusicMode, bar: number, t: number): number {
  const th = THEMES[mode], b = bar % th.bars, s = th.step, root = th.roots[b];
  if (th.arp) {
    const offs = [0, th.thirds![b], 7, 12, 7, th.thirds![b], 0, 7];
    offs.forEach((o, i) => tone(ctx, out, { type: th.leadType, f0: mtof(root + 12 + o), t: t + i * s, dur: s * 1.6, vol: th.leadVol, att: 0.02 }));
    tone(ctx, out, { type: 'sine', f0: mtof(root - 12), t, dur: s * 7.6, vol: 0.12, att: 0.3 });
    return s * 8;
  }
  const bass = [0, 0, 12, 0, 0, 12, 0, 7];
  for (let i = 0; i < 8; i++) {
    const tt = t + i * s;
    tone(ctx, out, { type: 'triangle', f0: mtof(root + bass[i]), t: tt, dur: s * 0.9, vol: 0.2, att: 0.006 });
    const m = th.lead[b][i]; if (m) tone(ctx, out, { type: th.leadType, f0: mtof(m), t: tt, dur: s * 0.88, vol: th.leadVol, att: 0.006 });
    const kick = th.drums === 'four' ? i % 2 === 0 : i === 0 || i === 4 || (b % 2 === 1 && i === 7);
    if (kick) tone(ctx, out, { type: 'sine', f0: 150, f1: 45, t: tt, dur: 0.12, vol: 0.3 });
    if (i === 2 || i === 6) noise(ctx, out, { t: tt, dur: 0.1, vol: 0.12, type: 'bandpass', f0: 1800, q: 0.8 });
    if (i % 2 === 1 || th.drums === 'four') noise(ctx, out, { t: tt, dur: 0.035, vol: 0.05, type: 'highpass', f0: 7000 });
  }
  return s * 8;
}

/** Chuỗi master dùng chung (gain nhạc / gain hiệu ứng -> master -> compressor giới hạn -> đích). */
export function buildChain(ctx: BaseAudioContext, dest: AudioNode) {
  const music = ctx.createGain(), sfx = ctx.createGain(), master = ctx.createGain(), lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -8; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12; master.gain.value = 0.7;
  music.connect(master); sfx.connect(master); master.connect(lim); lim.connect(dest);
  return { music, sfx, master };
}

// ---------------- động cơ trực tiếp ----------------
interface Prefs { music: number; sfx: number; mute: boolean; bg: boolean; src: Record<MusicMode, MusicSource> }
const KEY = 'arena.audio';
const MIN_GAP: Partial<Record<SfxId, number>> = { hit: 0.05, click: 0.05, miss: 0.1, faint: 0.15, summon: 0.15, prompt: 0.3, 'atk:fire': 0.07, 'atk:water': 0.07, 'atk:grass': 0.07, 'atk:electric': 0.07, 'atk:ice': 0.07, 'atk:mystic': 0.08, 'atk:earth': 0.08, 'atk:normal': 0.06, bossAttack: 0.3, levelup: 0.25, revive: 0.2 };
export const MAX_VOICES = 14;
const SFX_BOOST = 1.8; // hiệu ứng nguồn khá nhỏ so với nhạc; limiter ở master giữ không vỡ tiếng

export class AudioEngine {
  ctx: AudioContext | null = null; private chain: ReturnType<typeof buildChain> | null = null;
  prefs: Prefs = { music: 0.25, sfx: 0.5, mute: false, bg: false, src: { battle: 'default', elite: 'default', calm: 'default' } };
  lib = new MusicLibrary(); private file: FileMusic | null = null; private chipFadeIn = false;
  locked = true; voices = 0; dropped = 0; played = 0;
  private last = new Map<string, number>(); private timer = 0; private mode: MusicMode = 'battle'; private cur: MusicMode | null = null;
  private nextT = 0; private bar = 0; private modeGains = new Map<MusicMode, GainNode>(); private holds = 0; private rnd = Math.random;
  onChange: () => void = () => {};
  constructor() {
    try { Object.assign(this.prefs, JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { /* mặc định */ }
    this.prefs.music = clamp01(Number(this.prefs.music)); this.prefs.sfx = clamp01(Number(this.prefs.sfx)); this.prefs.mute = !!this.prefs.mute; this.prefs.bg = !!this.prefs.bg;
    const sv = (this.prefs.src ?? {}) as Partial<Record<MusicMode, MusicSource>>; this.prefs.src = { battle: 'default', elite: 'default', calm: 'default' };
    for (const m of MODES) if (SOURCES.includes(sv[m] as MusicSource)) this.prefs.src[m] = sv[m] as MusicSource;
    void this.lib.load().then(() => this.onChange());
    const first = () => { this.unlock(); };
    window.addEventListener('pointerdown', first, { once: true }); window.addEventListener('keydown', first, { once: true });
    document.addEventListener('visibilitychange', () => this.onVis());
    window.addEventListener('keydown', (e) => { if ((e.key === 'm' || e.key === 'M') && !(e.target as HTMLElement)?.matches?.('input,select,textarea')) this.setMute(!this.prefs.mute); });
  }
  private save() { try { localStorage.setItem(KEY, JSON.stringify(this.prefs)); } catch { /* bỏ */ } this.onChange(); }
  /** Trình duyệt chặn âm thanh trước thao tác đầu tiên: gọi từ cử chỉ của người dùng. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; if (!AC) return;
      this.ctx = new AC(); this.chain = buildChain(this.ctx, this.ctx.destination); this.file = new FileMusic(this.ctx, this.chain.music, this.lib); this.applyVol();
    }
    void this.ctx.resume().then(() => { this.locked = this.ctx!.state !== 'running'; this.onChange(); this.startMusic(); });
  }
  private applyVol() { if (!this.chain || !this.ctx) return; const t = this.ctx.currentTime; this.chain.music.gain.setTargetAtTime(this.prefs.mute ? 0 : this.prefs.music, t, 0.05); this.chain.sfx.gain.setTargetAtTime(this.prefs.mute ? 0 : this.prefs.sfx * SFX_BOOST, t, 0.05); }
  setMusic(v: number) { this.prefs.music = clamp01(v); this.applyVol(); this.save(); }
  setSfx(v: number) { this.prefs.sfx = clamp01(v); this.applyVol(); this.save(); }
  setMute(m: boolean) { this.prefs.mute = m; this.applyVol(); this.save(); if (m) this.stopMusic(); else this.startMusic(); }
  /** Chọn nguồn nhạc cho một chế độ: Mặc định (file CC0) / 8-bit tự sinh / Nhạc của bạn (thư mục music/). */
  setSource(mode: MusicMode, src: MusicSource) { if (!SOURCES.includes(src)) return; this.prefs.src[mode] = src; this.save(); if (this.timer) this.pump(); }
  /** Chỉ để kiểm thử: bộ phân tích gắn sau chuỗi master (không đổi âm thanh). */
  tap(): AnalyserNode | null { if (!this.ctx || !this.chain) return null; if (!this.an) { this.an = this.ctx.createAnalyser(); this.an.fftSize = 2048; this.chain.master.connect(this.an); } return this.an; }
  private an: AnalyserNode | null = null;
  playing(): { key: string | null; mode: MusicMode } { return { key: this.file?.voice?.key ?? (this.cur ? 'chip:' + this.cur : null), mode: this.mode }; }
  planOf(mode: MusicMode): Plan { return this.lib.resolve(mode, this.prefs.src[mode]); }
  setBg(b: boolean) { this.prefs.bg = b; this.save(); this.onVis(); }
  private onVis() {
    if (!this.ctx) return;
    if (document.hidden && !this.prefs.bg) { this.stopMusic(); void this.ctx.suspend(); }
    else if (!document.hidden) void this.ctx.resume().then(() => { this.locked = this.ctx!.state !== 'running'; this.onChange(); this.startMusic(); });
  }
  /** Tạm tắt toàn bộ hiệu ứng (khi bắt kịp lịch sử / nhảy cảnh demo): các sự kiện trong lúc giữ sẽ im lặng. */
  hold<T>(fn: () => T): T { this.holds++; try { return fn(); } finally { this.holds--; } }
  get running() { return !!this.ctx && this.ctx.state === 'running' && !this.prefs.mute; }

  sfxPlay(id: SfxId) {
    if (!this.running || this.holds > 0 || !this.chain || !this.ctx) return;
    const now = this.ctx.currentTime, gap = MIN_GAP[id] ?? 0.12, lastT = this.last.get(id) ?? -9;
    if (now - lastT < gap) { this.dropped++; return; }
    if (this.voices >= MAX_VOICES) { this.dropped++; return; }
    this.last.set(id, now);
    const dur = playSfx(this.ctx, this.chain.sfx, id, now + 0.005, 0.94 + this.rnd() * 0.12);
    this.voices++; this.played++; setTimeout(() => { this.voices = Math.max(0, this.voices - 1); }, dur * 1000 + 100);
  }
  setMode(m: MusicMode) { this.mode = m; }
  private startMusic() {
    if (this.timer || !this.running || !this.chain || !this.ctx) return;
    this.cur = null; this.nextT = this.ctx.currentTime + 0.1; this.bar = 0;
    this.timer = window.setInterval(() => this.pump(), 80); this.pump();
  }
  private stopMusic() { if (this.timer) { clearInterval(this.timer); this.timer = 0; } this.file?.stop(0.2); this.cur = null; for (const g of this.modeGains.values()) g.disconnect(); this.modeGains.clear(); }
  private fadeChip() {
    if (!this.modeGains.size || !this.ctx) return; const t = this.ctx.currentTime;
    for (const g of this.modeGains.values()) { g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 1.2); setTimeout(() => g.disconnect(), 1800); }
    this.modeGains.clear(); this.cur = null; this.chipFadeIn = true;
  }
  private pump() {
    const ctx = this.ctx!; if (!this.chain || !this.file) return;
    const plan = this.lib.resolve(this.mode, this.prefs.src[this.mode]);
    if (plan.kind === 'file') { // nhạc từ file: giải mã lười, crossfade với bản đang phát
      this.fadeChip();
      if (this.file.voice?.key !== plan.key) void this.file.play(plan).then((ok) => { if (!ok && this.timer) this.pump(); });
      return;
    }
    if (this.file.voice || this.file.loading) { this.file.stop(1.2); this.chipFadeIn = true; }
    if (this.nextT < ctx.currentTime - 0.2) { this.nextT = ctx.currentTime + 0.1; this.bar = 0; this.cur = null; } // đồng hồ nhạc 8-bit đã cũ (vừa phát file): không xếp lịch dồn vào quá khứ
    while (this.nextT < ctx.currentTime + 0.5) {
      if (this.cur !== this.mode) { // đổi bản nhạc: mờ dần bản cũ, hiện dần bản mới ở ranh giới ô nhịp
        const old = this.cur ? this.modeGains.get(this.cur) : null; const t = Math.max(this.nextT, ctx.currentTime);
        if (old) { old.gain.setValueAtTime(old.gain.value, t); old.gain.linearRampToValueAtTime(0, t + 1.2); const og = old; setTimeout(() => og.disconnect(), 2500 + Math.max(0, t - ctx.currentTime) * 1000); for (const [k, v] of this.modeGains) if (v === og) this.modeGains.delete(k); }
        const g = ctx.createGain(); const fin = !!old || this.chipFadeIn; this.chipFadeIn = false; g.gain.setValueAtTime(fin ? 0.0001 : 1, t); if (fin) g.gain.linearRampToValueAtTime(1, t + 1.2); g.connect(this.chain.music); this.modeGains.set(this.mode, g);
        this.cur = this.mode; this.bar = 0;
      }
      this.nextT += scheduleBar(ctx, this.modeGains.get(this.cur!)!, this.cur!, this.bar++, this.nextT);
    }
  }
}
const clamp01 = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);

// ---------------- kiểm thử ngoại tuyến (không cần loa) ----------------
export interface RenderStats { peak: number; rms: number; nonSilent: number; samples: number; joinJump?: number; typicalJump?: number }
function stats(d: Float32Array): RenderStats {
  let peak = 0, sum = 0, ns = 0; for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; sum += d[i] * d[i]; if (a > 1e-4) ns++; }
  return { peak, rms: Math.sqrt(sum / d.length), nonSilent: ns / d.length, samples: d.length };
}
export async function renderSfx(id: SfxId): Promise<RenderStats> {
  const sr = 44100, ctx = new OfflineAudioContext(1, sr * 3, sr), ch = buildChain(ctx, ctx.destination); ch.sfx.gain.value = 1;
  playSfx(ctx, ch.sfx, id, 0.01, 1); return stats((await ctx.startRendering()).getChannelData(0));
}
/** Dựng 2 vòng nhạc liên tiếp (đúng như bộ xếp lịch trực tiếp) rồi đo bước nhảy biên độ tại chỗ nối so với bước nhảy thông thường. */
export async function renderMusic(mode: MusicMode): Promise<RenderStats> {
  const sr = 44100, L = musicLoopSeconds(mode), ctx = new OfflineAudioContext(1, Math.ceil(sr * (L * 2 + 1)), sr), ch = buildChain(ctx, ctx.destination); ch.music.gain.value = 1;
  let t = 0; const bars = THEMES[mode].bars; for (let b = 0; b < bars * 2; b++) t += scheduleBar(ctx, ch.music, mode, b, t);
  const d = (await ctx.startRendering()).getChannelData(0), st = stats(d.subarray(0, Math.floor(sr * L * 2)));
  const jmp = (a: number, b: number) => { let m = 0; for (let i = Math.max(1, a); i < b; i++) m = Math.max(m, Math.abs(d[i] - d[i - 1])); return m; };
  const j = Math.floor(sr * L); st.joinJump = jmp(j - 220, j + 220);
  const w = 441; let worst = 0, avg = 0, cnt = 0; for (let a = sr; a < sr * L - w; a += w * 7) { const m = jmp(a, a + w); worst = Math.max(worst, m); avg += m; cnt++; } st.typicalJump = worst;
  void avg; void cnt; return st;
}
