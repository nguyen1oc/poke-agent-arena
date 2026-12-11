// Tài nguyên giao diện pixel sinh bằng code: khung hộp thoại 9-slice, biểu tượng 8x8, huy hiệu hệ.
import { ELEMENT_COLORS, type Element } from '../shared/config';

function canvasOf(w: number, h: number) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/** Khung 9-slice bo góc kiểu bậc thang: vạch ngoài sáng, vạch xanh trong, một lớp bóng, rồi nền. Pixel sắc nét, không gradient/blur.
 *  slice = độ dày viền (pixel nghệ thuật) và cũng là bán kính góc. */
export interface FrameSpec { fill: string; pale: string; blue: string; shade?: string; slice?: number }
export function frameURL(o: FrameSpec): string {
  const R = o.slice ?? 4, S = R * 3, c = canvasOf(S, S), g = c.getContext('2d')!;
  const layers = [o.pale, o.blue, o.shade ?? o.fill, o.fill];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const cx = x < R ? R : x >= S - R ? S - R : -1, cy = y < R ? R : y >= S - R ? S - R : -1;
    let depth: number;
    if (cx >= 0 && cy >= 0) depth = R - Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    else depth = Math.min(x + 0.5, y + 0.5, S - x - 0.5, S - y - 0.5);
    if (depth < 0) continue;
    g.fillStyle = layers[Math.min(layers.length - 1, Math.floor(depth))]; g.fillRect(x, y, 1, 1);
  }
  return c.toDataURL();
}

/** Khung 3x3 cho thanh trên đầu sinh vật: viền 1 pixel, 4 góc trong suốt (góc bo), lòng là nền thanh. */
export function plateFrame(outline: string, track: string): string {
  const c = canvasOf(3, 3), g = c.getContext('2d')!;
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { if ((x === 1) === (y === 1) && !(x === 1 && y === 1)) continue; g.fillStyle = x === 1 && y === 1 ? track : outline; g.fillRect(x, y, 1, 1); }
  return c.toDataURL();
}

const ICONS: Record<string, { pal: Record<string, string>; rows: string[] }> = {
  ball: { pal: { r: '#ff4d5e', h: '#ffc0c8', w: '#f4f6ff', d: '#1a1030' }, rows: ['..dddd..', '.drrrrd.', 'drhrrrrd', 'dddwwddd', 'dwwwwwwd', 'dwwwwwwd', '.dwwwwd.', '..dddd..'] },
  gear: { pal: { y: '#dfe8ff', d: '#6a7ac0' }, rows: ['...yy...', '.y.yy.y.', '..yyyy..', 'yyyddyyy', 'yyyddyyy', '..yyyy..', '.y.yy.y.', '...yy...'] },
  list: { pal: { y: '#dfe8ff' }, rows: ['........', 'yyyyyyyy', '........', 'yyyyyyyy', '........', 'yyyyyyyy', '........', '........'] },
  play: { pal: { y: '#ffe45c' }, rows: ['.y......', '.yy.....', '.yyy....', '.yyyy...', '.yyy....', '.yy.....', '.y......', '........'] },
  heart: { pal: { r: '#ff4d5e', h: '#ffb3bb', d: '#7a1a2a' }, rows: ['.dd..dd.', 'drrddrrd', 'rhrrrrrr', 'rrrrrrrr', 'drrrrrrd', '.drrrrd.', '..drrd..', '...dd...'] },
  star: { pal: { y: '#ffe45c', h: '#fff6b0', d: '#a8741a' }, rows: ['...yy...', '...yy...', 'yyyhyyyy', '.yyyyyy.', '..yyyy..', '.yyddyy.', '.yd..dy.', '........'] },
  bolt: { pal: { y: '#5ab4ff', h: '#c8e8ff', d: '#1a4a9a' }, rows: ['....yy..', '...yyh..', '..yyh...', '.yyyyyy.', '..hyyy..', '...yy...', '...y....', '..d.....'] },
  sword: { pal: { s: '#dfe8ff', h: '#ffffff', b: '#a8741a', d: '#5a6a9a' }, rows: ['......hs', '.....hsd', '....hsd.', '.b.hsd..', '.bhsd...', '..bd....', '.bb.....', 'bb......'] },
  skull: { pal: { w: '#f0f0ff', d: '#2a2f55' }, rows: ['.wwwwww.', 'wwwwwwww', 'wddwwddw', 'wddwwddw', 'wwwddwww', '.wwwwww.', '.wdwdwd.', '.wwwwww.'] },
  shield: { pal: { s: '#8ab0ff', h: '#d8e8ff', d: '#2a4a9a' }, rows: ['dddddddd', 'dhhssssd', 'dhssssSd', 'dssssssd', '.dssssd.', '.dssssd.', '..dssd..', '...dd...'] },
  crown: { pal: { y: '#ffe45c', d: '#a8741a', r: '#ff4d5e' }, rows: ['y..yy..y', 'yy.yy.yy', 'yyyyyyyy', 'yyryyryy', 'yyyyyyyy', 'dddddddd', '........', '........'] },
  token: { pal: { y: '#ffd05c', h: '#fff0a8', d: '#a8741a' }, rows: ['..dddd..', '.dyyyyd.', 'dyhhyyyd', 'dyhyyyyd', 'dyyyyydd', 'dyyyydyd', '.dyyyyd.', '..dddd..'] },
};
export function iconURL(name: string): string {
  const ic = ICONS[name]; const c = canvasOf(8, 8), g = c.getContext('2d')!;
  ic.rows.forEach((row, y) => [...row].forEach((ch, x) => { const col = ic.pal[ch] ?? ic.pal[ch.toLowerCase()]; if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } }));
  return c.toDataURL();
}

/** Biểu tượng hệ 5x5 (trắng) cho nắp thanh máu trên đầu sinh vật. */
const TYPE_ICON: Record<string, string[]> = {
  fire: ['..x..', '.xx..', 'xxxx.', 'xxxxx', '.xxx.'], water: ['..x..', '.xxx.', 'xxxxx', 'xxxxx', '.xxx.'], grass: ['.xxxx', 'xxxx.', 'xxx..', 'xx...', 'x....'],
  electric: ['..xx.', '.xx..', 'xxxxx', '..xx.', '.xx..'], ice: ['..x..', 'x.x.x', '.xxx.', 'x.x.x', '..x..'], psychic: ['.xxx.', 'x...x', 'x.x.x', 'x...x', '.xxx.'],
  dragon: ['x...x', 'xx.xx', 'xxxxx', '.xxx.', '..x..'], fighting: ['xx.xx', 'xxxxx', 'xxxxx', '.xxx.', '.xxx.'], ghost: ['.xxx.', 'xxxxx', 'x.x.x', 'xxxxx', 'x.x.x'],
  dark: ['.xxx.', 'xx...', 'xx...', 'xx...', '.xxx.'], ground: ['.....', '..x..', '.xxx.', 'xxxxx', 'xxxxx'], rock: ['.xxx.', 'xxxxx', 'xxxxx', 'xxxxx', '.xxx.'],
  steel: ['.x.x.', 'xxxxx', '.xxx.', 'xxxxx', '.x.x.'], flying: ['x...x', 'xx.xx', '.xxx.', '..x..', '.....'], poison: ['.xxx.', 'x.x.x', 'xxxxx', '.x.x.', '.x.x.'], normal: ['.xxx.', 'xxxxx', 'xxxxx', 'xxxxx', '.xxx.'],
};
const typeCache = new Map<string, string>();
export function typeIconURL(el: string): string {
  let u = typeCache.get(el); if (u) return u;
  const rows = TYPE_ICON[el] ?? TYPE_ICON.normal, c = canvasOf(5, 5), g = c.getContext('2d')!; g.fillStyle = '#ffffff';
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === 'x') g.fillRect(x, y, 1, 1); }));
  u = c.toDataURL(); typeCache.set(el, u); return u;
}

export const EL_VI: Record<Element, string> = {
  fire: 'LỬA', water: 'NƯỚC', grass: 'CỎ', ghost: 'MA', dark: 'TỐI', ground: 'ĐẤT', rock: 'ĐÁ', ice: 'BĂNG', electric: 'ĐIỆN', psychic: 'SIÊU',
  dragon: 'RỒNG', fighting: 'VÕ', steel: 'THÉP', flying: 'BAY', poison: 'ĐỘC', normal: 'THƯỜNG',
};
const lum = (hex: string) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const contrast = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** Màu chữ (tối hoặc trắng) đạt tương phản cao nhất trên nền huy hiệu. */
export const inkFor = (bg: string) => [['#0a0f30', contrast(bg, '#0a0f30')], ['#000000', contrast(bg, '#000000')], ['#ffffff', contrast(bg, '#ffffff')]].sort((x, y) => (y[1] as number) - (x[1] as number))[0][0] as string;
export function badge(el: Element): string { return `<span class="tb" style="--tc:${ELEMENT_COLORS[el]};color:${inkFor(ELEMENT_COLORS[el])}">${EL_VI[el]}</span>`; }
/** Cỡ 1 pixel nghệ thuật của HUD: theo chiều cao cửa sổ, nhưng không quá lớn so với bề ngang (để bố cục luôn vừa). */
export const unitFor = (w: number, h: number) => Math.max(2, Math.min(Math.round(h / 270), Math.floor(w / 340)));

/** Cài biến CSS (khung, biểu tượng) lên :root. u = kích thước 1 pixel nghệ thuật theo px CSS. */
export function installUi(u: number) {
  const r = document.documentElement.style;
  r.setProperty('--u', String(u));
  const set = (k: string, o: FrameSpec) => r.setProperty(k, `url(${frameURL(o)})`);
  // khung mỏng: một vạch sáng + một vạch xanh, góc bo 2 pixel (viền 2 pixel nghệ thuật)
  set('--f-panel', { fill: '#152668', pale: '#f2f6ff', blue: '#5a7be6', slice: 2 });
  set('--f-dark', { fill: '#0b1236', pale: '#b6c3ee', blue: '#3a4c9a', slice: 2 });
  set('--f-red', { fill: '#3a1428', pale: '#ffe6e6', blue: '#d65a6c', slice: 2 });
  set('--f-gold', { fill: '#152668', pale: '#fff4b8', blue: '#ffcf3c', slice: 2 });
  set('--f-btn', { fill: '#2c4cc8', pale: '#c9d8ff', blue: '#4f6fe0', slice: 2 });
  set('--f-btnh', { fill: '#3558e0', pale: '#fff4b8', blue: '#ffcf3c', slice: 2 });
  set('--f-btnp', { fill: '#1c3490', pale: '#b8c6f0', blue: '#5a72c8', slice: 2 });
  set('--f-card', { fill: '#152668', pale: '#f2f6ff', blue: '#5a7be6', slice: 2 });
  set('--f-cell', { fill: '#0b1236', pale: '#6a7ac8', blue: '#2c3a80', slice: 2 });
  set('--f-bar', { fill: '#0b1038', pale: '#04061a', blue: '#0b1038', slice: 2 }); // thanh: viền tối mảnh + lòng thanh tối, 4 cạnh kín, góc bo
  r.setProperty('--f-pbar', `url(${plateFrame('#0a1030', '#0a1030')})`);
  r.setProperty('--f-plate', `url(${plateFrame('#04061a', '#0b1038')})`); r.setProperty('--f-platehit', `url(${plateFrame('#ffffff', '#0b1038')})`);
  set('--f-cellh', { fill: '#1c2c7a', pale: '#fff4b8', blue: '#ffcf3c', slice: 2 });
  for (const n of Object.keys(ICONS)) r.setProperty('--ic-' + n, `url(${iconURL(n)})`);
}
