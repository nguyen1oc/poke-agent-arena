// Hộp chọn nhanh khi một subagent mới xuất hiện (không chặn trận): mỗi loại agent một câu hỏi, xếp hàng, đếm ngược tự chọn.
// Chỉ dùng ID/loại agent/dòng Pokémon/level; không có nội dung nào khác.
import { isLine, LINES, LINE_ORDER, PICK, agentLabel, pairKey } from '../shared/config';
import { esc } from './esc';
import type { GameEvent, XpInfo } from '../shared/types';
import type { Transport } from './transport';
import { onLang, t } from './i18n';

const pad = (n: number) => String(n).padStart(4, '0');
interface Q { agent: string; ids: Set<string>; deadline: number }

export class SummonPicker {
  private root = document.createElement('div');
  private queue = new Map<string, Q>();
  private shown = ''; private timer = 0;
  constructor(private tr: Transport, private getXp: (key: string) => XpInfo | undefined) {
    this.root.id = 'summonPick'; this.root.className = 'box hidden'; document.body.appendChild(this.root);
    onLang(() => { if (this.queue.size) this.render(true); });
    this.root.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-line]'); if (b) void this.choose(b.dataset.line!); });
  }
  get pendingAgents() { return [...this.queue.keys()]; }
  get current(): string | null { return this.queue.keys().next().value ?? null; }

  handle(evs: GameEvent[]) {
    let changed = false;
    for (const e of evs) {
      if (e.t === 'snapshot') { this.queue.clear(); for (const c of e.creatures) if (c.pending && c.agent && c.pendingMs !== undefined) this.add(c.agent, c.id, c.pendingMs ?? PICK.autoMs); changed = true; }
      else if (e.t === 'summon' && e.pending && e.agent && e.pendingMs !== undefined) { // chiếu lại: viên nang không có hạn -> không hiện hộp chọn nhanh
        this.add(e.agent, e.id, e.pendingMs ?? PICK.autoMs); changed = true; }
      else if (e.t === 'resolve') { changed = this.queue.delete(e.agent) || changed; }
      else if (e.t === 'leave') { for (const [a, q] of this.queue) if (q.ids.delete(e.id) && !q.ids.size) this.queue.delete(a); changed = true; }
    }
    if (changed) this.render(true);
  }
  private add(agent: string, id: string, ms: number) {
    const q = this.queue.get(agent) ?? { agent, ids: new Set<string>(), deadline: Date.now() + ms };
    q.ids.add(id); q.deadline = Math.min(q.deadline, Date.now() + ms); this.queue.set(agent, q);
  }
  private async choose(line: string) {
    const agent = this.current; if (!agent || !isLine(line)) return;
    const r = await this.tr.cmd({ c: 'choose', agent, line });
    if (!r.ok) { this.queue.delete(agent); this.render(true); } // đã được chọn/giải quyết ở nơi khác
  }
  private secs(q: Q) { return Math.max(0, Math.ceil((q.deadline - Date.now()) / 1000)); }
  private render(full: boolean) {
    const q = this.queue.values().next().value as Q | undefined;
    if (!q) { this.root.classList.add('hidden'); this.shown = ''; clearInterval(this.timer); this.timer = 0; return; }
    if (!this.timer) this.timer = window.setInterval(() => this.render(false), 500);
    this.root.classList.remove('hidden');
    const secs = this.secs(q);
    if (!full && this.shown === q.agent) { const el = this.root.querySelector('.sct'); if (el) el.textContent = t('sc.secs', { s: secs }); return; }
    this.shown = q.agent;
    const more = this.queue.size - 1;
    const cells = LINE_ORDER.map((id) => { const x = this.getXp(pairKey(q.agent, id)); const lv = x && x.xp > 0 ? (x.max ? 'MAX' : 'Lv ' + x.level) : 'Lv 1';
      return `<button class="sc" data-line="${id}" title="${esc(LINES[id].forms[0].name)}"><img src="/portraits/${pad(LINES[id].forms[0].dex)}/Normal.png" alt=""><small>${esc(LINES[id].forms[0].name)}</small><i>${lv}</i></button>`; }).join('');
    this.root.innerHTML = `<div class="sch"><b>${esc(agentLabel(q.agent))}</b>${q.ids.size > 1 ? ` x${q.ids.size}` : ''} ${esc(t('sc.appeared'))}<span class="scm">${more > 0 ? esc(t('sc.waiting', { n: more })) : ''}</span></div>
      <div class="scn">${t('sc.choose', { s: `<span class="sct">${esc(t('sc.secs', { s: secs }))}</span>` })}</div><div class="scg">${cells}</div>`;
  }
}
