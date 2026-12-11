// Ngôn ngữ cho thông báo của server/launcher: tiếng Việt nếu locale hệ thống là tiếng Việt, ngược lại tiếng Anh.
// ARENA_LANG=vi|en ghi đè. (Giao diện trong trình duyệt có công tắc riêng.)
export function serverLang(env: NodeJS.ProcessEnv = process.env): 'vi' | 'en' {
  const pick = [env.ARENA_LANG, env.LC_ALL, env.LC_MESSAGES, env.LANG, env.LANGUAGE].find((v) => v && v !== 'C' && v !== 'POSIX')
    ?? (() => { try { return Intl.DateTimeFormat().resolvedOptions().locale; } catch { return ''; } })();
  return /^vi/i.test(pick ?? '') ? 'vi' : 'en';
}
export const tr = (vi: string, en: string, env?: NodeJS.ProcessEnv) => (serverLang(env) === 'vi' ? vi : en);
