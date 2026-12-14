// HUD kiểu hộp thoại PMD: khung pixel, thanh HP/XP pixel, huy hiệu hệ, chân dung SpriteCollab. Chỉ thao tác DOM.
import '@fontsource/vt323/latin-400.css';
import '@fontsource/vt323/latin-ext-400.css';
import '@fontsource/vt323/vietnamese-400.css';
import './style.css';
import type { BossState } from '../shared/types';
import { DAMAGE, PERF, QUALITY, REPLAY, type QualityId } from '../shared/config';
import { fmtN, getLang, locale, onLang, t, type Key } from './i18n';
import { bossDef, bossLoop, bossName } from './boss';
import { badge, installUi } from './pxui';
import { ballURL } from './pixel';
import { HpBarView } from './hpbar';
import { ListPopup, type Row } from './popup';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export interface CardData {
  id: string; color: string; name: string; role: string; level: string; xpRatio: number; dex: number;
  xpText: string; tokens: number; mana: number; rest: boolean; session: string;
  hpFrac: number; hpText: string; fainted: boolean; pending?: boolean;
}
const fmt = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : String(Math.round(n)));
const portrait = (dex: number) => `/portraits/${String(dex).padStart(4, '0')}/Normal.png`;
const q4 = (f: number) => Math.round(Math.max(0, Math.min(1, f)) * 24) / 24; // thanh nhảy từng nấc 1/24 như game pixel

export class Hud {
  private cards = new Map<string, HTMLElement>();
  private lastHpMax = 0; private unit = 0; private bossN = -1; private cardSnap = false; private hpBar!: HpBarView; private cardBars = new Map<string, HpBarView>();
  onFilter: (session: string) => void = () => {};
  onDemo: (k: string) => void = () => {};
  onQuality: (q: QualityId) => void = () => {};
  onPick: () => void = () => {};
  onReplay: (c: { c: 'replay'; op: 'skip' } | { c: 'replay'; op: 'speed'; v: number }) => void = () => {};
  private sumTimer: ReturnType<typeof setTimeout> | null = null; private sumClose: (() => void) | null = null;
  private qualPop!: ListPopup; private sessPop!: ListPopup; private autoLowered = false; private curQ: QualityId = 'medium';

  constructor() {
    document.querySelectorAll<HTMLButtonElement>('[data-demo]').forEach((b) => b.addEventListener('click', () => this.onDemo(b.dataset.demo!)));
    this.qualPop = new ListPopup({ btn: $('qualBtn'), panel: $('qualPanel'), title: t('qual.label'), onPick: (v) => { this.autoLowered = false; this.onQuality(v as QualityId); } });
    this.sessPop = new ListPopup({ btn: $('sessBtn'), panel: $('sessPanel'), title: t('sess.label'), onPick: (v) => this.onFilter(v) });
    this.setQuality('medium'); this.setSessions([], '');
    this.setStatus('wait'); onLang(() => this.relang());
    $('pickBtn').addEventListener('click', () => this.onPick());
    document.querySelectorAll<HTMLButtonElement>('[data-rspd]').forEach((b) => b.addEventListener('click', () => { const v = Number(b.dataset.rspd); this.setReplaySpeed(v); this.onReplay({ c: 'replay', op: 'speed', v }); }));
    $('rpSkip').addEventListener('click', () => { this.onReplay({ c: 'replay', op: 'skip' }); ($('rpSkip') as HTMLButtonElement).disabled = true; });
    $('replaySum').addEventListener('click', () => this.closeSummary());
    $('replaySum').addEventListener('wheel', () => { if (this.sumTimer) { clearTimeout(this.sumTimer); this.sumTimer = null; } }, { passive: true }); // đang cuộn xem thì không tự đóng
    if (new URLSearchParams(location.search).get('fps') === '1') $('fps').classList.remove('hidden');
    this.hpBar = new HpBarView($('hpTrack'));
    window.addEventListener('resize', () => this.layout()); void document.fonts?.ready.then(() => this.layout());
  }
  setUnit(u: number) { if (u !== this.unit) { this.unit = u; installUi(u); } this.layout(); }
  /** Thanh công cụ không bao giờ xuống dòng: hết chỗ thì mọi ô chuyển sang chỉ-biểu-tượng (vẫn cùng kích thước), hết nữa thì bỏ dòng phụ của tên game. */
  layout() {
    const top = document.getElementById('top'), brand = top?.querySelector('.brand') as HTMLElement | null, tb = document.querySelector('.toolbar') as HTMLElement | null; if (!top || !brand || !tb) return;
    const u = this.unit, n = Array.from(tb.children).filter((c) => !c.classList.contains('hidden')).length, gap = 2 * u;
    document.body.classList.remove('tools-compact', 'brand-min'); const avail = () => top.clientWidth - brand.offsetWidth - 3 * u;
    if (n * 50 * u + (n - 1) * gap > avail()) document.body.classList.add('tools-compact');
    if (n * 14 * u + (n - 1) * gap > avail()) document.body.classList.add('brand-min');
  }
  setFps(f: number) { $('fps').textContent = Math.round(f) + ' fps'; }
  /** auto=true: máy chạy chậm nên game tự hạ mức; hiện rõ trong bảng cho tới khi người dùng chọn lại. */
  setQuality(q: QualityId, auto = false) {
    this.curQ = q; if (auto) this.autoLowered = true;
    document.querySelector('#qualBtn .tv')!.textContent = t(('q.' + q) as Key);
    const rows: Row[] = (Object.keys(QUALITY) as QualityId[]).map((k) => ({ value: k, label: t(('q.' + k) as Key), desc: t(('q.' + k + '.d') as Key) }));
    this.qualPop.setRows(rows, q, this.autoLowered ? t('q.auto', { q: t(('q.' + q) as Key), fps: PERF.minFps }) : '');
  }
  private statusKind: 'on' | 'off' | 'demo' | 'wait' | null = null;
  setStatus(kind: 'on' | 'off' | 'demo' | 'wait') { this.statusKind = kind; const s = $('status'); s.className = 'tool st ' + (kind === 'wait' ? 'off' : kind); const txt = kind === 'on' ? t('status.live') : kind === 'wait' ? t('status.connecting') : kind === 'demo' ? 'DEMO' : t('status.off'); s.title = kind === 'off' ? t('status.offTip') : txt; s.textContent = txt; }
  showDemoTools(on: boolean) { $('demoTools').classList.toggle('hidden', !on); $('demoBtn').classList.toggle('hidden', on); }

  /** Danh sách phiên: nhãn thân thiện (không có nội dung riêng tư), chấm hoạt động, số sinh vật; cập nhật trực tiếp mà giữ nguyên lựa chọn. */
  private lastSessions: [{ id: string; label: string; active?: boolean; count?: number }[], string, number] = [[], '', 0]; private lastBoss: BossState | null = null;
  private offlineSrc = '';
  /** Trạng thái nguồn ngoài: nguồn nào tắt/khóa thì ghi chú trong bảng Phiên. */
  setSources(src: { label: string; online: boolean }[]) { const off = src.filter((s) => !s.online).map((s) => s.label).join(', '); if (off !== this.offlineSrc) { this.offlineSrc = off; this.setSessions(...this.lastSessions); } }
  setSessions(list: { id: string; label: string; active?: boolean; count?: number }[], current: string, total = 0) {
    this.lastSessions = [list, current, total];
    const rows: Row[] = [{ value: '', label: t('sess.all'), meta: total ? String(total) : '' }, ...list.map((s): Row => ({ value: s.id, label: t('sess.item', { id: s.label }), dot: s.active ? 'on' : 'idle', meta: s.count !== undefined ? String(s.count) : '' }))];
    const cur = list.find((s) => s.id === current);
    document.querySelector('#sessBtn .tv')!.textContent = cur ? cur.label : t('sess.all');
    this.sessPop.setRows(rows, current, [list.length ? '' : t('sess.empty'), this.offlineSrc ? t('src.offline', { name: this.offlineSrc }) : ''].filter(Boolean).join(' '));
  }

  setBoss(b: BossState, instant = false) {
    this.lastBoss = b;
    const def = bossDef(b.n), loop = bossLoop(b.n);
    $('bossName').textContent = `#${b.n} ${bossName(b.n)}`;
    $('bossEl').innerHTML = badge(def.el);
    const lt = $('loopTag'); lt.classList.toggle('hidden', loop <= 1); lt.textContent = t('boss.loop', { n: loop });
    $('eliteTag').classList.toggle('hidden', !b.elite);
    const img = $<HTMLImageElement>('bossPortrait'); const src = portrait(def.dex); if (img.dataset.src !== src) { img.dataset.src = src; img.src = src; img.style.visibility = 'visible'; img.onerror = () => (img.style.visibility = 'hidden'); }
    const frac = b.hpMax > 0 ? Math.max(0, Math.min(1, b.hp / b.hpMax)) : 0;
    // boss mới / dựng lại: đặt thẳng, không vệt; còn lại mất máu thì phần tô tụt ngay, vệt trắng trượt về
    this.hpBar.set(frac, !(instant || b.n !== this.bossN || b.hpMax !== this.lastHpMax));
    this.bossN = b.n; this.lastHpMax = b.hpMax;
    $('hpText').textContent = `${fmtN(Math.ceil(b.hp))}/${fmtN(b.hpMax)}`;
    // giáp: một ô cho mỗi prompt, nhiều quá (boss sau) thì gộp nhóm để luôn vừa thanh; chữ n/giới hạn nằm trong thanh
    const row = document.querySelector('.armorRow')!, need = Math.max(1, b.armorNeed), segs = $('armorSegs');
    const cells = Math.min(need, 30), per = need / cells;
    if (segs.childElementCount !== cells) { segs.textContent = ''; for (let i = 0; i < cells; i++) segs.appendChild(document.createElement('i')); }
    const done = b.armorCracked ? need : Math.min(need, Math.max(0, b.promptsOnBoss));
    Array.from(segs.children).forEach((c, i) => (c as HTMLElement).classList.toggle('on', (i + 1) * per <= done + 1e-9 || (b.armorCracked)));
    row.classList.toggle('cracked', b.armorCracked);
    $('armorText').textContent = b.armorCracked ? t('boss.armorBroken', { m: DAMAGE.armorCrackMultiplier }) : `${b.promptsOnBoss}/${need}`;
  }
  /** Thanh HP boss đã trượt xong (để màn hạ boss chờ vệt về 0). */
  bossSettled(): boolean { return this.hpBar.settled(); }
  /** Lần cập nhật thẻ kế tiếp đặt thẳng giá trị, không hoạt ảnh (tải lại / bắt kịp lịch sử). */
  snapBars() { this.cardSnap = true; }

  feed(html: string, cls = '', color = '') {
    const ul = $('feedList'); const li = document.createElement('li');
    li.className = cls; if (color) li.style.setProperty('--c', color); li.innerHTML = (color ? `<span class="tag" style="background:${color}"></span>` : '') + html;
    ul.prepend(li); while (ul.children.length > 9) ul.lastElementChild!.remove();
  }
  // ---------- chiếu lại phần việc lúc vắng mặt ----------
  private setReplaySpeed(v: number) { document.querySelectorAll<HTMLButtonElement>('[data-rspd]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.rspd) === v))); }
  /** Khoảng thời gian dd/mm hh:mm: cùng phút thì chỉ ghi một mốc; cùng ngày thì ngày chỉ ghi một lần. */
  static period(from: number, to: number): string {
    if (!from || !to) return '';
    const a = new Date(from), b = new Date(to), loc = locale();
    const d = (x: Date) => (getLang() === 'vi' ? `${String(x.getDate()).padStart(2, '0')}/${String(x.getMonth() + 1).padStart(2, '0')}` : x.toLocaleDateString(loc, { month: 'short', day: 'numeric' }));
    const tm = (x: Date) => x.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    if (d(a) === d(b)) return tm(a) === tm(b) ? `${d(a)} ${tm(a)}` : `${d(a)} ${tm(a)} - ${tm(b)}`;
    return `${d(a)} ${tm(a)} - ${d(b)} ${tm(b)}`;
  }
  replayStart(from: number, to: number, speed: number, frac = 0) {
    $('rpPeriod').textContent = Hud.period(from, to); document.body.classList.add('replaying');
    ($('rpSkip') as HTMLButtonElement).disabled = false; $('replay').classList.remove('hidden'); this.setReplaySpeed(speed); this.replayProgress(frac, speed);
  }
  replayProgress(frac: number, speed: number) {
    const p = Math.max(0, Math.min(1, frac)); ($('rpFill') as HTMLElement).style.width = Math.round(p * 100) + '%'; $('rpPct').textContent = Math.round(p * 100) + '%'; this.setReplaySpeed(speed);
  }
  replayHide() { $('replay').classList.add('hidden'); document.body.classList.remove('replaying'); }
  /** Hộp tổng kết: toàn bộ chữ đặt bằng textContent. Đóng khi bấm hoặc sau `ms`. */
  private sumBuild: (() => { period: string; stats: [string, string][]; ups: { text: string; evo: boolean }[]; skipped: boolean }) | null = null;
  replaySummary(build: () => { period: string; stats: [string, string][]; ups: { text: string; evo: boolean }[]; skipped: boolean }, ms: number, onClose?: () => void) {
    this.sumBuild = build; this.drawSummary(); this.replayHide(); $('banner').classList.add('hidden'); $('replaySum').classList.remove('hidden'); this.sumClose = onClose ?? null;
    if (this.sumTimer) clearTimeout(this.sumTimer); this.sumTimer = setTimeout(() => this.closeSummary(), ms);
  }
  private drawSummary() {
    const d = this.sumBuild!(); const box = $('replaySum'); box.textContent = '';
    const el = (tag: string, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
    box.append(el('h3', '', t('rp.sumTitle')), el('div', 'per', d.period + (d.skipped ? t('rp.skipped') : '')));
    const st = el('div', 'stats'); for (const [k, v] of d.stats) { const c = el('div'); c.append(el('b', '', v), el('span', '', k)); st.append(c); } box.append(st);
    if (d.ups.length) { box.append(el('div', 'per', t('rp.each'))); const ul = el('ul', 'rsl'); for (const u of d.ups) ul.append(el('li', u.evo ? 'ev' : '', u.text)); box.append(ul); }
    box.append(el('div', 'hint', t('rp.hint', { s: REPLAY.summaryMs / 1000 })));
  }
  /** Đổi ngôn ngữ: vẽ lại mọi chữ do mã dựng (chữ tĩnh trong HTML đã được applyStatic cập nhật). */
  relang() {
    if (this.statusKind) this.setStatus(this.statusKind);
    this.qualPop.setTitle(t('qual.label')); this.sessPop.setTitle(t('sess.label'));
    this.setQuality(this.curQ); this.setSessions(...this.lastSessions);
    if (this.lastBoss) this.setBoss(this.lastBoss, true);
    if (this.summaryOpen && this.sumBuild) this.drawSummary();
    this.layout();
  }
  get summaryOpen() { return !$('replaySum').classList.contains('hidden'); }
  closeSummary() { if (this.sumTimer) clearTimeout(this.sumTimer); this.sumTimer = null; $('replaySum').classList.add('hidden'); const f = this.sumClose; this.sumClose = null; f?.(); }
  banner(text: string, sub = '') {
    if (document.body.classList.contains('replaying') || this.summaryOpen) return; // đang chiếu lại / hộp tổng kết: không chen thông báo chồng lên
    const b = $('banner'); b.classList.add('hidden'); void b.offsetWidth;
    b.style.top = Math.round($('bossPanel').getBoundingClientRect().bottom + 6) + 'px'; // ngay dưới bảng boss: không che boss hay đội
    b.innerHTML = text + (sub ? `<small>${sub}</small>` : ''); b.classList.remove('hidden');
    b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
    clearTimeout((b as any)._t); (b as any)._t = setTimeout(() => b.classList.add('hidden'), 2300);
  }

  setCards(list: CardData[]) {
    const n = list.length; const tw = $('teamWrap'); tw.classList.toggle('compact', n > 6 && n <= 16); tw.classList.toggle('mini', n > 16);
    const wrap = $('team'); const keep = new Set(list.map((c) => c.id));
    for (const [id, el] of this.cards) if (!keep.has(id)) { el.remove(); this.cards.delete(id); this.cardBars.delete(id); }
    let prev: HTMLElement | null = null;
    for (const c of list) {
      let el = this.cards.get(c.id);
      if (!el) {
        el = document.createElement('div'); el.className = 'card';
        el.innerHTML = `<img class="pt" alt="" /><div><div class="nm"><span class="n"></span></div><div class="role"><i class="lv"></i><span class="r"></span></div>
          <div class="bars"><div class="bar hp"><i class="ic heart"></i><div class="track"></div></div><div class="bar xp"><i class="ic star"></i><div class="track"><div class="fill"></div></div></div><div class="bar mana"><i class="ic bolt"></i><div class="track"><div class="fill"></div></div></div></div></div>
          <div class="nums"><span>HP <b class="ht"></b></span><span>XP <b class="xt"></b></span><span><b class="tk"></b> tok</span></div>`;
        this.cards.set(c.id, el); this.cardBars.set(c.id, new HpBarView(el.querySelector('.bar.hp .track') as HTMLElement));
      }
      el.style.setProperty('--c', c.color);
      el.classList.toggle('rest', c.rest && !c.fainted); el.classList.toggle('faint', c.fainted);
      el.classList.toggle('pend', !!c.pending);
      const img = el.querySelector('.pt') as HTMLImageElement; const src = c.pending ? ballURL() : portrait(c.dex); if (img.dataset.src !== src) { img.dataset.src = src; img.src = src; img.style.visibility = 'visible'; img.onerror = () => (img.style.visibility = 'hidden'); }
      const set = (sel: string, w: number, color?: string) => { const f = el!.querySelector(sel + ' .fill') as HTMLElement; f.style.width = Math.round(q4(w) * 100) + '%'; if (color) f.style.background = color; };
      this.cardBars.get(c.id)!.set(c.hpFrac, !this.cardSnap, c.fainted);
      set('.xp', c.xpRatio); set('.mana', c.mana);
      (el.querySelector('.ht') as HTMLElement).textContent = c.fainted ? t('card.down') : c.hpText;
      (el.querySelector('.n') as HTMLElement).textContent = c.name;
      (el.querySelector('.lv') as HTMLElement).textContent = c.level;
      (el.querySelector('.r') as HTMLElement).textContent = c.role;
      (el.querySelector('.xt') as HTMLElement).textContent = c.xpText;
      (el.querySelector('.tk') as HTMLElement).textContent = fmt(c.tokens);
      if (el.parentElement !== wrap || el.previousElementSibling !== prev) wrap.insertBefore(el, prev ? prev.nextSibling : wrap.firstChild);
      prev = el;
    }
    this.cardSnap = false;
  }
  flashCard(id: string) { const el = this.cards.get(id); if (!el) return; el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 220); }
}
