// Nút và bảng âm thanh pixel: nhạc/hiệu ứng riêng, tắt tiếng, giữ âm khi ẩn cửa sổ. Cài đặt do AudioEngine lưu.
import type { AudioEngine, MusicMode } from './audio';
import type { MusicSource } from './music';
import { Popup } from './popup';
import { onLang, t } from './i18n';

const MODE_ROWS: { m: MusicMode; key: 'snd.battle' | 'snd.elite' | 'snd.calm' }[] = [{ m: 'battle', key: 'snd.battle' }, { m: 'elite', key: 'snd.elite' }, { m: 'calm', key: 'snd.calm' }];
const SRC_KEY = { default: 'snd.default', chip: 'snd.chip', own: 'snd.own' } as const;

const ICON: Record<string, { pal: Record<string, string>; rows: string[] }> = {
  on: { pal: { w: '#f4f6ff', y: '#ffe45c' }, rows: ['...w....', '..ww..y.', 'wwww.y.y', 'wwww.y.y', 'wwww.y.y', 'wwww.y.y', '..ww..y.', '...w....'] },
  off: { pal: { w: '#9aa8e0', r: '#ff5a5f' }, rows: ['...w....', '..ww.r.r', 'wwww..r.', 'wwww.r.r', 'wwww....', 'wwww....', '..ww....', '...w....'] },
  lock: { pal: { w: '#f4f6ff', y: '#ffcf5c' }, rows: ['...w..yy', '..ww..yy', 'wwww..yy', 'wwww..yy', 'wwww....', 'wwww..yy', '..ww..yy', '...w....'] },
};
function icon(name: string): string {
  const ic = ICON[name]; const c = document.createElement('canvas'); c.width = 8; c.height = 8; const g = c.getContext('2d')!;
  ic.rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = ic.pal[ch]; g.fillRect(x, y, 1, 1); } }));
  return c.toDataURL();
}

export class SoundUi {
  private img: HTMLImageElement | null = null; private lab: HTMLSpanElement | null = null;
  private btn = document.getElementById('sndBtn') as HTMLButtonElement; private panel = document.getElementById('sndPanel') as HTMLElement; readonly pop: Popup;
  constructor(private a: AudioEngine) {
    this.pop = new Popup({ btn: this.btn, panel: this.panel, onOpen: () => (document.getElementById('sndMusic') as HTMLElement | null)?.focus() });
    this.build(); this.bind();
    a.onChange = () => this.sync(); this.sync();
    onLang(() => { this.build(); this.bind(); this.sync(); });
  }
  private build() {
    this.panel.innerHTML = `<h4 class="tab">${t('snd.title')}</h4>
      <div class="srow"><span>${t('snd.music')}</span><input type="range" id="sndMusic" min="0" max="100"><b id="sndMusicV"></b></div>
      <div class="srow"><span>${t('snd.sfx')}</span><input type="range" id="sndSfx" min="0" max="100"><b id="sndSfxV"></b></div>
      <label class="srow chk"><span>${t('snd.mute')}</span><input type="checkbox" id="sndMute"></label>
      <label class="srow chk"><span>${t('snd.bg')}</span><input type="checkbox" id="sndBg"></label>
      ${MODE_ROWS.map((r) => `<div class="srow ms"><span>${t(r.key)}</span><button type="button" class="btn srcbtn" id="sndSrc_${r.m}" aria-label="${t('snd.srcAria', { mode: t(r.key) })}"></button></div><div class="strack" id="sndTr_${r.m}"></div>`).join('')}
      <p id="sndNote"></p>`;
  }
  private bind() {
    const a = this.a;
    const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
    for (const id of ['sndMusic', 'sndSfx']) $<HTMLInputElement>(id).addEventListener('input', (e) => (e.target as HTMLElement).style.setProperty('--v', (e.target as HTMLInputElement).value + '%'));
    $<HTMLInputElement>('sndMusic').addEventListener('input', (e) => a.setMusic(Number((e.target as HTMLInputElement).value) / 100));
    $<HTMLInputElement>('sndSfx').addEventListener('input', (e) => { a.setSfx(Number((e.target as HTMLInputElement).value) / 100); });
    $<HTMLInputElement>('sndSfx').addEventListener('change', () => a.sfxPlay('hit'));
    $<HTMLInputElement>('sndMute').addEventListener('change', (e) => a.setMute((e.target as HTMLInputElement).checked));
    $<HTMLInputElement>('sndBg').addEventListener('change', (e) => a.setBg((e.target as HTMLInputElement).checked));
    // nguồn nhạc: bấm để chuyển sang nguồn kế tiếp đang có (Mặc định, 8-bit, Nhạc của bạn)
    for (const r of MODE_ROWS) $<HTMLButtonElement>('sndSrc_' + r.m).addEventListener('click', () => {
      const order: MusicSource[] = ['default', 'chip', 'own'], cur = a.prefs.src[r.m];
      for (let i = 1; i <= order.length; i++) { const n = order[(order.indexOf(cur) + i) % order.length]; if (a.lib.has(r.m, n) || n === 'chip') { a.setSource(r.m, n); break; } }
    });
  }
  sync() {
    const a = this.a, p = a.prefs, $ = (id: string) => document.getElementById(id) as HTMLInputElement;
    const state = p.mute ? 'off' : a.locked ? 'lock' : 'on';
    // cập nhật tại chỗ (không dựng lại nút): dựng lại giữa pointerdown và click làm mất cú click đầu tiên
    if (!this.img) { this.img = document.createElement('img'); this.img.alt = ''; this.img.className = 'ic'; this.lab = document.createElement('span'); this.lab.className = 'tl'; this.btn.textContent = ''; this.btn.append(this.img, this.lab); }
    this.img.src = icon(state); this.lab!.textContent = t(p.mute ? 'snd.btnMuted' : a.locked ? 'snd.btnLocked' : 'snd.btnOn');
    this.btn.title = t(p.mute ? 'snd.tipMuted' : a.locked ? 'snd.tipLocked' : 'snd.tipOn');
    $('sndMusic').value = String(Math.round(p.music * 100)); $('sndSfx').value = String(Math.round(p.sfx * 100));
    for (const id of ['sndMusic', 'sndSfx']) $(id).style.setProperty('--v', $(id).value + '%');
    document.getElementById('sndMusicV')!.textContent = Math.round(p.music * 100) + '%'; document.getElementById('sndSfxV')!.textContent = Math.round(p.sfx * 100) + '%';
    for (const r of MODE_ROWS) {
      const sb = document.getElementById('sndSrc_' + r.m) as HTMLButtonElement, plan = a.planOf(r.m), cur = p.src[r.m] as MusicSource;
      const alt = (['default', 'chip', 'own'] as MusicSource[]).filter((x) => x !== cur && (a.lib.has(r.m, x) || x === 'chip')).length;
      sb.textContent = t(SRC_KEY[cur]) + (a.lib.has(r.m, cur) || cur === 'chip' ? '' : cur === 'own' ? t('snd.noFile') : t('snd.notDl')) + (alt ? ' \u25B8' : ''); sb.disabled = !alt;
      document.getElementById('sndTr_' + r.m)!.textContent = '\u25B6 ' + (plan.kind === 'chip' ? t('snd.chipTitle') : plan.title) + (plan.note ? ' (' + t(plan.note === 'chip' ? 'snd.noteChip' : 'snd.noteDefault') + ')' : '');
    }
    $('sndMute').checked = p.mute; $('sndBg').checked = p.bg;
    document.getElementById('sndNote')!.textContent = a.locked ? t('snd.lockedNote') : '';
  }
}
