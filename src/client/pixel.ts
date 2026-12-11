// Pixel-art sinh bằng code (không dùng tile/UI từ game): bảng màu giới hạn, không khử răng cưa, NearestFilter.
import * as THREE from 'three';
import type { Theme } from '../shared/config';
import { seededRng } from '../shared/rules';

export type RGB = [number, number, number];
export const hex = (c: string): RGB => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

/** Bề mặt pixel: ghi trực tiếp ImageData, không AA. */
export class Px {
  readonly canvas = document.createElement('canvas');
  private ctx: CanvasRenderingContext2D; private img: ImageData;
  constructor(readonly w: number, readonly h: number) {
    this.canvas.width = w; this.canvas.height = h;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })!; this.img = this.ctx.createImageData(w, h);
  }
  set(x: number, y: number, c: RGB | string, a = 255) {
    x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const k = (y * this.w + x) * 4; const col = typeof c === 'string' ? hex(c) : c;
    this.img.data[k] = col[0]; this.img.data[k + 1] = col[1]; this.img.data[k + 2] = col[2]; this.img.data[k + 3] = a;
  }
  get(x: number, y: number): RGB | null { const k = (y * this.w + x) * 4; return this.img.data[k + 3] ? [this.img.data[k], this.img.data[k + 1], this.img.data[k + 2]] : null; }
  rect(x: number, y: number, w: number, h: number, c: RGB | string) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  line(x0: number, y0: number, x1: number, y1: number, c: RGB | string) {
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx - dy;
    for (;;) { this.set(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 > -dy) { e -= dy; x0 += sx; } if (e2 < dx) { e += dx; y0 += sy; } }
  }
  disc(cx: number, cy: number, r: number, c: RGB | string, ry = r) { for (let y = -ry; y <= ry; y++) for (let x = -r; x <= r; x++) if ((x * x) / (r * r) + (y * y) / (ry * ry) <= 1) this.set(cx + x, cy + y, c); }
  flush() { this.ctx.putImageData(this.img, 0, 0); return this; }
  texture(repeat = false): THREE.CanvasTexture {
    this.flush(); const t = new THREE.CanvasTexture(this.canvas);
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  dataURL() { this.flush(); return this.canvas.toDataURL(); }
}

// ---------------- sàn đấu trường ----------------
/** Atlas 2 khung (512x256): khung 0 | khung 1. Mỗi texel sàn = 0.15 đơn vị thế giới. Ngoài đĩa = trong suốt. */
export const FLOOR_PX = 256, FLOOR_R = 118;
export function paintFloor(th: Theme, seed = 1): Px {
  const P = new Px(FLOOR_PX * 2, FLOOR_PX); const R = seededRng(seed * 977 + 13);
  const a = hex(th.floor.a), b = hex(th.floor.b), edge = hex(th.floor.edge), crack = hex(th.floor.crack), rune = hex(th.floor.rune), glow = hex(th.floor.glow);
  const cx = FLOOR_PX / 2, cy = FLOOR_PX / 2;
  // nền tile 16x16, xen kẽ a/b, có biến thể ngẫu nhiên mỗi tile
  const tileVar: number[] = []; for (let i = 0; i < 17 * 17; i++) tileVar.push(R());
  const cracks = new Set<number>(); // pixel vết nứt (nhấp nháy giữa 2 khung)
  for (let k = 0; k < 40; k++) { let x = Math.floor(R() * FLOOR_PX), y = Math.floor(R() * FLOOR_PX); const len = 6 + Math.floor(R() * 16); for (let s = 0; s < len; s++) { cracks.add(y * FLOOR_PX + x); x += Math.floor(R() * 3) - 1; y += Math.floor(R() * 3) - 1; } }
  const runes: [number, number][] = []; // dấu rune quanh vòng
  for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2; runes.push([Math.round(cx + Math.cos(t) * 78), Math.round(cy + Math.sin(t) * 78)]); }
  const isRune = new Map<number, number>();
  for (const [rx, ry] of runes) for (let j = -2; j <= 2; j++) for (let i = -1; i <= 1; i++) if (i === 0 || Math.abs(j) === 2 || (j === 0)) isRune.set((ry + j) * FLOOR_PX + rx + i, 1);
  for (let f = 0; f < 2; f++) {
    for (let y = 0; y < FLOOR_PX; y++) for (let x = 0; x < FLOOR_PX; x++) {
      const dx = x - cx + 0.5, dy = y - cy + 0.5, d = Math.hypot(dx, dy); if (d > FLOOR_R) continue;
      const tx = Math.floor(x / 16), ty = Math.floor(y / 16), v = tileVar[ty * 17 + tx];
      let c: RGB = ((tx + ty) & 1) ? a : b;
      if (v > 0.78) c = mix(c, [255, 255, 255], 0.06); else if (v < 0.2) c = mix(c, [0, 0, 0], 0.1);
      const gx = x % 16, gy = y % 16;
      if (gx === 0 || gy === 0) c = mix(c, [0, 0, 0], 0.28);          // vữa/khe tile
      else if (gx === 1 || gy === 1) c = mix(c, [255, 255, 255], 0.07); // mép sáng
      if (bayer(x, y) < 0.12 && v > 0.5) c = mix(c, [0, 0, 0], 0.08);   // dither nhiễu
      if (d > FLOOR_R - 4) c = d > FLOOR_R - 1.5 ? edge : mix(edge, a, 0.35);
      else if (d > FLOOR_R - 6) c = mix(c, edge, 0.5);
      // vòng trung tâm
      const ring = (r: number) => Math.abs(d - r) < 1;
      if ((ring(30) || ring(58) || ring(96)) && (Math.floor(Math.atan2(dy, dx) * 8) & 1) === 0 || ring(30) && d < 31) c = mix(c, rune, f === 0 ? 0.75 : 0.55);
      if (isRune.has(y * FLOOR_PX + x)) c = mix(c, rune, f === 0 ? 0.85 : 0.5);
      if (Math.abs(dx) + Math.abs(dy) < 9) c = (Math.abs(dx) + Math.abs(dy) < 4) ? glow : mix(c, rune, 0.7); // kim cương giữa
      if (cracks.has(y * FLOOR_PX + x) && d < FLOOR_R - 6 && d > 14) c = (th.moat.kind === 'lava') ? (f === 0 ? glow : crack) : mix(c, crack, 0.85);
      P.set(x + f * FLOOR_PX, y, c);
    }
  }
  // sea: vũng nước nhỏ nhấp nháy; storm: mảng băng; psychic: lưới sáng
  const dec = seededRng(seed * 31 + 7);
  const spots = th.moat.kind === 'water' || th.moat.kind === 'ice' ? 9 : 0;
  for (let s = 0; s < spots; s++) {
    const ang = dec() * 6.28, rr = 30 + dec() * 70, px = Math.round(cx + Math.cos(ang) * rr), py = Math.round(cy + Math.sin(ang) * rr), w = 6 + Math.floor(dec() * 8), h = 3 + Math.floor(dec() * 4);
    for (let f = 0; f < 2; f++) for (let j = -h; j <= h; j++) for (let i = -w; i <= w; i++) if ((i * i) / (w * w) + (j * j) / (h * h) <= 1) {
      const col = hex(th.moat.colors[(f + ((i + j) & 1) + (j < 0 ? 0 : 1)) % 3 + (j < -h / 2 ? 0 : 1)]);
      P.set(px + i + f * FLOOR_PX, py + j, col);
    }
  }
  return P;
}

// ---------------- hào / mặt nước dung nham / mây ----------------
export const MOAT_PX = 64;
export function paintMoat(th: Theme, seed = 1): Px {
  const P = new Px(MOAT_PX * 2, MOAT_PX); const R = seededRng(seed * 131 + 5);
  const [c0, c1, c2, c3] = th.moat.colors.map(hex) as [RGB, RGB, RGB, RGB];
  const blobs: [number, number, number][] = []; for (let i = 0; i < 14; i++) blobs.push([R() * MOAT_PX, R() * MOAT_PX, 3 + R() * 7]);
  for (let f = 0; f < 2; f++) for (let y = 0; y < MOAT_PX; y++) for (let x = 0; x < MOAT_PX; x++) {
    let c = c3; const kind = th.moat.kind;
    if (kind === 'water') {
      const w = Math.sin((x + f * 4) * 0.35 + Math.sin(y * 0.22) * 2) + Math.sin(y * 0.5 + (x + f * 3) * 0.1);
      c = w > 1.35 ? c0 : w > 0.5 ? c1 : w > -0.6 ? c2 : c3;
    } else if (kind === 'lava') {
      let best = 0; for (const [bx, by, br] of blobs) { for (const ox of [-MOAT_PX, 0, MOAT_PX]) for (const oy of [-MOAT_PX, 0, MOAT_PX]) { const d = Math.hypot(x - bx - ox - f * 2, y - by - oy) / br; best = Math.max(best, 1 - d); } }
      c = best > 0.75 ? c0 : best > 0.4 ? c1 : best > 0.05 ? c2 : c3;
    } else if (kind === 'cloud') {
      const w = Math.sin(x * 0.2 + y * 0.3 + f) + Math.sin(x * 0.11 - y * 0.2) * 1.2 + Math.sin(y * 0.6 + f * 0.5);
      c = w > 1.4 ? c0 : w > 0.4 ? c1 : w > -0.8 ? c2 : c3;
    } else if (kind === 'ice') {
      const cell = Math.floor(x / 16) * 7 + Math.floor(y / 16) * 13; const v = ((cell * 2654435761) >>> 0) / 4294967296;
      c = v > 0.66 ? c0 : v > 0.33 ? c1 : c2; if (x % 16 === 0 || y % 16 === 0) c = c3; if ((x * 7 + y * 3 + f) % 29 === 0) c = c0;
    } else { c = ((x * 73 + y * 151) % 97 === 0 && f === 0) || ((x * 73 + y * 151) % 89 === 0 && f === 1) ? hex('#d8c8ff') : (R() < 0.04 ? c1 : (y % 8 < 4 ? c3 : c2)); }
    P.set(x + f * MOAT_PX, y, c);
  }
  return P;
}

// ---------------- vách đá dưới đấu trường ----------------
export function paintCliff(th: Theme, seed = 1): Px {
  const P = new Px(64, 48); const R = seededRng(seed * 17 + 3); const cs = th.cliff.map(hex) as [RGB, RGB, RGB];
  for (let y = 0; y < 48; y++) for (let x = 0; x < 64; x++) {
    const row = Math.floor(y / 8), off = (row & 1) * 8; const bx = (x + off) % 16;
    let c = cs[(Math.floor((x + off) / 16) + row * 2) % 3 === 0 ? 0 : 1]; if (y < 4) c = mix(cs[0], [255, 255, 255], 0.15);
    if (bx === 0 || y % 8 === 7) c = cs[2]; else if (y % 8 === 0) c = mix(c, [255, 255, 255], 0.1);
    if (R() < 0.05) c = cs[2]; if (y > 36) c = mix(c, cs[2], (y - 36) / 16);
    P.set(x, y, c);
  }
  return P;
}

// ---------------- bầu trời ----------------
/** Dải màu có dither, chi tiết theo kiểu. Rộng wide (lặp ngang), cao h. */
export function paintSky(th: Theme, wide: number, h: number, seed = 1): Px {
  const P = new Px(wide, h); const R = seededRng(seed * 53 + 11); const cols = th.sky.map(hex);
  for (let y = 0; y < h; y++) for (let x = 0; x < wide; x++) {
    const t = (y / h) * (cols.length - 1); const i = Math.min(cols.length - 2, Math.floor(t)); const f = t - i;
    P.set(x, y, f > bayer(x, y) * 0.9 + 0.05 ? cols[i + 1] : cols[i]);
  }
  const mid = hex(th.ambientColor);
  const star = (x: number, y: number, c: RGB) => { P.set(x, y, c); if (R() < 0.2) { P.set(x + 1, y, c); P.set(x - 1, y, c); P.set(x, y + 1, c); P.set(x, y - 1, c); } };
  // mây: vẽ vào mặt nạ rồi tô; hai hàng đáy của từng cột đậm hơn (không tô thành dải chữ nhật)
  const cloud = (cx: number, cy: number, w: number, c1: RGB, c2: RGB) => {
    const m = new Set<number>(); const k = (x: number, y: number) => y * 4096 + x;
    for (let i = 0; i < 5; i++) {
      const ox = Math.round(cx + (i - 2) * (w / 5)), rr = Math.round(w / 6 + R() * 5), oy = cy - Math.round(R() * 4), ry = Math.max(3, Math.round(rr * 0.6));
      for (let y = -ry; y <= ry; y++) for (let x = -rr; x <= rr; x++) if ((x * x) / (rr * rr) + (y * y) / (ry * ry) <= 1 && ox + x >= 0 && oy + y >= 0) m.add(k(ox + x, oy + y));
    }
    for (const key of m) { const x = key % 4096, y = Math.floor(key / 4096); P.set(x, y, m.has(k(x, y + 2)) ? c1 : c2); }
  };
  const kind = th.skyKind;
  const wrapX = (x: number) => ((x % wide) + wide) % wide;
  if (kind === 'space' || kind === 'shadow') for (let i = 0; i < wide / 5; i++) star(Math.floor(R() * wide), Math.floor(R() * h * 0.75), i % 7 === 0 ? hex('#ffffff') : cols[cols.length - 1]);
  if (kind === 'space') for (let k = 0; k < 3; k++) { const px = Math.floor(R() * wide), py = 20 + Math.floor(R() * 80), rr = 6 + Math.floor(R() * 12); P.disc(px, py, rr, mix(cols[3], [255, 140, 220], 0.4)); P.disc(px - 2, py - 2, Math.round(rr * 0.6), mix(cols[4], [255, 200, 240], 0.5)); for (let x = -rr - 6; x <= rr + 6; x++) P.set(wrapX(px + x), py + Math.round(x * 0.15), mid); }
  if (kind === 'shadow') { P.disc(Math.floor(wide * 0.7), 46, 16, hex('#d8c8f0')); P.disc(Math.floor(wide * 0.7) + 6, 42, 14, cols[4]); }
  if (kind === 'sky') { const sx = Math.floor(wide * 0.3); P.disc(sx, 40, 14, hex('#fff6c8')); P.disc(sx, 40, 10, hex('#ffffff')); for (let k = 0; k < 9; k++) cloud(Math.floor(R() * wide), 30 + Math.floor(R() * 120), 50 + Math.floor(R() * 60), hex('#ffffff'), hex('#d8e4f4')); }
  if (kind === 'storm') for (let k = 0; k < 10; k++) cloud(Math.floor(R() * wide), 20 + Math.floor(R() * 110), 60 + Math.floor(R() * 70), hex('#5a6a96'), hex('#3a4670'));
  if (kind === 'sea') { P.disc(Math.floor(wide * 0.6), h - 70, 12, hex('#fff0b8')); for (let k = 0; k < 6; k++) cloud(Math.floor(R() * wide), 30 + Math.floor(R() * 90), 40 + Math.floor(R() * 40), hex('#e8f4fc'), hex('#a8c8e0')); }
  if (kind === 'fire') { // núi lửa chân trời + khói
    for (let k = 0; k < 7; k++) { const bx = Math.floor((k + R() * 0.5) * wide / 7), bh = 40 + Math.floor(R() * 60), bw = 50 + Math.floor(R() * 40); for (let x = -bw; x <= bw; x++) { const hh = Math.round(bh * (1 - Math.abs(x) / bw)); for (let y = 0; y < hh; y++) P.set(wrapX(bx + x), h - 20 - y, y > hh - 3 && Math.abs(x) < bw * 0.2 ? hex('#ff9030') : hex('#1c0c14')); } }
    for (let k = 0; k < 8; k++) cloud(Math.floor(R() * wide), 20 + Math.floor(R() * 70), 60 + Math.floor(R() * 60), hex('#4a1c1c'), hex('#2a1014'));
  }
  return P;
}

// ---------------- đạo cụ (billboard pixel) ----------------
export interface PropArt { px: Px; frames: number; w: number; h: number }
export function paintProp(kind: string, th: Theme, seed: number): PropArt {
  const R = seededRng(seed * 7 + 1); const st = th.prop.stone.map(hex) as [RGB, RGB, RGB], cr = th.prop.crystal.map(hex) as [RGB, RGB, RGB], fl = th.prop.flame.map(hex) as [RGB, RGB, RGB];
  const dark: RGB = [12, 10, 24];
  const outline = (P: Px) => { // viền tối quanh hình (kiểu sprite)
    const w = P.w, h = P.h; const mask: [number, number][] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!P.get(x, y)) { if (P.get(x - 1, y) || P.get(x + 1, y) || P.get(x, y - 1) || P.get(x, y + 1)) mask.push([x, y]); }
    for (const [x, y] of mask) P.set(x, y, dark);
  };
  if (kind === 'pillar') {
    const w = 20, h = 52, P = new Px(w, h);
    for (let y = 6; y < h - 4; y++) for (let x = 4; x < w - 4; x++) P.set(x, y, x < 8 ? st[0] : x > w - 9 ? st[2] : st[1]);
    for (let y = 10; y < h - 8; y += 9) for (let x = 4; x < w - 4; x++) P.set(x, y, st[2]);
    for (let x = 2; x < w - 2; x++) { P.set(x, 2, st[0]); P.set(x, 3, st[1]); P.set(x, 4, st[1]); P.set(x, 5, st[2]); P.set(x, h - 8, st[1]); P.set(x, h - 7, st[2]); }
    P.rect(1, h - 6, w - 2, 4, st[1]); P.rect(1, h - 3, w - 2, 1, st[2]);
    for (let i = 0; i < 10; i++) P.set(5 + Math.floor(R() * 10), 12 + Math.floor(R() * 30), st[2]);
    P.rect(7, 0, 6, 2, cr[1]); P.set(9, 0, cr[0]); P.set(10, 0, cr[0]); // ngọn sáng
    outline(P); return { px: P, frames: 1, w, h };
  }
  if (kind === 'crystal') {
    const w = 30, h = 40, P = new Px(w, h);
    const shard = (bx: number, bh: number, bw: number) => { for (let y = 0; y < bh; y++) { const half = Math.max(1, Math.round((bw / 2) * (y < bh * 0.3 ? y / (bh * 0.3) : 1 - (y - bh * 0.3) / (bh * 1.0) * 0.15))); for (let x = -half; x <= half; x++) P.set(bx + x, h - 3 - bh + y, x < -half / 3 ? cr[0] : x > half / 3 ? cr[2] : cr[1]); } };
    shard(15, 34, 12); shard(7, 22, 8); shard(23, 26, 9); P.set(14, 7, [255, 255, 255]); P.set(15, 7, [255, 255, 255]); P.set(6, 18, [255, 255, 255]);
    P.rect(3, h - 3, 24, 3, st[1]); P.rect(3, h - 1, 24, 1, st[2]); outline(P); return { px: P, frames: 1, w, h };
  }
  if (kind === 'torch') {
    const w = 18, h = 40, F = 4, P = new Px(w * F, h);
    for (let f = 0; f < F; f++) {
      const ox = f * w; P.rect(ox + 7, 16, 4, 20, st[1]); P.rect(ox + 7, 16, 1, 20, st[0]); P.rect(ox + 10, 16, 1, 20, st[2]); P.rect(ox + 3, 34, 12, 4, st[1]); P.rect(ox + 3, 37, 12, 1, st[2]);
      P.rect(ox + 4, 12, 10, 4, st[1]); P.rect(ox + 4, 15, 10, 1, st[2]); // chén lửa
      const sway = [0, 1, 0, -1][f], hgt = [11, 13, 12, 14][f];
      for (let y = 0; y < hgt; y++) { const half = Math.max(0, Math.round((y < 3 ? y + 1 : hgt - y) * 0.7)); for (let x = -half; x <= half; x++) P.set(ox + 9 + x + (y > hgt / 2 ? sway : 0), 11 - y, Math.abs(x) <= half / 3 && y > 2 ? fl[0] : y > hgt * 0.6 ? fl[2] : fl[1]); }
    }
    for (let f = 0; f < F; f++) { const sub = new Px(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = P.get(f * w + x, y); if (c) sub.set(x, y, c); } outline(sub); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = sub.get(x, y); if (c) P.set(f * w + x, y, c); } }
    return { px: P, frames: F, w, h };
  }
  if (kind === 'rock') {
    const w = 28, h = 20, P = new Px(w, h);
    for (let y = 2; y < h - 1; y++) for (let x = 0; x < w; x++) { const dx = (x - w / 2) / (w / 2), dy = (y - h * 0.55) / (h * 0.5); if (dx * dx + dy * dy < 1 - R() * 0.12) P.set(x, y, dx < -0.2 && dy < 0.2 ? st[0] : dx > 0.3 || dy > 0.4 ? st[2] : st[1]); }
    for (let i = 0; i < 5; i++) P.set(6 + Math.floor(R() * 16), 6 + Math.floor(R() * 9), st[2]); outline(P); return { px: P, frames: 1, w, h };
  }
  if (kind === 'coral') {
    const w = 30, h = 36, P = new Px(w, h);
    const branch = (x: number, y: number, ang: number, len: number, depth: number) => { if (depth < 0 || len < 2) return; for (let i = 0; i < len; i++) { x += Math.cos(ang); y += Math.sin(ang); P.set(x, y, cr[1]); P.set(x + 1, y, cr[2]); P.set(x - 1, y, cr[0]); } branch(x, y, ang - 0.6, Math.floor(len * 0.7), depth - 1); branch(x, y, ang + 0.6, Math.floor(len * 0.7), depth - 1); };
    branch(15, h - 4, -Math.PI / 2, 12, 3); P.rect(5, h - 4, 20, 4, st[1]); P.rect(5, h - 1, 20, 1, st[2]); outline(P); return { px: P, frames: 1, w, h };
  }
  if (kind === 'cloud') {
    const w = 46, h = 22, P = new Px(w, h); const c1: RGB = [255, 255, 255], c2: RGB = mix(cr[0], [190, 205, 235], 0.6);
    for (let i = 0; i < 5; i++) P.disc(8 + i * 7, 12 - (i % 2) * 3, 7, c1, 6); for (let x = 2; x < w - 2; x++) for (let y = 14; y < 19; y++) P.set(x, y, y > 16 ? c2 : c1);
    outline(P); return { px: P, frames: 1, w, h };
  }
  // spike (băng/obsidian)
  const w = 26, h = 44, P = new Px(w, h);
  const sp = (bx: number, bh: number, bw: number) => { for (let y = 0; y < bh; y++) { const half = Math.round((bw / 2) * (y / bh)); for (let x = -half; x <= half; x++) P.set(bx + x, h - 3 - bh + y, x < 0 ? st[0] : x > half / 2 ? st[2] : cr[1]); } };
  sp(13, 40, 10); sp(5, 24, 7); sp(21, 28, 8); P.set(13, 6, [255, 255, 255]); P.rect(2, h - 3, 22, 3, st[1]); outline(P); return { px: P, frames: 1, w, h };
}

/** Bóng pixel cứng (ellipse nhị phân). */
export function paintShadow(w = 24, h = 12): Px {
  const P = new Px(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (x + 0.5 - w / 2) / (w / 2), dy = (y + 0.5 - h / 2) / (h / 2), d = dx * dx + dy * dy; if (d <= 1 && (d < 0.55 || bayer(x, y) > d - 0.5)) P.set(x, y, [6, 6, 20], 255); }
  return P;
}

/** Mảnh nhỏ cho hạt môi trường: bông tuyết/đốm than/bong bóng... (bitmap 5x5 chữ -> data). */
export const AMBIENT_SIZE: Record<string, number> = { snow: 2, ember: 2, bubble: 3, star: 2, feather: 3, wisp: 3 };

// ---------------- viên nang (Poké Ball pixel) cho subagent đang chờ chọn Pokémon ----------------
const BALL_ROWS = [
  '....dddddddd....',
  '..ddrrrrrrrrdd..',
  '.drrrhhrrrrrrrd.',
  '.drrhhrrrrrrrrd.',
  'drrrhrrrrrrrrrrd',
  'drrrrrrrrrrrrrrd',
  'drrrrrrrrrrrrrrd',
  'dddddddddddddddd',
  'ddddddwwwwdddddd',
  'dwwwwwwwwwwwwwwd',
  'dwwwwwwwwwwwwwsd',
  'dwwwwwwwwwwwwssd',
  '.dwwwwwwwwwwssd.',
  '.dwwwwwwwwwsssd.',
  '..ddwwwwwsssdd..',
  '....dddddddd....',
];
/** Viên nang 16x16: nửa trên đỏ, nửa dưới trắng, nút giữa. Trả Px (có thể lấy texture hoặc dataURL). */
export function paintBall(): Px {
  const P = new Px(16, 16);
  const pal: Record<string, RGB> = { d: hex('#14122a'), r: hex('#e8404a'), h: hex('#ff9aa0'), w: hex('#f4f4ff'), s: hex('#b4b8d8') };
  BALL_ROWS.forEach((row, y) => { for (let x = 0; x < 16; x++) { const ch = row[x]; if (ch && ch !== '.') P.set(x, y, pal[ch]); } });
  // nút giữa
  P.rect(6, 7, 4, 3, hex('#14122a')); P.rect(7, 8, 2, 1, hex('#f4f4ff'));
  return P;
}
let ballUrl = '';
export const ballURL = () => (ballUrl ||= paintBall().dataURL());
