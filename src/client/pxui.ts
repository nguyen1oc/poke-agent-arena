// Tài nguyên giao diện pixel sinh bằng code: khung hộp thoại 9-slice, biểu tượng 8x8, huy hiệu hệ.
import { ELEMENT_COLORS, type Element } from '../shared/config';

function canvasOf(w: number, h: number) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/** Khung hộp thoại 12x12 (lát cắt 4): viền tối ngoài, viền sáng, viền giữa, nền đặc. Không gradient, không bo tròn mịn. */
export function frameURL(fill: string, light = '#f0f4ff', mid = '#5e78c0', dark = '#070b24'): string {
  const c = canvasOf(12, 12), g = c.getContext('2d')!;
  for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
    const d = Math.min(x, y, 11 - x, 11 - y);
    const corner = (x < 2 || x > 9) && (y < 2 || y > 9);
    let col: string | null = d === 0 ? dark : d === 1 ? light : d === 2 ? mid : fill;
    if (corner) { const cx = Math.min(x, 11 - x), cy = Math.min(y, 11 - y); if (cx === 0 && cy === 0) col = null; else if (cx + cy === 1) col = dark; else if (cx === 1 && cy === 1) col = light; }
    if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
  }
  return c.toDataURL();
}

const ICONS: Record<string, { pal: Record<string, string>; rows: string[] }> = {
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

export const EL_VI: Record<Element, string> = {
  fire: 'LỬA', water: 'NƯỚC', grass: 'CỎ', ghost: 'MA', dark: 'TỐI', ground: 'ĐẤT', rock: 'ĐÁ', ice: 'BĂNG', electric: 'ĐIỆN', psychic: 'SIÊU',
  dragon: 'RỒNG', fighting: 'VÕ', steel: 'THÉP', flying: 'BAY', poison: 'ĐỘC', normal: 'THƯỜNG',
};
export function badge(el: Element): string { return `<span class="tb" style="--tc:${ELEMENT_COLORS[el]}">${EL_VI[el]}</span>`; }

/** Cài biến CSS (khung, biểu tượng) lên :root. u = kích thước 1 pixel nghệ thuật theo px CSS. */
export function installUi(u: number) {
  const r = document.documentElement.style;
  r.setProperty('--u', String(u));
  r.setProperty('--frame', `url(${frameURL('#12205a')})`);
  r.setProperty('--frameDark', `url(${frameURL('#0a1038', '#b8c4f0', '#3a4c90')})`);
  r.setProperty('--frameRed', `url(${frameURL('#3a1224', '#ffe0e0', '#c04a5a')})`);
  r.setProperty('--frameBtn', `url(${frameURL('#2a3c9a', '#ffffff', '#8aa4ff')})`);
  r.setProperty('--framePress', `url(${frameURL('#0e1850', '#a8b8f0', '#4a5ca8')})`);
  for (const n of Object.keys(ICONS)) r.setProperty('--ic-' + n, `url(${iconURL(n)})`);
}
