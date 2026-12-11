/** Thoát ký tự HTML cho mọi chuỗi từ bên ngoài (tên agent...) trước khi đưa vào innerHTML. */
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
