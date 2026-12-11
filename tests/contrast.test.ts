import { describe, expect, it } from 'vitest';
import { ELEMENT_COLORS } from '../src/shared/config';
import { contrast, inkFor, unitFor } from '../src/client/pxui';

describe('độ tương phản chữ (tối thiểu 4,5:1)', () => {
  it('chữ trên huy hiệu hệ và tab tiêu đề', () => {
    for (const [el, bg] of Object.entries(ELEMENT_COLORS)) expect(contrast(bg, inkFor(bg)), el).toBeGreaterThanOrEqual(4.5);
    for (const bg of ['#ffd27a', '#9be8cc', '#aac4ff', '#ff9a9a', '#ffb23c', '#9fc0ff']) expect(contrast(bg, '#0a1038'), bg).toBeGreaterThanOrEqual(4.5); // tab / nhãn HP, GIÁP: chữ tối trên nền sáng
  });
  it('dòng nhật ký trên nền tối của khung', () => {
    const bg = '#0b1038';
    for (const fg of ['#eaf0ff', '#ffc2c2', '#ffeaa8', '#b8f5c8', '#8fa4e8', '#c3cdf5']) expect(contrast(fg, bg), fg).toBeGreaterThanOrEqual(4.5);
    for (const el of Object.values(ELEMENT_COLORS)) { // tên theo màu hệ, pha sáng 35% về trắng
      const m = (h: string) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * 0.35 + 255 * 0.65).toString(16).padStart(2, '0')).join('');
      expect(contrast(m(el), bg), el).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('đơn vị pixel HUD không bao giờ nhỏ hơn 2', () => { expect(unitFor(1024, 700)).toBeGreaterThanOrEqual(2); expect(unitFor(2560, 1440)).toBe(5); });
});
