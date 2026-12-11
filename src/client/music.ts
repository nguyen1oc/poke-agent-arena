// Nhạc nền từ file: bản CC0 tải sẵn (public/music) hoặc nhạc riêng của người dùng (thư mục music/). Giải mã lười, giữ tối đa
// bản đang phát + bản đang mờ dần. Lặp liền mạch bằng loopStart/loopEnd (intro phát một lần rồi nối vào vòng lặp đúng mẫu).
import type { MusicMode } from './audio';

export type MusicSource = 'default' | 'chip' | 'own';
export const SOURCES: MusicSource[] = ['default', 'chip', 'own'];
export const MODES: MusicMode[] = ['battle', 'elite', 'calm'];
/** RMS mục tiêu của nhạc file (đơn kênh): ngang nhạc 8-bit tự sinh (~0.055) nên mức âm lượng/hiệu ứng giữ nguyên tương quan. */
export const TARGET_RMS = 0.055;
export const MAX_BYTES = 40 * 1024 * 1024;

export interface Plan { kind: 'file' | 'chip'; src: MusicSource; key: string; title: string; urls: { intro?: string; loop: string } | null; note?: string }
const NAME = /^[a-z0-9-]{1,40}\.ogg$/;

export class MusicLibrary {
  manifest: Partial<Record<MusicMode, { intro?: string; loop: string; title: string }>> = {};
  own: Record<MusicMode, string | null> = { battle: null, elite: null, calm: null };
  failed = new Set<string>();
  async load() {
    try {
      const r = await fetch('/music/manifest.json'); if (r.ok) {
        const j = await r.json(); const t = j?.tracks ?? {};
        for (const m of MODES) { const e = t[m]; if (e && typeof e.loop === 'string' && NAME.test(e.loop) && (e.intro === undefined || (typeof e.intro === 'string' && NAME.test(e.intro)))) this.manifest[m] = { intro: e.intro, loop: e.loop, title: String(e.title ?? '').slice(0, 80) }; }
      }
    } catch { /* không có nhạc mặc định: dùng 8-bit */ }
    try {
      const r = await fetch('/user-music/list'); if (r.ok) { const j = await r.json(); for (const m of MODES) { const f = j?.[m]; this.own[m] = typeof f === 'string' && /^(battle|elite|calm)\.(ogg|mp3|wav)$/.test(f) ? f : null; } }
    } catch { /* không có */ }
  }
  has(mode: MusicMode, src: MusicSource): boolean { return src === 'chip' || (src === 'default' ? !!this.manifest[mode] : !!this.own[mode]); }
  /** Quy đổi lựa chọn thành kế hoạch phát; thiếu file hoặc giải mã lỗi thì lùi về mặc định rồi 8-bit. */
  resolve(mode: MusicMode, pref: MusicSource): Plan {
    const order: MusicSource[] = pref === 'chip' ? ['chip'] : pref === 'own' ? ['own', 'default', 'chip'] : ['default', 'chip'];
    for (const src of order) {
      if (src === 'chip') return { kind: 'chip', src, key: 'chip:' + mode, title: '8-bit tự sinh', urls: null, note: pref !== 'chip' ? 'chưa có file, dùng 8-bit' : undefined };
      if (src === 'own' && this.own[mode]) { const key = `own:${mode}:${this.own[mode]}`; if (!this.failed.has(key)) return { kind: 'file', src, key, title: this.own[mode]!, urls: { loop: '/user-music/' + mode } }; }
      const d = this.manifest[mode];
      if (src === 'default' && d) { const key = 'default:' + d.loop; if (!this.failed.has(key)) return { kind: 'file', src, key, title: d.title, urls: { intro: d.intro ? '/music/' + d.intro : undefined, loop: '/music/' + d.loop }, note: pref === 'own' ? 'chưa có file của bạn, dùng mặc định' : undefined }; }
    }
    return { kind: 'chip', src: 'chip', key: 'chip:' + mode, title: '8-bit tự sinh', urls: null };
  }
}

export function rmsOf(b: AudioBuffer): number {
  const n = Math.min(b.length, b.sampleRate * 30), step = 3; let s = 0, c = 0;
  for (let ch = 0; ch < b.numberOfChannels; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i += step) { s += d[i] * d[i]; c++; } }
  return c ? Math.sqrt(s / c) : 0;
}
export const levelGain = (rms: number) => (rms > 1e-4 ? Math.max(0.15, Math.min(3, TARGET_RMS / rms)) : 1);

interface Voice { key: string; fade: GainNode; srcs: AudioBufferSourceNode[] }
export class FileMusic {
  private cache = new Map<string, Promise<{ intro?: AudioBuffer; loop: AudioBuffer; gain: number } | null>>();
  voice: Voice | null = null; loading: string | null = null;
  constructor(private ctx: AudioContext, private out: AudioNode, private lib: MusicLibrary) {}
  private async fetchBuf(url: string): Promise<AudioBuffer> {
    const r = await fetch(url); if (!r.ok) throw new Error('http');
    const len = Number(r.headers.get('content-length') ?? 0); if (len > MAX_BYTES) throw new Error('big');
    const ab = await r.arrayBuffer(); if (ab.byteLength > MAX_BYTES) throw new Error('big');
    return this.ctx.decodeAudioData(ab);
  }
  private load(plan: Plan) {
    let p = this.cache.get(plan.key);
    if (!p) { p = (async () => { try { const u = plan.urls!; const loop = await this.fetchBuf(u.loop); const intro = u.intro ? await this.fetchBuf(u.intro) : undefined; return { intro, loop, gain: levelGain(rmsOf(loop)) }; } catch { return null; } })(); this.cache.set(plan.key, p); }
    return p;
  }
  /** Phát bản mới ngay khi giải mã xong; bản cũ mờ dần cùng lúc (crossfade). Trả false nếu giải mã lỗi. */
  async play(plan: Plan, fadeS = 1.6): Promise<boolean> {
    if (this.voice?.key === plan.key || this.loading === plan.key) return true;
    this.loading = plan.key;
    const d = await this.load(plan);
    if (this.loading !== plan.key) return true; // đã có yêu cầu mới hơn
    this.loading = null;
    if (!d) { this.lib.failed.add(plan.key); this.cache.delete(plan.key); return false; }
    const ctx = this.ctx, t = ctx.currentTime + 0.05;
    const fade = ctx.createGain(), level = ctx.createGain(); level.gain.value = d.gain; level.connect(fade); fade.connect(this.out);
    fade.gain.setValueAtTime(0, t); fade.gain.setValueCurveAtTime(Float32Array.from({ length: 24 }, (_, i) => Math.sin((i / 23) * Math.PI / 2)), t, fadeS);
    const srcs: AudioBufferSourceNode[] = []; let at = t;
    if (d.intro) { const s = ctx.createBufferSource(); s.buffer = d.intro; s.connect(level); s.start(at); srcs.push(s); at += d.intro.duration; }
    const s = ctx.createBufferSource(); s.buffer = d.loop; s.loop = true; s.loopStart = 0; s.loopEnd = d.loop.duration; s.connect(level); s.start(at); srcs.push(s);
    const old = this.voice; this.voice = { key: plan.key, fade, srcs };
    if (old) this.release(old, fadeS);
    this.evict(plan.key, old?.key);
    return true;
  }
  private release(v: Voice, fadeS: number) {
    const t = this.ctx.currentTime; v.fade.gain.cancelScheduledValues(t); v.fade.gain.setValueAtTime(v.fade.gain.value, t); v.fade.gain.linearRampToValueAtTime(0, t + fadeS);
    setTimeout(() => { for (const s of v.srcs) { try { s.stop(); } catch { /* đã dừng */ } s.disconnect(); } v.fade.disconnect(); if (this.voice?.key !== v.key) this.cache.delete(v.key); }, fadeS * 1000 + 300);
  }
  /** Mờ dần rồi dừng bản đang phát (khi chuyển sang nhạc tự sinh hoặc tắt tiếng). */
  stop(fadeS = 1.2) { const v = this.voice; this.voice = null; this.loading = null; if (v) this.release(v, fadeS); }
  private evict(keep: string, prev?: string) { for (const k of [...this.cache.keys()]) if (k !== keep && k !== prev) this.cache.delete(k); }
}
