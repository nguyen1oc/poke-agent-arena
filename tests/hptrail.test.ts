import { describe, expect, it } from 'vitest';
import { HP_ANIM } from '../src/shared/config';
import { HpTrail } from '../src/shared/hptrail';

const H = HP_ANIM.holdMs, D = HP_ANIM.drainMs, CAP = HP_ANIM.holdCapMs;
const near = (a: number, b: number, e = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(e);

describe('vệt máu: một đòn', () => {
  it('phần tô tụt ngay, vệt giữ chỗ cũ trong holdMs rồi trượt mượt về giá trị mới', () => {
    const t = new HpTrail(1); expect(t.set(0.6, 1000)).toBe('hit');
    let s = t.sample(1000); near(s.fill, 0.6); near(s.trail, 1);                 // 0 ms: vệt từ 0,6 tới 1
    s = t.sample(1000 + 200); near(s.fill, 0.6); near(s.trail, 1);               // 200 ms: vẫn giữ
    s = t.sample(1000 + H); near(s.trail, 1);
    s = t.sample(1000 + H + D / 2); expect(s.trail).toBeLessThan(1); expect(s.trail).toBeGreaterThan(0.6);   // 600 ms: đang trượt
    const early = t.sample(1000 + H + 100).trail, mid = t.sample(1000 + H + 300).trail;
    expect(1 - early).toBeGreaterThan((early - mid) * 0.5);                      // ease-out: nhanh trước, chậm sau
    s = t.sample(1000 + H + D); near(s.trail, 0.6); expect(t.active(1000 + H + D)).toBe(false);   // 1100 ms: xong
  });
  it('đòn rất nhỏ vẫn có vệt (giá trị > 0); khi hết thì không còn hoạt ảnh', () => {
    const t = new HpTrail(1); t.set(0.995, 0); const s = t.sample(10); expect(s.trail).toBeGreaterThan(s.fill); expect(t.active(10)).toBe(true);
  });
});

describe('vệt máu: đánh liên tục', () => {
  it('đòn thứ hai trong lúc giữ: phần tô tụt tiếp, đầu vệt trắng giữ ở chỗ cũ, thời gian giữ được làm mới', () => {
    const t = new HpTrail(1); t.set(0.8, 0); t.set(0.5, 300);
    const s = t.sample(300); near(s.fill, 0.5); near(s.trail, 1);                // đầu vệt vẫn ở 1
    near(t.sample(300 + H - 1).trail, 1);                                        // giữ lại thêm ~400 ms tính từ đòn mới
    expect(t.sample(300 + H + D / 2).trail).toBeLessThan(1);
  });
  it('tổng thời gian giữ bị chặn ~1 s: đánh đều đặn không làm vệt đứng yên mãi', () => {
    const t = new HpTrail(1); let v = 1; for (let now = 0; now <= 3000; now += 100) { v = Math.max(0.05, v - 0.01); t.set(v, now); }
    // đòn đầu ở 0: sau 1000 ms vệt phải bắt đầu rời đầu cũ dù vẫn đang bị đánh
    const s = t.sample(3000); expect(s.trail).toBeLessThan(0.95);
    const t2 = new HpTrail(1); v = 1; for (let now = 0; now <= 900; now += 100) { v -= 0.01; t2.set(v, now); } near(t2.sample(900).trail, 1);   // trong 1 s vẫn giữ
  });
  it('đòn đến lúc đang trượt: tiếp tục từ vị trí hiện tại của vệt (không nhảy)', () => {
    const t = new HpTrail(1); t.set(0.5, 0); const at = H + 200, before = t.sample(at).trail;
    t.set(0.4, at); const after = t.sample(at); near(after.trail, before, 1e-6); near(after.fill, 0.4);
    expect(t.sample(at + D * 3).trail).toBeCloseTo(0.4, 5);
  });
});

describe('vệt máu: hồi máu, snap, chết', () => {
  it('hồi máu: dâng mượt, không có vệt trắng, kể cả khi đang có vệt', () => {
    const t = new HpTrail(1); t.set(0.3, 0); t.set(0.7, 100);
    let s = t.sample(100); near(s.fill, 0.3); near(s.trail, 0.3);                // chưa dâng, không vệt
    s = t.sample(100 + HP_ANIM.riseMs / 2); expect(s.fill).toBeGreaterThan(0.3); expect(s.fill).toBeLessThan(0.7); near(s.trail, s.fill);
    near(t.sample(100 + HP_ANIM.riseMs).fill, 0.7); expect(t.active(100 + HP_ANIM.riseMs)).toBe(false);
  });
  it('snap (tải lại, bắt kịp, boss mới): đặt ngay, không vệt', () => {
    const t = new HpTrail(1); t.set(0.2, 50, false); const s = t.sample(50); near(s.fill, 0.2); near(s.trail, 0.2); expect(t.active(50)).toBe(false);
    t.set(1, 60, false); near(t.sample(60).fill, 1);
  });
  it('chết/gục: trượt về 0 hẳn, rồi mới yên (để màn hạ boss chờ xong)', () => {
    const t = new HpTrail(0.4); t.set(0, 0); expect(t.active(H)).toBe(true); expect(t.sample(H + 10).trail).toBeGreaterThan(0);
    const s = t.sample(H + D); near(s.fill, 0); near(s.trail, 0); expect(t.active(H + D + 1)).toBe(false);
  });
  it('giá trị ngoài khoảng hoặc NaN được kẹp lại', () => {
    const t = new HpTrail(1); t.set(-5, 0, false); near(t.sample(0).fill, 0); t.set(NaN, 1, false); near(t.sample(1).fill, 0); t.set(9, 2, false); near(t.sample(2).fill, 1);
    void CAP;
  });
});
