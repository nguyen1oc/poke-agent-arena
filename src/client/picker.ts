// Màn chọn Pokémon cho từng agent (kiểu hộp thoại PMD, tiếng Việt). Gọi backend qua Transport.
import { LINES, LINE_ORDER, ELEMENT_COLORS, agentLabel, evolveLevelsFor, pairKey, type Element } from '../shared/config';
import { esc } from './esc';
import type { XpInfo } from '../shared/types';
import { elName } from './pxui';
import { applyStatic, onLang, t, type Key } from './i18n';
import { afterClose } from './popup';
import type { AgentInfo, Transport } from './transport';

const srcName = (s: string) => (s === 'main' ? t('agent.main') : ['user', 'plugin', 'project', 'builtin', 'seen'].includes(s) ? t(('src.' + s) as Key) : s);
const pad = (n: number) => String(n).padStart(4, '0');
/** Thế hệ (1-4) của một dex quốc gia. */
export const genOfDex = (dex: number) => (dex <= 151 ? 1 : dex <= 251 ? 2 : dex <= 386 ? 3 : 4);
/** Hệ chính của dòng (để lọc). */
export const lineElement = (id: string): Element => LINES[id].el ?? LINES[id].skills[1][0].el;
const TYPE_FILTERS: Element[] = ['normal', 'fire', 'water', 'electric', 'grass', 'ice', 'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel'];
/** Lọc bể theo tên (khớp mọi dạng, không phân biệt hoa thường), thế hệ (0 = tất cả) và hệ ('' = tất cả). */
export function filterLines(q: string, gen: number, type: string, order: string[] = LINE_ORDER): string[] {
  const s = q.trim().toLowerCase();
  return order.filter((id) => {
    const l = LINES[id];
    return (!gen || genOfDex(l.forms[0].dex) === gen) && (!type || lineElement(id) === type) && (!s || id.includes(s) || l.forms.some((f) => f.name.toLowerCase().includes(s)));
  });
}

/** Ô xem trước cố định cho MỌI dạng (đơn vị pixel sprite): bao đủ dạng lớn nhất (32x38 pixel nhìn thấy), chân đứng trên một đường nền chung. */
export const CELL_W = 44, CELL_H = 48, BASE_Y = 45;
/** Hoạt ảnh Idle của một dạng, vẽ lên canvas bằng nearest (pixel sắc). Khung bao tính trên MỌI khung hướng 0 nên không rung giữa các khung;
 *  căn giữa theo chiều ngang, chân (trung vị đáy các khung) chạm đường nền chung, cùng tỉ lệ nguyên cho mọi dạng. */
class Preview {
  private timer = 0; private dead = false;
  constructor(readonly canvas: HTMLCanvasElement, dex: number, scale: number) {
    this.canvas.style.imageRendering = 'pixelated'; this.canvas.width = CELL_W; this.canvas.height = CELL_H;
    this.canvas.style.width = CELL_W * scale + 'px'; this.canvas.style.height = CELL_H * scale + 'px';
    void this.start(dex);
  }
  private async start(dex: number) {
    try {
      const j = await (await fetch(`/sprites/${pad(dex)}/anim.json`)).json(); const d = j.anims.Idle;
      const img = new Image(); img.src = `/sprites/${pad(dex)}/${d.file}`; await img.decode();
      const probe = document.createElement('canvas'); probe.width = d.fw * d.cols; probe.height = d.fh; const pg = probe.getContext('2d', { willReadFrequently: true })!;
      pg.drawImage(img, 0, 0, d.fw * d.cols, d.fh, 0, 0, d.fw * d.cols, d.fh); // hàng 0: nhìn về người xem
      const data = pg.getImageData(0, 0, probe.width, probe.height).data;
      let x0 = 1e9, x1 = -1; const bottoms: number[] = [];
      for (let c = 0; c < d.cols; c++) {
        let bot = -1;
        for (let y = 0; y < d.fh; y++) for (let x = 0; x < d.fw; x++) if (data[(y * probe.width + c * d.fw + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); bot = y + 1; }
        if (bot > 0) bottoms.push(bot);
      }
      if (x1 < 0) return;
      bottoms.sort((a, b) => a - b); const ground = bottoms[bottoms.length >> 1];
      const dx = Math.round(CELL_W / 2 - (x0 + x1) / 2), dy = BASE_Y - ground;
      const g = this.canvas.getContext('2d')!; g.imageSmoothingEnabled = false;
      let f = 0; const step = () => {
        if (this.dead) return;
        g.clearRect(0, 0, CELL_W, CELL_H); g.drawImage(img, (f % d.cols) * d.fw, 0, d.fw, d.fh, dx, dy, d.fw, d.fh);
        this.timer = window.setTimeout(step, (d.durations[f % d.durations.length] / 60) * 1000); f++;
      }; step();
    } catch { /* thiếu sprite: bỏ qua */ }
  }
  stop() { this.dead = true; clearTimeout(this.timer); }
}

export class Picker {
  private root = document.createElement('div');
  private agents: AgentInfo[] = []; private started = false; private sel = 'main'; private showBuiltin = false;
  private previews: Preview[] = [];
  private q = ''; private gen = 0; private typeF = ''; private gridTop = 0;
  onClose: () => void = () => {};
  constructor(private tr: Transport, private getXp: (key: string) => XpInfo | undefined, private unit: () => number) {
    this.root.id = 'picker'; this.root.className = 'hidden'; document.body.appendChild(this.root);
    onLang(() => { if (this.isOpen) this.render(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.isOpen && this.started) { e.preventDefault(); this.close(); } });
  }
  get isOpen() { return !this.root.classList.contains('hidden'); }
  async open() { await this.reload(); this.root.classList.remove('hidden'); }
  close() { this.root.classList.add('hidden'); this.stopPreviews(); this.onClose(); afterClose(document.getElementById('pickBtn')); }
  /** Có agent mới / gán đổi: làm mới nếu đang mở. */
  async refresh() { if (this.isOpen) await this.reload(); }
  private async reload() { const r = await this.tr.cmd({ c: 'agents' }); this.apply(r); }
  private apply(r: { started: boolean; agents: AgentInfo[] }) { this.started = r.started; this.agents = r.agents; if (!this.agents.some((a) => a.id === this.sel)) this.sel = 'main'; this.render(); }
  private stopPreviews() { for (const p of this.previews) p.stop(); this.previews = []; }

  private pair(a: AgentInfo) { return a.line ? pairKey(a.id, a.line) : ''; }
  private lvText(key: string) { const x = key ? this.getXp(key) : undefined; return x ? (x.max ? 'MAX' : 'Lv ' + x.level) : 'Lv 1'; }
  private portrait(dex: number) { return `/portraits/${pad(dex)}/Normal.png`; }

  private render() {
    this.stopPreviews();
    const first = !this.started; // lần đầu: chỉ chọn Pokémon cho agent chính; agent con sẽ hỏi lúc xuất hiện
    const all = first ? this.agents.filter((a) => a.id === 'main') : this.agents;
    const main = all.filter((a) => !a.collapsed), fold = all.filter((a) => a.collapsed);
    const row = (a: AgentInfo) => {
      const l = a.line ? LINES[a.line] : null;
      return `<button class="prow${a.id === this.sel ? ' sel' : ''}" data-agent="${esc(a.id)}">${l ? `<img class="pt" src="${this.portrait(l.forms[0].dex)}" alt="">` : '<span class="pt empty">?</span>'}
        <span class="pn"><b>${esc(agentLabel(a.id))}</b><small>${esc(srcName(a.source))}${a.model ? ' · ' + esc(a.model) : ''}${a.used ? '' : esc(t('p.unused'))}</small></span>
        <span class="pl">${l ? esc(l.forms[0].name) : esc(t('p.none'))}<small>${this.lvText(this.pair(a))}</small></span></button>`;
    };
    const cur = this.agents.find((a) => a.id === (first ? 'main' : this.sel));
    this.root.innerHTML = `<div class="box pwin">
      <button type="button" class="tool btn plang" data-langtoggle></button>
      <h2 class="tab">${esc(t(first ? 'p.titleFirst' : 'p.titleAll'))}</h2>
      <p class="pnote">${esc(t(first ? 'p.noteFirst' : 'p.noteAll'))}</p>
      <div class="pcols">${first ? '' : '<div class="plist">'}${first ? '' : main.map(row).join('')}
        ${!first && fold.length ? `<button class="pfold" data-fold="1">${esc(t(this.showBuiltin ? 'p.foldHide' : 'p.foldShow', { n: fold.length }))}</button>${this.showBuiltin ? fold.map(row).join('') : ''}` : ''}${first ? '' : '</div>'}
        <div class="pdetail">${cur ? this.detail(cur) : ''}</div></div>
      <div class="pfoot">${this.started ? `<button class="btn" data-close="1">${esc(t('p.close'))}</button>` : `<span class="pwarn">${esc(t('p.noXp'))}</span><button class="btn go" data-start="1">${esc(t('p.start'))}</button>`}</div></div>`;
    applyStatic(this.root);
    this.root.querySelectorAll<HTMLElement>('[data-agent]').forEach((b) => b.addEventListener('click', () => { this.sel = b.dataset.agent!; this.render(); }));
    this.bindGrid();
    this.root.querySelector('[data-fold]')?.addEventListener('click', () => { this.showBuiltin = !this.showBuiltin; this.render(); });
    this.root.querySelector('[data-close]')?.addEventListener('click', () => this.close());
    this.root.querySelector('[data-start]')?.addEventListener('click', async () => { const r = await this.tr.cmd({ c: 'start' }); this.apply(r); this.close(); });
    cur?.line && this.mountPreviews(LINES[cur.line].forms.map((f) => f.dex));
  }
  /** Gán sự kiện cho vùng chọn dòng: ô bấm (ủy quyền), ô tìm kiếm và hai bộ lọc chỉ vẽ lại lưới, không vẽ lại cả màn (giữ ô nhập). */
  private bindGrid() {
    const grid = this.root.querySelector<HTMLElement>('.lgrid'); if (!grid) return;
    const sc = this.root.querySelector<HTMLElement>('.pdetail'); if (sc) sc.scrollTop = this.gridTop;
    const refill = () => { const a = this.agents.find((x) => x.id === this.sel); grid.innerHTML = this.gridCells(a?.line ?? ''); const n = this.root.querySelector('.lcount'); if (n) n.textContent = this.countText(); };
    grid.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-line]'); if (b) { this.gridTop = sc?.scrollTop ?? 0; void this.choose(b.dataset.line!); } });
    this.root.querySelector<HTMLInputElement>('.lsearch')?.addEventListener('input', (e) => { this.q = (e.target as HTMLInputElement).value; refill(); });
    this.root.querySelector<HTMLSelectElement>('.lgen')?.addEventListener('change', (e) => { this.gen = Number((e.target as HTMLSelectElement).value); refill(); });
    this.root.querySelector<HTMLSelectElement>('.ltype')?.addEventListener('change', (e) => { this.typeF = (e.target as HTMLSelectElement).value; refill(); });
  }
  private countText() { return t('p.count', { n: filterLines(this.q, this.gen, this.typeF).length, total: LINE_ORDER.length }); }
  private gridCells(cur: string) {
    const ids = filterLines(this.q, this.gen, this.typeF);
    if (!ids.length) return `<p class="pnote">${esc(t('p.noMatch'))}</p>`;
    // ảnh nạp lười (loading=lazy): bể hàng trăm dòng nhưng chỉ nạp ô đang thấy
    return ids.map((id) => `<button class="lcell${id === cur ? ' sel' : ''}" data-line="${esc(id)}" title="${esc(LINES[id].forms.map((f) => f.name).join(' > '))}"><img loading="lazy" decoding="async" src="${this.portrait(LINES[id].forms[0].dex)}" alt=""><small>${esc(LINES[id].forms[0].name)}</small></button>`).join('');
  }
  private filterBar() {
    const gens = [0, 1, 2, 3, 4].map((g) => `<option value="${g}"${g === this.gen ? ' selected' : ''}>${esc(g ? t('p.gen', { n: g }) : t('p.allGen'))}</option>`).join('');
    const types = [['', t('p.allType')], ...TYPE_FILTERS.map((e) => [e, elName(e)])].map(([v, n]) => `<option value="${v}"${v === this.typeF ? ' selected' : ''}>${esc(n)}</option>`).join('');
    return `<div class="lfilter"><input type="search" class="lsearch" value="${esc(this.q)}" placeholder="${esc(t('p.search'))}" aria-label="${esc(t('p.search'))}" maxlength="30"><select class="lgen" aria-label="${esc(t('p.allGen'))}">${gens}</select><select class="ltype" aria-label="${esc(t('p.allType'))}">${types}</select><span class="lcount">${esc(this.countText())}</span></div>`;
  }
  private mountPreviews(dexes: number[]) {
    dexes.forEach((dex, i) => { const c = this.root.querySelector<HTMLCanvasElement>(`#pv${i}`); if (c) this.previews.push(new Preview(c, dex, Math.max(2, this.unit()))); });
  }
  private async choose(line: string) {
    const a = this.agents.find((x) => x.id === this.sel); if (!a || a.line === line) return;
    this.apply(await this.tr.cmd({ c: 'assign', agent: a.id, line }));
  }
  private detail(a: AgentInfo): string {
    const l = a.line ? LINES[a.line] : null;
    const key = this.pair(a); const x = key ? this.getXp(key) : undefined;
    const others = a.line ? this.agents.filter((o) => o.id !== a.id && o.line === a.line).map((o) => agentLabel(o.id)) : [];
    const grid = `${this.filterBar()}<div class="lgrid">${this.gridCells(a.line ?? '')}</div>`;
    const warn = others.length ? `<p class="pwarn">${esc(t('p.warn', { names: others.join(', ') }))}</p>` : '';
    if (!l) return `<h3>${esc(agentLabel(a.id))}</h3><p>${esc(t('p.pickOne'))}</p>${grid}`;
    const lv = [1, ...evolveLevelsFor(l.forms.length)];
    const forms = l.forms.map((f, i) => `<div class="stage"><canvas id="pv${i}"></canvas><b>${esc(f.name)}</b><small>Lv ${lv[i]}+</small></div>`).join('<span class="arrow">&gt;</span>');
    const sk = ([1, 2, 3] as const).map((t) => `<tr><th>K${t}</th>${l.skills[t].map((s) => `<td><span class="tb" style="--tc:${ELEMENT_COLORS[s.el as Element]}">${elName(s.el as Element)}</span> ${esc(s.name)}</td>`).join('')}</tr>`).join('');
    return `<h3>${esc(agentLabel(a.id))} + ${esc(l.forms[0].name)} <span class="plv">${x ? (x.max ? 'MAX' : 'Lv ' + x.level + ' · ' + Math.floor(x.xp) + ' XP') : 'Lv 1 · 0 XP'}</span></h3>
      <div class="stages" style="grid-template-columns:${l.forms.map(() => '1fr').join(' auto ')}">${forms}</div>
      <table class="skills"><tr><th></th>${l.forms.map((f) => `<th>${esc(f.name)}</th>`).join('')}</tr>${sk}</table>
      <p class="plabel">${esc(t('p.change'))}</p>${grid}<div class="pwslot">${warn}</div>`;
  }
}
