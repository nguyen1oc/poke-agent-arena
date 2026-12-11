// Đọc phần transcript chưa xử lý theo luồng (bộ nhớ có giới hạn) và trộn nhiều file theo thời gian, để chiếu lại.
// Chỉ đọc; không giữ nội dung quá một dòng; dòng quá dài (> 16 MB) bị bỏ qua như đường đọc thường.
import fs from 'node:fs';
import { openRegular } from './safefs';

const CHUNK = 256 * 1024, MAX_LINE = 16 * 1024 * 1024;
const LINE_RE = /"type"\s*:\s*"(assistant|user|system)"/;
const TS_RE = /"timestamp"\s*:\s*"([^"]{10,40})"/;

export interface RLine { ts: number; weight: number; text: string; end: number }
/** Một dòng liên quan: ts lấy bằng regex (không parse JSON), weight 1 nếu là message có usage hoặc prompt gõ tay (đơn vị "công việc"). */
export function classifyLine(text: string, lastTs: number): { ts: number; weight: number } | null {
  const m = LINE_RE.exec(text); if (!m) return null;
  const tm = TS_RE.exec(text); const t = tm ? Date.parse(tm[1]) : NaN;
  const weight = m[1] === 'assistant' ? (text.includes('"usage"') ? 1 : 0) : m[1] === 'user' ? (text.includes('"promptSource"') ? 1 : 0) : 0;
  return { ts: Number.isFinite(t) ? t : lastTs, weight };
}

/** Đọc tuần tự các dòng ĐẦY ĐỦ trong [pos, limit). Dòng dở ở cuối (chưa có \n) không được tiêu thụ. */
export class LineReader {
  private buf: Buffer = Buffer.alloc(0); private p = 0; private bufAbs: number; private head: RLine | null | undefined; private lastTs = 0; private eof = false;
  constructor(readonly path: string, start: number, private limit: number) { this.bufAbs = start; }
  private fill(): boolean {
    if (this.eof) return false;
    const readPos = this.bufAbs + this.buf.length; if (readPos >= this.limit) return false;
    const fd = openRegular(this.path); if (fd < 0) { this.eof = true; return false; }
    try {
      const len = Math.min(CHUNK, this.limit - readPos), b = Buffer.alloc(len); const n = fs.readSync(fd, b, 0, len, readPos);
      if (n <= 0) { this.eof = true; return false; }
      this.buf = Buffer.concat([this.buf.subarray(this.p), b.subarray(0, n)]); this.bufAbs += this.p; this.p = 0; return true;
    } catch { this.eof = true; return false; } finally { try { fs.closeSync(fd); } catch { /* bỏ */ } }
  }
  /** Vị trí ngay sau dòng đầy đủ cuối cùng đã quét. */
  get pos() { return this.bufAbs + this.p; }
  private rawLine(): { text: string; end: number } | null {
    for (;;) {
      const nl = this.buf.indexOf(10, this.p);
      if (nl >= 0) {
        const a = this.p; this.p = nl + 1; const end = this.bufAbs + nl + 1;
        if (nl - a > MAX_LINE) continue;
        return { text: this.buf.toString('utf8', a, nl), end };
      }
      if (this.buf.length - this.p > MAX_LINE) this.p = this.buf.length; // dòng quá dài: bỏ phần đã đọc
      if (!this.fill()) return null;
    }
  }
  peek(): RLine | null {
    if (this.head !== undefined) return this.head;
    for (;;) {
      const l = this.rawLine(); if (!l) { this.head = null; return null; }
      const c = classifyLine(l.text, this.lastTs); if (!c) continue;
      this.lastTs = c.ts; this.head = { ts: c.ts, weight: c.weight, text: l.text, end: l.end }; return this.head;
    }
  }
  take(): RLine | null { const h = this.peek(); this.head = undefined; return h; }
}

/** Đếm công việc (message + prompt) có ts >= startTs trong phần chưa xử lý, và khoảng thời gian. Có giới hạn thời gian: quá hạn thì ngoại suy theo số byte. */
export function scanPending(files: { path: string; offset: number; limit: number }[], startTs: number, budgetMs = 1500): { work: number; minTs: number; maxTs: number } {
  const t0 = Date.now(); let work = 0, minTs = Infinity, maxTs = 0, doneBytes = 0; const totalBytes = files.reduce((s, f) => s + Math.max(0, f.limit - f.offset), 0);
  for (const f of files) {
    const r = new LineReader(f.path, f.offset, f.limit); let l: RLine | null;
    while ((l = r.take())) {
      if (l.ts >= startTs) { work += l.weight; if (l.weight) { if (l.ts < minTs) minTs = l.ts; if (l.ts > maxTs) maxTs = l.ts; } }
      if (Date.now() - t0 > budgetMs && doneBytes + (r.pos - f.offset) > 0) break;
    }
    doneBytes += Math.max(0, r.pos - f.offset);
    if (Date.now() - t0 > budgetMs) { if (doneBytes > 0 && doneBytes < totalBytes) work = Math.round(work * (totalBytes / doneBytes)); break; }
  }
  return { work, minTs: Number.isFinite(minTs) ? minTs : 0, maxTs };
}

/** Dòng liên quan cuối cùng trong [max(0, upto-128 KB), upto): ts và có phải end_turn không (để khôi phục trạng thái subagent đang dở). */
export function tailOf(path: string, upto: number): { ts: number; endTurn: boolean } | null {
  const fd = openRegular(path); if (fd < 0) return null;
  try {
    const from = Math.max(0, upto - 131072), len = upto - from; if (len <= 0) return null;
    const b = Buffer.alloc(len); const n = fs.readSync(fd, b, 0, len, from); const lines = b.toString('utf8', 0, n).split('\n');
    if (from > 0) lines.shift(); // dòng đầu có thể bị cắt
    let last = 0;
    for (let i = lines.length - 1; i >= 0; i--) { const c = classifyLine(lines[i], last); if (c && c.ts) return { ts: c.ts, endTurn: /"type"\s*:\s*"assistant"/.test(lines[i]) && /"stop_reason"\s*:\s*"end_turn"/.test(lines[i]) }; }
    return null;
  } catch { return null; } finally { try { fs.closeSync(fd); } catch { /* bỏ */ } }
}

/** Trộn nhiều reader theo ts (hòa: theo thứ tự cho trước). Thứ tự trong từng file luôn được giữ. */
export class MergedLines<T extends { reader: LineReader }> {
  constructor(private readers: T[]) {}
  next(): { src: T; line: RLine } | null {
    let best: T | null = null, bt = Infinity;
    for (const r of this.readers) { const h = r.reader.peek(); if (h && h.ts < bt) { bt = h.ts; best = r; } }
    if (!best) return null;
    return { src: best, line: best.reader.take()! };
  }
  /** ts của dòng kế tiếp của một reader (không tiêu thụ), null nếu hết. */
  peekTs(r: T): number | null { return r.reader.peek()?.ts ?? null; }
}
