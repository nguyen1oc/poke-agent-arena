import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// Dọn thư mục tạm của test sau khi chạy (thay cho "rm -rf", chạy được trên Windows).
export default function setup() {
  const tmp = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.test-tmp');
  return () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* bỏ */ } };
}
