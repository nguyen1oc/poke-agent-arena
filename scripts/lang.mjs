// Ngôn ngữ thông báo của các script: tiếng Việt nếu locale hệ thống là tiếng Việt, ngược lại tiếng Anh (ARENA_LANG=vi|en ghi đè).
const env = process.env;
const pick = [env.ARENA_LANG, env.LC_ALL, env.LC_MESSAGES, env.LANG, env.LANGUAGE].find((v) => v && v !== 'C' && v !== 'POSIX')
  ?? (() => { try { return Intl.DateTimeFormat().resolvedOptions().locale; } catch { return ''; } })();
export const isVi = /^vi/i.test(pick ?? '');
export const tr = (vi, en) => (isVi ? vi : en);
