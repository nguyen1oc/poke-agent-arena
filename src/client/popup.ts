// Bảng nổi dùng chung (âm thanh, đồ họa, phiên): cùng khung, tab tiêu đề, bề rộng, vị trí dưới thanh công cụ.
// Chỉ một bảng mở một lúc; đóng khi bấm ra ngoài, phím Esc hoặc bấm lại nút; có aria-expanded và điều hướng bàn phím.
/** Lần tương tác gần nhất bằng bàn phím hay chuột: bấm chuột đóng bảng thì không để lại viền focus; bàn phím thì trả focus về nút. */
let keyboardModality = false;
if (typeof document !== 'undefined') {
  document.addEventListener('keydown', (e) => { if (e.key !== 'Shift' && e.key !== 'Control' && e.key !== 'Alt' && e.key !== 'Meta') keyboardModality = true; }, true);
  document.addEventListener('pointerdown', () => { keyboardModality = false; }, true);
}
export const afterClose = (btn: HTMLElement | null) => { if (!btn) return; if (keyboardModality) btn.focus(); else btn.blur(); };
export interface PopupOpts { btn: HTMLElement; panel: HTMLElement; role?: 'dialog' | 'listbox'; onOpen?: () => void; onClose?: () => void }

export class Popup {
  private static cur: Popup | null = null;
  static get current() { return Popup.cur; }
  readonly btn: HTMLElement; readonly panel: HTMLElement;
  constructor(protected o: PopupOpts) {
    this.btn = o.btn; this.panel = o.panel;
    this.panel.classList.add('ppanel', 'box', 'hidden'); if (!this.panel.id) this.panel.id = 'pp' + Math.random().toString(36).slice(2, 7);
    this.btn.setAttribute('aria-haspopup', o.role ?? 'dialog'); this.btn.setAttribute('aria-expanded', 'false'); this.btn.setAttribute('aria-controls', this.panel.id);
    this.btn.addEventListener('click', () => this.toggle());
    document.addEventListener('pointerdown', (e) => { if (this.isOpen && !this.panel.contains(e.target as Node) && !this.btn.contains(e.target as Node)) this.close(false); }, true);
    document.addEventListener('keydown', (e) => { if (this.isOpen && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.close(true); } });
  }
  get isOpen() { return !this.panel.classList.contains('hidden'); }
  toggle() { if (this.isOpen) this.close(true); else this.open(); }
  open() {
    if (Popup.cur && Popup.cur !== this) Popup.cur.close(false);
    this.panel.classList.remove('hidden'); this.btn.setAttribute('aria-expanded', 'true'); Popup.cur = this; document.body.classList.add('popup-open');
    this.o.onOpen?.();
  }
  close(refocus: boolean) {
    if (!this.isOpen) return;
    this.panel.classList.add('hidden'); this.btn.setAttribute('aria-expanded', 'false');
    if (Popup.cur === this) { Popup.cur = null; document.body.classList.remove('popup-open'); }
    this.o.onClose?.(); if (refocus) afterClose(this.btn as HTMLElement);
  }
}

export interface Row { value: string; label: string; desc?: string; meta?: string; dot?: 'on' | 'idle' }

/** Bảng danh sách một lựa chọn: hàng có ▶ ở mục đang chọn, mũi tên lên/xuống + Enter, cuộn khi dài, có trạng thái rỗng. */
export class ListPopup extends Popup {
  readonly list: HTMLElement; private note: HTMLElement; private sig = ''; private selected = '';
  constructor(o: PopupOpts & { title: string; onPick: (value: string) => void }) {
    super({ ...o, role: 'listbox', onOpen: () => { this.focusSelected(); } });
    this.panel.innerHTML = `<h4 class="tab"></h4><div class="poptlist" role="listbox"></div><p class="pnote"></p>`;
    (this.panel.querySelector('h4') as HTMLElement).textContent = o.title;
    this.list = this.panel.querySelector('.poptlist') as HTMLElement; this.list.setAttribute('aria-label', o.title); this.note = this.panel.querySelector('.pnote') as HTMLElement;
    this.list.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('.popt') as HTMLElement | null; if (b) { o.onPick(b.dataset.v ?? ''); this.close(true); } });
    this.panel.addEventListener('keydown', (e) => {
      const rows = Array.from(this.list.querySelectorAll<HTMLElement>('.popt')); if (!rows.length) return;
      const i = rows.indexOf(document.activeElement as HTMLElement);
      const go = (n: number) => { e.preventDefault(); rows[Math.max(0, Math.min(rows.length - 1, n))].focus(); };
      if (e.key === 'ArrowDown') go(i < 0 ? 0 : i + 1); else if (e.key === 'ArrowUp') go(i < 0 ? rows.length - 1 : i - 1); else if (e.key === 'Home') go(0); else if (e.key === 'End') go(rows.length - 1);
    });
  }
  /** Dựng lại hàng chỉ khi nội dung đổi; giữ nguyên lựa chọn, vị trí cuộn và tiêu điểm. */
  setTitle(title: string) { (this.panel.querySelector('h4') as HTMLElement).textContent = title; this.list.setAttribute('aria-label', title); }
  setRows(rows: Row[], selected: string, note = '') {
    this.selected = selected; this.note.textContent = note; this.note.classList.toggle('hidden', !note);
    const sig = JSON.stringify([rows, selected]); if (sig === this.sig) return; this.sig = sig;
    const focusV = (document.activeElement as HTMLElement | null)?.closest?.('.popt') ? (document.activeElement as HTMLElement).dataset.v : null, top = this.list.scrollTop;
    this.list.textContent = '';
    for (const r of rows) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'popt'; b.dataset.v = r.value; b.setAttribute('role', 'option'); b.setAttribute('aria-selected', String(r.value === selected));
      b.tabIndex = r.value === selected ? 0 : -1;
      const mk = document.createElement('i'); mk.className = 'mk'; mk.textContent = '▶'; b.appendChild(mk);
      if (r.dot) { const d = document.createElement('i'); d.className = 'dot ' + r.dot; b.appendChild(d); }
      const lab = document.createElement('span'); lab.className = 'lab'; lab.textContent = r.label; b.appendChild(lab);
      if (r.meta) { const m = document.createElement('em'); m.className = 'meta'; m.textContent = r.meta; b.appendChild(m); }
      if (r.desc) { const s = document.createElement('small'); s.className = 'desc'; s.textContent = r.desc; b.appendChild(s); }
      if (r.value === selected) b.classList.add('sel');
      this.list.appendChild(b);
    }
    this.list.scrollTop = top;
    if (focusV !== null && focusV !== undefined) (this.list.querySelector(`.popt[data-v="${CSS.escape(focusV)}"]`) as HTMLElement | null)?.focus();
  }
  private focusSelected() { const el = (this.list.querySelector('.popt.sel') ?? this.list.querySelector('.popt')) as HTMLElement | null; el?.focus(); }
}
