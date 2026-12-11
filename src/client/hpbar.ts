// Thanh HP dùng chung (boss, thẻ đội, thanh trên đầu sinh vật): phần tô + vệt trắng, chỉ đổi transform (scaleX), không gây layout mỗi khung hình.
import { HP_ANIM } from '../shared/config';
import { HpTrail } from '../shared/hptrail';

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export class HpBarView {
  /** Đồng hồ (ms); test có thể thay. */
  static now: () => number = () => performance.now();
  private static live = new Set<HpBarView>();
  /** Gọi mỗi khung hình: chỉ các thanh còn hoạt ảnh được cập nhật. */
  static tickAll() { const t = HpBarView.now(); for (const v of HpBarView.live) { v.draw(t); if (!v.model.active(t)) HpBarView.live.delete(v); } }
  static anyActive(): boolean { return HpBarView.live.size > 0; }

  readonly model: HpTrail; readonly trailEl: HTMLElement; readonly fillEl: HTMLElement; private w = 0; private wAt = -1e9; private last = '';
  /** host = phần tử "track" (đã có khung). Tạo hai lớp con nếu chưa có. */
  constructor(readonly host: HTMLElement, private widthPx?: () => number) {
    this.trailEl = host.querySelector(':scope > .hb-t') ?? Object.assign(document.createElement('i'), { className: 'hb-t' });
    this.fillEl = host.querySelector(':scope > .hb-f') ?? Object.assign(document.createElement('i'), { className: 'hb-f' });
    if (!this.trailEl.parentElement) host.append(this.trailEl, this.fillEl);
    this.model = new HpTrail(1, reduced() ? { ...HP_ANIM, drainMs: 0, riseMs: 0 } : HP_ANIM);
  }
  private width(t: number) { if (this.widthPx) return this.widthPx(); if (t - this.wAt > 500) { this.w = this.host.clientWidth; this.wAt = t; } return this.w; }
  /** Đặt giá trị 0..1. animate=false: không hoạt ảnh. Màu theo giá trị đích. */
  set(frac: number, animate = true, fainted = false) {
    const t = HpBarView.now(), kind = this.model.set(frac, t, animate && !!this.last);
    const cls = fainted ? 'f' : frac > 0.5 ? 'g' : frac > 0.2 ? 'y' : 'r';
    if (this.host.dataset.hp !== cls) this.host.dataset.hp = cls;
    if (kind === 'hit') { const drop = Math.max(0, this.prev - frac); if (drop >= HP_ANIM.bigHit && !reduced()) this.shake(); }
    this.prev = frac; this.last = 'x';
    this.draw(t); if (this.model.active(t)) HpBarView.live.add(this);
    return kind;
  }
  private prev = 1;
  private shake() { const h = this.host; h.classList.remove('shake'); void h.offsetWidth; h.classList.add('shake'); }
  private draw(t: number) {
    const s = this.model.sample(t), w = this.width(t) || 1, minT = HP_ANIM.minTrailPx / w;
    const trail = s.trail > s.fill + 1e-4 ? Math.max(s.trail, Math.min(1, s.fill + minT)) : s.fill;
    const key = s.fill.toFixed(4) + '|' + trail.toFixed(4); if (key === this.lastKey) return; this.lastKey = key;
    this.fillEl.style.transform = `scaleX(${s.fill})`; this.trailEl.style.transform = `scaleX(${trail})`;
  }
  private lastKey = '';
  /** Chưa còn vệt/hoạt ảnh (dùng để chờ thanh boss về 0 trước màn hạ boss). */
  settled(): boolean { return !this.model.active(HpBarView.now()); }
}
