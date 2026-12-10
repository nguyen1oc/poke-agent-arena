// HUD kiểu hộp thoại PMD: khung pixel, thanh HP/XP pixel, huy hiệu hệ, chân dung SpriteCollab. Chỉ thao tác DOM.
import '@fontsource/vt323/latin-400.css';
import '@fontsource/vt323/latin-ext-400.css';
import '@fontsource/vt323/vietnamese-400.css';
import './style.css';
import type { BossState } from '../shared/types';
import { DAMAGE, QUALITY, type QualityId } from '../shared/config';
import { bossDef, bossLoop, bossName } from './boss';
import { badge, installUi } from './pxui';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export interface CardData {
  id: string; color: string; name: string; role: string; level: string; xpRatio: number; dex: number;
  xpText: string; tokens: number; mana: number; rest: boolean; session: string;
  hpFrac: number; hpText: string; fainted: boolean;
}
const fmt = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : String(Math.round(n)));
const portrait = (dex: number) => `/portraits/${String(dex).padStart(4, '0')}/Normal.png`;
const q4 = (f: number) => Math.round(Math.max(0, Math.min(1, f)) * 24) / 24; // thanh nhảy từng nấc 1/24 như game pixel

export class Hud {
  private cards = new Map<string, HTMLElement>();
  private lastHpMax = 0; private unit = 0;
  onFilter: (session: string) => void = () => {};
  onDemo: (k: string) => void = () => {};
  onQuality: (q: QualityId) => void = () => {};
  onPick: () => void = () => {};

  constructor() {
    $<HTMLSelectElement>('sessionFilter').addEventListener('change', (e) => this.onFilter((e.target as HTMLSelectElement).value));
    document.querySelectorAll<HTMLButtonElement>('[data-demo]').forEach((b) => b.addEventListener('click', () => this.onDemo(b.dataset.demo!)));
    const sel = $<HTMLSelectElement>('quality');
    sel.innerHTML = (Object.keys(QUALITY) as QualityId[]).map((k) => `<option value="${k}">${QUALITY[k].label}</option>`).join('');
    sel.addEventListener('change', () => this.onQuality(sel.value as QualityId));
    $('pickBtn').addEventListener('click', () => this.onPick());
    if (new URLSearchParams(location.search).get('fps') === '1') $('fps').classList.remove('hidden');
  }
  setUnit(u: number) { if (u !== this.unit) { this.unit = u; installUi(u); } }
  setFps(f: number) { $('fps').textContent = Math.round(f) + ' fps'; }
  setQuality(q: QualityId) { $<HTMLSelectElement>('quality').value = q; }
  setStatus(kind: 'on' | 'off' | 'demo', text: string) { const s = $('status'); s.className = 'box chip ' + kind; s.textContent = text; }
  showDemoTools(on: boolean) { $('demoTools').classList.toggle('hidden', !on); $('demoBtn').classList.toggle('hidden', on); }

  setSessions(list: { id: string; label: string }[], current: string) {
    const sel = $<HTMLSelectElement>('sessionFilter');
    const want = ['', ...list.map((s) => s.id)].join('|');
    if (sel.dataset.sig !== want) {
      sel.dataset.sig = want;
      sel.innerHTML = '<option value="">Tất cả</option>' + list.map((s) => `<option value="${s.id}">${s.label}</option>`).join('');
    }
    sel.value = current;
  }

  setBoss(b: BossState, instant = false) {
    const def = bossDef(b.n), loop = bossLoop(b.n);
    $('bossName').textContent = `#${b.n} ${bossName(b.n)}`;
    $('bossEl').innerHTML = badge(def.el);
    const lt = $('loopTag'); lt.classList.toggle('hidden', loop <= 1); lt.textContent = 'Vòng ' + loop;
    $('eliteTag').classList.toggle('hidden', !b.elite);
    const img = $<HTMLImageElement>('bossPortrait'); const src = portrait(def.dex); if (img.dataset.src !== src) { img.dataset.src = src; img.src = src; img.style.visibility = 'visible'; img.onerror = () => (img.style.visibility = 'hidden'); }
    const pct = b.hpMax > 0 ? Math.max(0, Math.min(100, q4(b.hp / b.hpMax) * 100)) : 0;
    $('hpFill').style.width = pct + '%';
    const ghost = $('hpGhost');
    if (instant || b.hpMax !== this.lastHpMax) { ghost.style.transition = 'none'; ghost.style.width = pct + '%'; void ghost.offsetWidth; ghost.style.transition = ''; }
    else ghost.style.width = pct + '%';
    this.lastHpMax = b.hpMax;
    $('hpText').textContent = `${Math.ceil(b.hp).toLocaleString('vi-VN')}/${Math.round(b.hpMax).toLocaleString('vi-VN')}`;
    const row = document.querySelector('.armorRow')!;
    row.classList.toggle('cracked', b.armorCracked);
    $('armorText').textContent = b.armorCracked ? `Giáp nứt x${DAMAGE.armorCrackMultiplier}` : `Giáp ${b.promptsOnBoss}/${DAMAGE.armorCrackPrompts}`;
    $('armorFill').style.width = Math.min(100, q4(b.promptsOnBoss / DAMAGE.armorCrackPrompts) * 100) + '%';
  }

  feed(html: string, cls = '', color = '') {
    const ul = $('feedList'); const li = document.createElement('li');
    li.className = cls; li.innerHTML = (color ? `<span class="tag" style="background:${color}"></span>` : '') + html;
    ul.prepend(li); while (ul.children.length > 9) ul.lastElementChild!.remove();
  }
  banner(text: string, sub = '') {
    const b = $('banner'); b.classList.add('hidden'); void b.offsetWidth;
    b.innerHTML = text + (sub ? `<small>${sub}</small>` : ''); b.classList.remove('hidden');
    b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
    clearTimeout((b as any)._t); (b as any)._t = setTimeout(() => b.classList.add('hidden'), 2300);
  }

  setCards(list: CardData[]) {
    const n = list.length; const tw = $('teamWrap'); tw.classList.toggle('compact', n > 6 && n <= 16); tw.classList.toggle('mini', n > 16);
    const wrap = $('team'); const keep = new Set(list.map((c) => c.id));
    for (const [id, el] of this.cards) if (!keep.has(id)) { el.remove(); this.cards.delete(id); }
    let prev: HTMLElement | null = null;
    for (const c of list) {
      let el = this.cards.get(c.id);
      if (!el) {
        el = document.createElement('div'); el.className = 'card';
        el.innerHTML = `<img class="pt" alt="" /><div><div class="nm"><span class="n"></span><i class="lv"></i></div><div class="role"><span class="r"></span><span class="ss"></span></div>
          <div class="bars"><div class="bar hp"><i class="ic heart"></i><div class="track"><div class="fill"></div></div></div><div class="bar xp"><i class="ic star"></i><div class="track"><div class="fill"></div></div></div><div class="bar mana"><i class="ic bolt"></i><div class="track"><div class="fill"></div></div></div></div></div>
          <div class="nums"><span>HP <b class="ht"></b></span><span>XP <b class="xt"></b></span><span><b class="tk"></b> tok</span></div>`;
        this.cards.set(c.id, el);
      }
      el.style.setProperty('--c', c.color);
      el.classList.toggle('rest', c.rest && !c.fainted); el.classList.toggle('faint', c.fainted);
      const img = el.querySelector('.pt') as HTMLImageElement; const src = portrait(c.dex); if (img.dataset.src !== src) { img.dataset.src = src; img.src = src; img.style.visibility = 'visible'; img.onerror = () => (img.style.visibility = 'hidden'); }
      const set = (sel: string, w: number, color?: string) => { const f = el!.querySelector(sel + ' .fill') as HTMLElement; f.style.width = Math.round(q4(w) * 100) + '%'; if (color) f.style.background = color; };
      set('.hp', c.hpFrac, c.fainted ? '#555566' : c.hpFrac > 0.5 ? '#59d36b' : c.hpFrac > 0.25 ? '#ffcf5c' : '#ff5a5f');
      set('.xp', c.xpRatio); set('.mana', c.mana);
      (el.querySelector('.ht') as HTMLElement).textContent = c.fainted ? 'GỤC' : c.hpText;
      (el.querySelector('.n') as HTMLElement).textContent = c.name;
      (el.querySelector('.lv') as HTMLElement).textContent = c.level;
      (el.querySelector('.r') as HTMLElement).textContent = c.role;
      (el.querySelector('.ss') as HTMLElement).textContent = '#' + c.session.slice(0, 4);
      (el.querySelector('.xt') as HTMLElement).textContent = c.xpText;
      (el.querySelector('.tk') as HTMLElement).textContent = fmt(c.tokens);
      if (el.parentElement !== wrap || el.previousElementSibling !== prev) wrap.insertBefore(el, prev ? prev.nextSibling : wrap.firstChild);
      prev = el;
    }
  }
  flashCard(id: string) { const el = this.cards.get(id); if (!el) return; el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 220); }
}
