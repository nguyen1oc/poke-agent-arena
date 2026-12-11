// Mở file đọc an toàn: không theo liên kết tượng trưng, không treo ở FIFO/thiết bị, chỉ file thường.
import fs from 'node:fs';

const C = fs.constants;
/** fd của file thường (đọc), hoặc -1. O_NOFOLLOW chặn symlink; O_NONBLOCK để FIFO không làm treo; kiểm tra lại bằng fstat. */
export function openRegular(p: string): number {
  let fd = -1;
  try {
    fd = fs.openSync(p, C.O_RDONLY | (C.O_NOFOLLOW ?? 0) | (C.O_NONBLOCK ?? 0));
    if (fs.fstatSync(fd).isFile()) return fd;
  } catch { /* không mở được */ }
  if (fd >= 0) try { fs.closeSync(fd); } catch { /* bỏ */ }
  return -1;
}
/** Đọc tối đa `max` byte đầu của file thường; null nếu không phải file thường hoặc lỗi. */
export function readHead(p: string, max: number): Buffer | null {
  const fd = openRegular(p); if (fd < 0) return null;
  try { const buf = Buffer.alloc(max); const n = fs.readSync(fd, buf, 0, max, 0); return buf.subarray(0, n); } catch { return null; } finally { try { fs.closeSync(fd); } catch { /* bỏ */ } }
}
/** Mở file tạm để ghi: xóa bản cũ (kể cả symlink: chỉ xóa liên kết, không đụng đích), rồi tạo mới O_EXCL|O_NOFOLLOW, quyền cho trước. */
export function openTmpWrite(p: string, mode: number): number {
  try { fs.unlinkSync(p); } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e; }
  return fs.openSync(p, C.O_WRONLY | C.O_CREAT | C.O_EXCL | (C.O_NOFOLLOW ?? 0), mode);
}
