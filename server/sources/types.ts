// Giao diện chung cho các nguồn công việc (Claude Code là nguồn gốc; công cụ lập trình khác có thể thêm vào). Nguồn chỉ cung cấp Activity (ID, loại, số token, thời gian), không có nội dung.
import type { Activity } from '../../src/shared/types';

/** Một sự kiện của nguồn, kèm khóa offset để lưu tiến độ (offset = mốc thời gian lớn nhất đã xử lý của khóa đó). Khóa kết thúc bằng ":none" không lưu offset. */
export interface SourceItem { ts: number; key: string; act: Activity; weight: number }
export type SourceStatus = 'online' | 'offline';

export interface Source {
  /** Mã ngắn, chữ thường. Khóa offset bắt đầu bằng "<id>:"; loại agent của nguồn là "<id>:<tên>". */
  readonly id: string;
  /** Tên hiển thị (ví dụ trong nhãn phiên/agent và thông báo ngoại tuyến). */
  readonly label: string;
  /** Tiền tố đúng 2 ký tự của id phiên do nguồn tạo (id phiên = tiền tố + 6 ký tự hex), để giao diện gắn nhãn. */
  readonly sessionPrefix: string;
  status(): SourceStatus;
  /** Nạp offset đã lưu (để không đọc lại phần đã xử lý). */
  load(offsets: Record<string, number>): void;
  /** Lấy các sự kiện còn chờ (đã sắp theo thời gian) và xóa khỏi hàng đợi. */
  take(): SourceItem[];
  start(): void;
  stop(): void;
}

/** Cách bật một nguồn: detect = có nên tự bật không (khi không đặt ARENA_SOURCES); create = tạo nguồn. */
export interface SourceFactory { id: string; detect(env: Record<string, string | undefined>): boolean; create(env: Record<string, string | undefined>): Source }

/** ARENA_SOURCES (danh sách phân cách bằng dấu phẩy): không đặt = tự bật nguồn nào detect() đúng; có đặt = chỉ các nguồn được liệt kê ("claude" luôn chạy, không cần liệt kê). */
export function parseSources(env: Record<string, string | undefined>): { auto: boolean; ids: string[] } {
  const raw = (env.ARENA_SOURCES ?? '').toLowerCase().split(',').map((s) => s.trim()).filter((s) => s && s !== 'claude');
  return { auto: !(env.ARENA_SOURCES ?? '').trim(), ids: raw };
}
/** Chọn nguồn từ các factory đã có theo ARENA_SOURCES. */
export function pickSources(env: Record<string, string | undefined>, factories: SourceFactory[]): Source[] {
  const want = parseSources(env), out: Source[] = [], seen = new Set<string>();
  for (const f of factories) {
    if (seen.has(f.id)) continue; seen.add(f.id);
    if (want.auto ? f.detect(env) : want.ids.includes(f.id)) { try { out.push(f.create(env)); } catch { /* nguồn lỗi không làm sập game */ } }
  }
  return out;
}
