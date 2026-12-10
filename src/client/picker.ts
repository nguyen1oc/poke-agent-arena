// Màn chọn Pokémon cho từng agent (kiểu hộp thoại PMD, tiếng Việt). Gọi backend qua Transport.
import { LINES, LINE_ORDER, XP, agentLabel, pairKey, type Element } from '../shared/config';
import type { XpInfo } from '../shared/types';
import { EL_VI } from './pxui';
import { ELEMENT_COLORS } from '../shared/config';
import type { AgentInfo, Transport } from './transport';

const SRC_VI: Record<string, string> = { main: 'Agent chính', user: 'của bạn', plugin: 'plugin', project: 'dự án', builtin: 'dựng sẵn', seen: 'đã dùng' };
const pad = (n: number) => String(n).padStart(4, '0');

/** Hoạt ảnh Idle của một dạng, vẽ lên canvas bằng nearest (pixel sắc). */
class Preview {
  private timer = 0;
  constructor(readonly canvas: HTMLCanvasElement, dex: number, private scale: number) {
    this.canvas.style.imageRendering = 'pixelated';
    void this.start(dex);
  }
  private async start(dex: number) {
    try {
      const j = await (await fetch(`/sprites/${pad(dex)}/anim.json`)).json(); const d = j.anims.Idle;
      const img = new Image(); img.src = `/sprites/${pad(dex)}/${d.file}`; await img.decode();
      const g = this.canvas.getContext('2d')!; g.imageSmoothingEnabled = false;
      this.canvas.width = d.fw; this.canvas.height = d.fh; this.canvas.style.width = d.fw * this.scale + 'px'; this.canvas.style.height = d.fh * this.scale + 'px';
      let f = 0; const step = () => {
        g.clearRect(0, 0, d.fw, d.fh); g.drawImage(img, (f % d.cols) * d.fw, 0, d.fw, d.fh, 0, 0, d.fw, d.fh); // hàng 0: nhìn về người xem
        this.timer = window.setTimeout(step, (d.durations[f % d.durations.length] / 60) * 1000); f++;
      }; step();
    } catch { /* thiếu sprite: bỏ qua */ }
  }
  stop() { clearTimeout(this.timer); }
}

export class Picker {
  private root = document.createElement('div');
  private agents: AgentInfo[] = []; private started = false; private sel = 'main'; private showBuiltin = false;
  private previews: Preview[] = [];
  onClose: () => void = () => {};
  constructor(private tr: Transport, private getXp: (key: string) => XpInfo | undefined, private unit: () => number) {
    this.root.id = 'picker'; this.root.className = 'hidden'; document.body.appendChild(this.root);
  }
  get isOpen() { return !this.root.classList.contains('hidden'); }
  async open() { await this.reload(); this.root.classList.remove('hidden'); }
  close() { this.root.classList.add('hidden'); this.stopPreviews(); this.onClose(); }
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
    const main = this.agents.filter((a) => !a.collapsed), fold = this.agents.filter((a) => a.collapsed);
    const row = (a: AgentInfo) => {
      const l = a.line ? LINES[a.line] : null;
      return `<button class="prow${a.id === this.sel ? ' sel' : ''}" data-agent="${esc(a.id)}">${l ? `<img class="pt" src="${this.portrait(l.forms[0].dex)}" alt="">` : '<span class="pt empty">?</span>'}
        <span class="pn"><b>${esc(a.id === 'main' ? 'Agent chính' : agentLabel(a.id))}</b><small>${SRC_VI[a.source] ?? a.source}${a.model ? ' · ' + esc(a.model) : ''}${a.used ? '' : ' · chưa dùng'}</small></span>
        <span class="pl">${l ? esc(l.forms[0].name) : 'Chưa chọn'}<small>${this.lvText(this.pair(a))}</small></span></button>`;
    };
    const cur = this.agents.find((a) => a.id === this.sel);
    this.root.innerHTML = `<div class="box pwin">
      <h2>Chọn Pokémon cho từng agent</h2>
      <p class="pnote">Mỗi cặp (agent + Pokémon) có thanh XP riêng. Đổi Pokémon: cặp mới bắt đầu từ Lv 1 (hoặc XP cũ nếu từng dùng); đổi lại thì khôi phục.</p>
      <div class="pcols"><div class="plist">${main.map(row).join('')}
        ${fold.length ? `<button class="pfold" data-fold="1">${this.showBuiltin ? 'Ẩn' : 'Hiện'} ${fold.length} agent dựng sẵn chưa từng dùng</button>${this.showBuiltin ? fold.map(row).join('') : ''}` : ''}</div>
        <div class="pdetail">${cur ? this.detail(cur) : ''}</div></div>
      <div class="pfoot">${this.started ? '<button class="btn" data-close="1">Đóng</button>' : '<span class="pwarn">Chưa tính XP cho đến khi bấm "Bắt đầu".</span><button class="btn go" data-start="1">Bắt đầu</button>'}</div></div>`;
    this.root.querySelectorAll<HTMLElement>('[data-agent]').forEach((b) => b.addEventListener('click', () => { this.sel = b.dataset.agent!; this.render(); }));
    this.root.querySelectorAll<HTMLElement>('[data-line]').forEach((b) => b.addEventListener('click', () => void this.choose(b.dataset.line!)));
    this.root.querySelector('[data-fold]')?.addEventListener('click', () => { this.showBuiltin = !this.showBuiltin; this.render(); });
    this.root.querySelector('[data-close]')?.addEventListener('click', () => this.close());
    this.root.querySelector('[data-start]')?.addEventListener('click', async () => { const r = await this.tr.cmd({ c: 'start' }); this.apply(r); this.close(); });
    cur?.line && this.mountPreviews(LINES[cur.line].forms.map((f) => f.dex));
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
    const grid = LINE_ORDER.map((id) => `<button class="lcell${id === a.line ? ' sel' : ''}" data-line="${id}" title="${esc(LINES[id].forms[0].name)}"><img src="${this.portrait(LINES[id].forms[0].dex)}" alt=""><small>${esc(LINES[id].forms[0].name)}</small></button>`).join('');
    const warn = others.length ? `<p class="pwarn">Lưu ý: dòng này cũng đang gán cho ${others.map(esc).join(', ')}. Vẫn dùng được, nhưng mỗi cặp có XP riêng.</p>` : '';
    if (!l) return `<h3>${esc(agentLabel(a.id))}</h3><p>Chọn một Pokémon:</p><div class="lgrid">${grid}</div>`;
    const lv = [1, XP.evolveLevels[0], XP.evolveLevels[1]];
    const forms = l.forms.map((f, i) => `<div class="stage"><canvas id="pv${i}"></canvas><b>${esc(f.name)}</b><small>Lv ${lv[i]}+</small></div>`).join('<span class="arrow">&gt;</span>');
    const sk = ([1, 2, 3] as const).map((t) => `<tr><th>K${t}</th>${l.skills[t].map((s) => `<td><span class="tb" style="--tc:${ELEMENT_COLORS[s.el as Element]}">${EL_VI[s.el as Element]}</span> ${esc(s.name)}</td>`).join('')}</tr>`).join('');
    return `<h3>${esc(agentLabel(a.id))} + ${esc(l.forms[0].name)} <span class="plv">${x ? (x.max ? 'MAX' : 'Lv ' + x.level + ' · ' + Math.floor(x.xp) + ' XP') : 'Lv 1 · 0 XP'}</span></h3>
      <div class="stages">${forms}</div>
      <table class="skills"><tr><th></th>${l.forms.map((f) => `<th>${esc(f.name)}</th>`).join('')}</tr>${sk}</table>
      ${warn}<p class="plabel">Đổi Pokémon:</p><div class="lgrid">${grid}</div>`;
  }
}
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
