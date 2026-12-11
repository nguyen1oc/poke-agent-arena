// Phân giải đường dẫn tĩnh an toàn: từ chối NUL, mã hóa lỗi, thoát khỏi thư mục gốc. Trả đường dẫn file hoặc mã trạng thái lỗi.
import fs from 'node:fs';
import path from 'node:path';

export function staticPath(dist: string, rawUrl: string): string | 400 | 403 {
  let p: string;
  try { p = decodeURIComponent(new URL(rawUrl || '/', 'http://x').pathname); } catch { return 400; }
  if (p.includes('\0') || p.includes('\\')) return 400;
  if (p === '/' || p === '') p = '/index.html';
  const file = path.normalize(path.join(dist, p));
  if (!file.startsWith(dist + path.sep)) return 403;
  return file;
}
/** Đọc file mà không bao giờ ném lỗi (đường dẫn lạ trả null). */
export function safeRead(file: string, cb: (data: Buffer | null) => void) {
  try { fs.readFile(file, (err, data) => cb(err ? null : data)); } catch { cb(null); }
}
