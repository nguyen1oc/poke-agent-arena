// Mô hình vệt máu (thuần, theo thời gian): phần tô (fill) và vệt trắng (trail) của một thanh HP. Không dính DOM nên test được.
import { HP_ANIM } from './config';

export type TrailCfg = { holdMs: number; holdCapMs: number; drainMs: number; riseMs: number };
const easeOut = (p: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, p)), 3);
const EPS = 1e-4;

export class HpTrail {
  /** Giá trị đích (0..1). */
  v: number;
  private vd: number;        // giá trị tô đang hiển thị (dâng dần khi hồi máu)
  private riseFrom = 0; private riseStart = -1e12;
  private t0: number;        // điểm bắt đầu của vệt (vị trí cũ của đầu thanh)
  private holdStart = -1e12; private holdUntil = -1e12;
  constructor(v = 1, private cfg: TrailCfg = HP_ANIM) { this.v = this.vd = this.t0 = clamp01(v); }

  /** Đặt giá trị mới. animate=false (tải lại, bắt kịp lịch sử, boss mới) thì không có hoạt ảnh. Trả 'hit' nếu là mất máu, 'heal' nếu hồi. */
  set(value: number, now: number, animate = true): 'hit' | 'heal' | 'snap' | 'same' {
    const nv = clamp01(value);
    if (!animate) { this.v = this.vd = this.t0 = nv; this.holdStart = this.holdUntil = -1e12; this.riseStart = -1e12; return 'snap'; }
    if (Math.abs(nv - this.v) < EPS) return 'same';
    if (nv < this.v) { // mất máu: phần tô tụt ngay, vệt giữ chỗ cũ
      const cur = this.sample(now);
      const trailing = cur.trail > cur.fill + EPS;
      if (!trailing) { this.holdStart = now; this.t0 = cur.fill; }           // đợt mới: vệt bắt đầu từ chỗ phần tô vừa ở
      else if (now >= this.holdUntil) this.t0 = cur.trail;                    // đang trượt: tiếp tục từ vị trí hiện tại của vệt
      // đang giữ: đầu vệt cũ giữ nguyên (t0 không đổi)
      this.holdUntil = Math.max(now, Math.min(now + this.cfg.holdMs, this.holdStart + this.cfg.holdCapMs));
      this.v = this.vd = nv; this.riseStart = -1e12;
      return 'hit';
    }
    // hồi máu: phần tô dâng mượt, không vệt trắng
    const cur = this.sample(now);
    this.riseFrom = cur.fill; this.riseStart = now; this.v = nv; this.t0 = nv; this.holdStart = this.holdUntil = -1e12;
    return 'heal';
  }

  /** Vị trí hiện tại của phần tô và đầu vệt (trail >= fill). */
  sample(now: number): { fill: number; trail: number } {
    let fill = this.v;
    if (this.riseStart > -1e11) { const p = (now - this.riseStart) / this.cfg.riseMs; fill = p >= 1 ? this.v : this.riseFrom + (this.v - this.riseFrom) * easeOut(p); }
    else fill = this.vd;
    let trail = fill;
    if (this.t0 > this.v + EPS && this.holdUntil > -1e11) {
      if (now < this.holdUntil) trail = this.t0;
      else { const p = this.cfg.drainMs <= 0 ? 1 : (now - this.holdUntil) / this.cfg.drainMs; trail = p >= 1 ? this.v : this.t0 + (this.v - this.t0) * easeOut(p); }
    }
    return { fill, trail: Math.max(trail, fill) };
  }
  /** Còn hoạt ảnh đang chạy? */
  active(now: number): boolean { const s = this.sample(now); return s.trail > s.fill + EPS || Math.abs(s.fill - this.v) > EPS; }
}
const clamp01 = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);
