// Từ điển giao diện song ngữ Việt/Anh. Toàn bộ chữ người dùng nhìn thấy nằm ở đây (và chỉ ở đây);
// kiểu của `en` buộc phải có đủ mọi khóa của `vi`, và tests/i18n.test.ts kiểm tra cả dấu {tham số}.
// Tên Pokémon và tên kỹ năng giữ nguyên tiếng Anh.
import { setAgentLabeler } from '../shared/config';
import type { SourceInfo } from '../shared/types';

export type Lang = 'vi' | 'en';

const vi = {
  'doc.title': 'Poke Agent Arena',
  'lang.title': 'Ngôn ngữ / Language',
  'brand.sub': 'Claude Code trực tiếp · chỉ chạy local',
  'status.connecting': 'Đang kết nối',
  'status.live': 'Trực tiếp',
  'status.off': 'Mất kết nối',
  'status.offTip': 'Mất kết nối, đang thử lại...',
  'sess.title': 'Chọn phiên Claude Code',
  'sess.label': 'Phiên',
  'sess.all': 'Tất cả',
  'sess.item': 'Phiên {id}',
  'sess.empty': 'Chưa có phiên nào đang chạy. Khi Claude Code làm việc, các phiên sẽ hiện ở đây.',
  'sess.source': '{src} · {id}',
  'src.offline': 'Không đọc được dữ liệu của {name} (chưa có hoặc đang bận). Game thử lại tự động.',
  'qual.title': 'Chất lượng đồ họa',
  'qual.label': 'Đồ họa',
  'q.low': 'Thấp', 'q.low.d': 'Không phát sáng, ít hạt, ít đồ trang trí, nước đứng yên. Nhẹ nhất.',
  'q.medium': 'Vừa', 'q.medium.d': 'Có phát sáng và nước chuyển động, hạt 80%.',
  'q.high': 'Cao', 'q.high.d': 'Đủ hiệu ứng: phát sáng, hạt 100%, ánh sáng đầy đủ.',
  'q.auto': 'Đã tự hạ xuống "{q}" vì máy chạy chậm (dưới {fps} fps). Chọn lại để đổi.',
  'pick.btn': 'Pokémon',
  'demo.btn': 'Demo',
  'demo.evolve': 'Tiến hóa', 'demo.kill': 'Hạ boss', 'demo.error': 'Lỗi API', 'demo.summon': 'Triệu hồi', 'demo.sound': 'Thử âm thanh',
  'demo.attack': 'Boss đánh', 'demo.charge': 'Charge', 'demo.faint': 'Làm gục', 'demo.revive': 'Hồi sinh', 'demo.wipe': 'Cả đội gục',
  'demo.next': 'Boss kế', 'demo.replay': 'Chiếu lại', 'demo.exit': 'Thoát demo',
  'feed.title': 'Nhật ký trận đấu',
  'hint': 'Kéo chuột: xoay · Lăn chuột: zoom · Phím mũi tên: xoay',
  'boss.armor': 'GIÁP',
  'boss.loop': 'Vòng {n}',
  'boss.armorBroken': 'Giáp vỡ! x{m}',
  'notice.ok': 'Đã hiểu',
  // thông báo từ server (server chỉ gửi mã + giá trị)
  'n.newer': 'File lưu do phiên bản game mới hơn (v{v}) tạo ra nên game này KHÔNG ghi đè. Hãy cập nhật game hoặc đổi ARENA_STATE_FILE. Lần chạy này không lưu tiến độ.',
  'n.corrupt': 'File lưu bị hỏng ({why}). Đã dời sang {file} (không xóa).',
  'n.corruptStuck': 'File lưu bị hỏng ({why}) và không dời được; game không ghi đè nó. Lần chạy này không lưu tiến độ.',
  'n.missing': 'Không thấy file lưu chính.',
  'n.restored': 'Đã khôi phục từ bản sao lưu gần nhất (.bak); có thể mất vài phút tiến độ.',
  'n.bakNewer': 'Bản sao lưu do phiên bản game mới hơn tạo ra nên không dùng. Lần chạy này không lưu tiến độ.',
  'n.fresh': 'Không có bản sao lưu dùng được; bắt đầu mới.',
  'n.why.notObject': 'không phải đối tượng', 'n.why.noGame': 'thiếu game', 'n.why.badXp': 'xp có giá trị sai', 'n.why.badAssign': 'assign có giá trị sai',
  'n.why.read': 'không đọc được', 'n.why.json': 'JSON hỏng', 'n.why.noVersion': 'thiếu version', 'n.why.unknownVersion': 'version không rõ', 'n.why.other': 'dữ liệu sai',
  // âm thanh
  'snd.title': 'Âm thanh', 'snd.music': 'Nhạc', 'snd.sfx': 'Hiệu ứng', 'snd.mute': 'Tắt tiếng (phím M)', 'snd.bg': 'Phát khi cửa sổ bị ẩn',
  'snd.battle': 'Chiến đấu', 'snd.elite': 'Boss elite', 'snd.calm': 'Yên bình',
  'snd.default': 'Mặc định', 'snd.chip': '8-bit', 'snd.own': 'Nhạc của bạn',
  'snd.srcAria': 'Nguồn nhạc {mode}: bấm để đổi',
  'snd.btnMuted': 'Im lặng', 'snd.btnLocked': 'Chạm để bật', 'snd.btnOn': 'Âm thanh',
  'snd.tipMuted': 'Đang tắt tiếng (M để bật)', 'snd.tipLocked': 'Trình duyệt chặn âm thanh cho tới khi bạn bấm vào cửa sổ', 'snd.tipOn': 'Âm thanh (M: tắt/bật)',
  'snd.noFile': ' (chưa có file)', 'snd.notDl': ' (chưa tải)',
  'snd.lockedNote': 'Âm thanh sẽ bật khi bạn bấm vào cửa sổ (ví dụ nút Bắt đầu).',
  'snd.chipTitle': '8-bit tự sinh', 'snd.noteChip': 'chưa có file, dùng 8-bit', 'snd.noteDefault': 'chưa có file của bạn, dùng mặc định',
  // phần chiếu lại
  'rp.title': 'Trận đấu lúc bạn vắng mặt', 'rp.speed': 'Tốc độ', 'rp.skip': 'Bỏ qua',
  'rp.sumTitle': 'Tổng kết trận lúc bạn vắng mặt', 'rp.skipped': ' (đã bỏ qua phần chiếu)', 'rp.each': 'Từng Pokémon',
  'rp.hint': 'Bấm để đóng (tự đóng sau {s} giây)',
  'rp.prompts': 'Prompt', 'rp.tokens': 'Token', 'rp.damage': 'Sát thương', 'rp.bosses': 'Boss bị hạ',
  'rp.lvRange': '{name}: Lv {a} → {b}, +{xp} XP{evo}', 'rp.lvOnly': '{name}: Lv {lv}, +{xp} XP', 'rp.evo': ' · TIẾN HÓA!',
  // hộp chọn Pokémon
  'p.titleFirst': 'Chọn Pokémon của bạn', 'p.titleAll': 'Chọn Pokémon cho từng agent',
  'p.noteFirst': 'Bạn bắt đầu với một Pokémon. Khi có subagent xuất hiện, hộp chọn nhanh sẽ hiện ra để bạn chọn Pokémon cho loại agent đó.',
  'p.noteAll': 'Mỗi cặp (agent + Pokémon) có thanh XP riêng. Đổi Pokémon: cặp mới bắt đầu từ Lv 1 (hoặc XP cũ nếu từng dùng); đổi lại thì khôi phục.',
  'p.foldShow': 'Hiện {n} agent dựng sẵn chưa từng dùng', 'p.foldHide': 'Ẩn {n} agent dựng sẵn chưa từng dùng',
  'p.close': 'Đóng', 'p.noXp': 'Chưa tính XP cho đến khi bấm "Bắt đầu".', 'p.start': 'Bắt đầu',
  'p.unused': ' · chưa dùng', 'p.none': 'Chưa chọn', 'p.pickOne': 'Chọn một Pokémon:', 'p.change': 'Đổi Pokémon:',
  'p.warn': 'Lưu ý: dòng này cũng đang gán cho {names}. Vẫn dùng được, nhưng mỗi cặp có XP riêng.',
  'src.user': 'của bạn', 'src.plugin': 'plugin', 'src.project': 'dự án', 'src.builtin': 'dựng sẵn', 'src.seen': 'đã dùng',
  'sc.appeared': 'vừa xuất hiện', 'sc.waiting': '+{n} chờ', 'sc.choose': 'Chọn Pokémon (tự chọn sau {s})', 'sc.secs': '{s} giây',
  // tên agent
  'agent.main': 'Agent chính', 'agent.coder': 'Coder', 'agent.researcher': 'Nhà nghiên cứu', 'agent.code-reviewer': 'Reviewer', 'agent.data-auditor': 'Kiểm toán dữ liệu',
  'agent.ml-evaluator': 'Đánh giá ML', 'agent.quick-writer': 'Người viết', 'agent.web-fetch': 'Web fetch', 'agent.general-purpose': 'Đa dụng',
  // hệ
  'el.fire': 'LỬA', 'el.water': 'NƯỚC', 'el.grass': 'CỎ', 'el.ghost': 'MA', 'el.dark': 'TỐI', 'el.ground': 'ĐẤT', 'el.rock': 'ĐÁ', 'el.ice': 'BĂNG', 'el.electric': 'ĐIỆN', 'el.psychic': 'SIÊU',
  'el.dragon': 'RỒNG', 'el.fighting': 'VÕ', 'el.steel': 'THÉP', 'el.flying': 'BAY', 'el.poison': 'ĐỘC', 'el.normal': 'THƯỜNG',
  // thẻ đội hình
  'card.pending': 'Chờ chọn...', 'card.down': 'GỤC',
  // thông báo lớn, chữ nổi, nhật ký
  'bn.evolve': 'TIẾN HÓA!', 'bn.bossDown': 'BOSS BỊ HẠ!', 'bn.bossDownSub': 'Boss #{n} đã gục', 'bn.armor': 'GIÁP NỨT!', 'bn.armorSub': 'Sát thương x2',
  'bn.wipe': 'CẢ ĐỘI GỤC!', 'bn.wipeSub': 'Boss hồi 15% máu · cả đội đứng dậy sau {s} giây', 'bn.aoe': 'ĐÒN DIỆN RỘNG!', 'bn.aoeSub': 'Boss elite đánh cả đội (60% mỗi người)',
  'fl.summon': 'Triệu hồi!', 'fl.revive': 'Hồi sinh! 50% HP', 'fl.bump': 'Va chạm', 'fl.miss': 'Trượt!', 'fl.faint': 'GỤC!', 'fl.stored': '+{n} cất lại',
  'fl.charge': 'CHARGE! ', 'fl.last': 'ĐÒN CUỐI! ', 'fl.release': 'NHẢ SÁT THƯƠNG! ', 'fl.crit': 'CRIT! ',
  'fl.tokens': '{n} token', 'fl.chargeSub': 'đòn kết của cả task', 'fl.finisher': 'đòn kết', 'fl.storedSub': 'sát thương cất lại',
  'log.newAgent': 'Agent mới: <b>{agent}</b> nhận {poke}', 'log.switch': '<b>{agent}</b> đổi sang {poke} ({lv})',
  'log.summonPending': 'Triệu hồi: <b>{name}</b> (chờ chọn Pokémon)', 'log.summon': 'Triệu hồi: <b>{name}</b> ({poke})', 'log.return': 'Quay lại: <b>{name}</b> ({poke})',
  'log.miss': '<b>{name}</b> đánh trượt, boss phản công!', 'log.apiError': 'Lỗi API: cả đội bị choáng!',
  'log.evolve': '{from} tiến hóa thành <b>{to}</b>! (Lv {lv})', 'log.levelUp': '{name} lên Lv {lv}',
  'log.revive': '<b>{name}</b> hồi sinh (50% HP)', 'log.killHeal': 'Hạ boss: cả đội hồi 30% HP',
  'log.wipe': 'Cả đội gục! Boss hồi 15%, mọi người đứng dậy sau {s} giây.',
  'log.bossDead': '<b>Boss #{n} bị hạ!</b>', 'log.bossSpawn': 'Boss #{n} xuất hiện{elite}: {name}',
  'log.bossCounter': 'Boss phản công', 'log.bossSweep': 'Boss quét cả đội', 'log.bossAttack': 'Boss tấn công',
  'log.hit': '<b>{name}</b> -{amt} {tok}{crit}{kind}',
  'log.crit': ' · giáp nứt!', 'log.kCharge': ' · CHARGE', 'log.kLast': ' · đòn cuối', 'log.kRelease': ' · nhả sát thương cất',
  'log.faintTag': ' · GỤC', 'log.bossHitLine': '{verb}: <b>{name}</b> -{lost} HP{faint}',
} as const;
export type Key = keyof typeof vi;

const en: Record<Key, string> = {
  'doc.title': 'Poke Agent Arena',
  'lang.title': 'Ngôn ngữ / Language',
  'brand.sub': 'Claude Code live · runs locally only',
  'status.connecting': 'Connecting',
  'status.live': 'Live',
  'status.off': 'Disconnected',
  'status.offTip': 'Connection lost, retrying...',
  'sess.title': 'Choose a Claude Code session',
  'sess.label': 'Session',
  'sess.all': 'All',
  'sess.item': 'Session {id}',
  'sess.empty': 'No session is running yet. When Claude Code is working, its sessions appear here.',
  'sess.source': '{src} · {id}',
  'src.offline': 'Data from {name} is unavailable (missing or busy). The game retries automatically.',
  'qual.title': 'Graphics quality',
  'qual.label': 'Graphics',
  'q.low': 'Low', 'q.low.d': 'No glow, fewer particles, fewer props, still water. Lightest.',
  'q.medium': 'Medium', 'q.medium.d': 'Glow and moving water, 80% particles.',
  'q.high': 'High', 'q.high.d': 'Full effects: glow, 100% particles, full lighting.',
  'q.auto': 'Automatically lowered to "{q}" because the machine is slow (under {fps} fps). Pick again to change.',
  'pick.btn': 'Pokémon',
  'demo.btn': 'Demo',
  'demo.evolve': 'Evolve', 'demo.kill': 'Defeat boss', 'demo.error': 'API error', 'demo.summon': 'Summon', 'demo.sound': 'Test sound',
  'demo.attack': 'Boss attack', 'demo.charge': 'Charge', 'demo.faint': 'Faint', 'demo.revive': 'Revive', 'demo.wipe': 'Team wipe',
  'demo.next': 'Next boss', 'demo.replay': 'Replay', 'demo.exit': 'Exit demo',
  'feed.title': 'Battle log',
  'hint': 'Drag: rotate · Scroll: zoom · Arrow keys: rotate',
  'boss.armor': 'ARMOR',
  'boss.loop': 'Loop {n}',
  'boss.armorBroken': 'Armor broken! x{m}',
  'notice.ok': 'Got it',
  'n.newer': 'The save file was created by a newer version of the game, so this game will NOT overwrite it (v{v}). Update the game or change ARENA_STATE_FILE. Progress is not saved this run.',
  'n.corrupt': 'The save file is damaged ({why}). It was moved to {file} (not deleted).',
  'n.corruptStuck': 'The save file is damaged ({why}) and could not be moved; the game will not overwrite it. Progress is not saved this run.',
  'n.missing': 'The main save file was not found.',
  'n.restored': 'Restored from the most recent backup (.bak); a few minutes of progress may be lost.',
  'n.bakNewer': 'The backup was created by a newer version of the game, so it is not used. Progress is not saved this run.',
  'n.fresh': 'No usable backup; starting fresh.',
  'n.why.notObject': 'not an object', 'n.why.noGame': 'missing game', 'n.why.badXp': 'xp has an invalid value', 'n.why.badAssign': 'assign has an invalid value',
  'n.why.read': 'could not be read', 'n.why.json': 'broken JSON', 'n.why.noVersion': 'missing version', 'n.why.unknownVersion': 'unknown version', 'n.why.other': 'invalid data',
  'snd.title': 'Sound', 'snd.music': 'Music', 'snd.sfx': 'Effects', 'snd.mute': 'Mute (M key)', 'snd.bg': 'Play when the window is hidden',
  'snd.battle': 'Battle', 'snd.elite': 'Elite boss', 'snd.calm': 'Calm',
  'snd.default': 'Default', 'snd.chip': '8-bit', 'snd.own': 'Your music',
  'snd.srcAria': 'Music source for {mode}: click to change',
  'snd.btnMuted': 'Muted', 'snd.btnLocked': 'Tap to enable', 'snd.btnOn': 'Sound',
  'snd.tipMuted': 'Muted (press M to unmute)', 'snd.tipLocked': 'The browser blocks audio until you click the window', 'snd.tipOn': 'Sound (M: mute/unmute)',
  'snd.noFile': ' (no file)', 'snd.notDl': ' (not downloaded)',
  'snd.lockedNote': 'Sound turns on when you click the window (for example the Start button).',
  'snd.chipTitle': 'Generated 8-bit', 'snd.noteChip': 'no file, using 8-bit', 'snd.noteDefault': 'your file is missing, using the default',
  'rp.title': 'Battle while you were away', 'rp.speed': 'Speed', 'rp.skip': 'Skip',
  'rp.sumTitle': 'Summary of the battle while you were away', 'rp.skipped': ' (replay skipped)', 'rp.each': 'Each Pokémon',
  'rp.hint': 'Click to close (closes itself after {s} seconds)',
  'rp.prompts': 'Prompts', 'rp.tokens': 'Tokens', 'rp.damage': 'Damage', 'rp.bosses': 'Bosses defeated',
  'rp.lvRange': '{name}: Lv {a} → {b}, +{xp} XP{evo}', 'rp.lvOnly': '{name}: Lv {lv}, +{xp} XP', 'rp.evo': ' · EVOLVED!',
  'p.titleFirst': 'Choose your Pokémon', 'p.titleAll': 'Choose a Pokémon for each agent',
  'p.noteFirst': 'You start with one Pokémon. When a subagent appears, a quick picker lets you choose a Pokémon for that agent type.',
  'p.noteAll': 'Each (agent + Pokémon) pair has its own XP bar. Switching Pokémon starts the new pair at Lv 1 (or its old XP if used before); switching back restores it.',
  'p.foldShow': 'Show {n} unused built-in agents', 'p.foldHide': 'Hide {n} unused built-in agents',
  'p.close': 'Close', 'p.noXp': 'No XP is counted until you press "Start".', 'p.start': 'Start',
  'p.unused': ' · not used yet', 'p.none': 'Not chosen', 'p.pickOne': 'Choose a Pokémon:', 'p.change': 'Change Pokémon:',
  'p.warn': 'Note: this line is also assigned to {names}. You can still use it, but each pair has its own XP.',
  'src.user': 'yours', 'src.plugin': 'plugin', 'src.project': 'project', 'src.builtin': 'built-in', 'src.seen': 'seen',
  'sc.appeared': 'just appeared', 'sc.waiting': '+{n} waiting', 'sc.choose': 'Choose a Pokémon (auto-pick in {s})', 'sc.secs': '{s} s',
  'agent.main': 'Main agent', 'agent.coder': 'Coder', 'agent.researcher': 'Researcher', 'agent.code-reviewer': 'Reviewer', 'agent.data-auditor': 'Data auditor',
  'agent.ml-evaluator': 'ML evaluator', 'agent.quick-writer': 'Writer', 'agent.web-fetch': 'Web fetch', 'agent.general-purpose': 'General purpose',
  'el.fire': 'FIRE', 'el.water': 'WATER', 'el.grass': 'GRASS', 'el.ghost': 'GHOST', 'el.dark': 'DARK', 'el.ground': 'GROUND', 'el.rock': 'ROCK', 'el.ice': 'ICE', 'el.electric': 'ELECTRIC', 'el.psychic': 'PSYCHIC',
  'el.dragon': 'DRAGON', 'el.fighting': 'FIGHT', 'el.steel': 'STEEL', 'el.flying': 'FLYING', 'el.poison': 'POISON', 'el.normal': 'NORMAL',
  'card.pending': 'Choosing...', 'card.down': 'DOWN',
  'bn.evolve': 'EVOLVED!', 'bn.bossDown': 'BOSS DEFEATED!', 'bn.bossDownSub': 'Boss #{n} is down', 'bn.armor': 'ARMOR CRACKED!', 'bn.armorSub': 'Damage x2',
  'bn.wipe': 'TEAM WIPE!', 'bn.wipeSub': 'Boss heals 15% HP · the team gets up in {s} seconds', 'bn.aoe': 'AREA ATTACK!', 'bn.aoeSub': 'The elite boss hits the whole team (60% each)',
  'fl.summon': 'Summoned!', 'fl.revive': 'Revived! 50% HP', 'fl.bump': 'Bump', 'fl.miss': 'Miss!', 'fl.faint': 'FAINTED!', 'fl.stored': '+{n} stored',
  'fl.charge': 'CHARGE! ', 'fl.last': 'LAST STAND! ', 'fl.release': 'RELEASE! ', 'fl.crit': 'CRIT! ',
  'fl.tokens': '{n} tokens', 'fl.chargeSub': 'finisher of the whole task', 'fl.finisher': 'finisher', 'fl.storedSub': 'stored damage',
  'log.newAgent': 'New agent: <b>{agent}</b> got {poke}', 'log.switch': '<b>{agent}</b> switched to {poke} ({lv})',
  'log.summonPending': 'Summoned: <b>{name}</b> (waiting for a Pokémon pick)', 'log.summon': 'Summoned: <b>{name}</b> ({poke})', 'log.return': 'Returned: <b>{name}</b> ({poke})',
  'log.miss': '<b>{name}</b> missed, the boss counterattacked!', 'log.apiError': 'API error: the whole team is stunned!',
  'log.evolve': '{from} evolved into <b>{to}</b>! (Lv {lv})', 'log.levelUp': '{name} reached Lv {lv}',
  'log.revive': '<b>{name}</b> revived (50% HP)', 'log.killHeal': 'Boss defeated: the team heals 30% HP',
  'log.wipe': 'Team wipe! The boss heals 15%, everyone gets up in {s} seconds.',
  'log.bossDead': '<b>Boss #{n} defeated!</b>', 'log.bossSpawn': 'Boss #{n} appeared{elite}: {name}',
  'log.bossCounter': 'Boss countered', 'log.bossSweep': 'Boss swept the team', 'log.bossAttack': 'Boss attacked',
  'log.hit': '<b>{name}</b> -{amt} {tok}{crit}{kind}',
  'log.crit': ' · armor cracked!', 'log.kCharge': ' · CHARGE', 'log.kLast': ' · last stand', 'log.kRelease': ' · released stored damage',
  'log.faintTag': ' · FAINTED', 'log.bossHitLine': '{verb}: <b>{name}</b> -{lost} HP{faint}',
};
export const DICT: Record<Lang, Record<Key, string>> = { vi, en };

const KEY = 'arena.lang';
/** Ngôn ngữ mặc định: tiếng Việt nếu hệ thống dùng tiếng Việt, ngược lại tiếng Anh. */
export const detectLang = (nav: string | undefined = typeof navigator !== 'undefined' ? navigator.language : undefined): Lang => (/^vi\b/i.test(nav ?? '') ? 'vi' : 'en');
let cur: Lang = (() => { try { const s = localStorage.getItem(KEY); if (s === 'vi' || s === 'en') return s; } catch { /* không có */ } return detectLang(); })();
const subs = new Set<() => void>();
export const getLang = (): Lang => cur;
/** Đăng ký hàm vẽ lại khi đổi ngôn ngữ. */
export const onLang = (f: () => void) => { subs.add(f); };
export const t = (k: Key, p?: Record<string, string | number>): string => {
  const s = DICT[cur][k];
  return p ? s.replace(/\{(\w+)\}/g, (m, n) => (n in p ? String(p[n]) : m)) : s;
};
export const locale = () => (cur === 'vi' ? 'vi-VN' : 'en-US');
export const fmtN = (n: number) => Math.round(n).toLocaleString(locale());
export const AGENT_IDS = ['main', 'coder', 'researcher', 'code-reviewer', 'data-auditor', 'ml-evaluator', 'quick-writer', 'web-fetch', 'general-purpose'] as const;
/** Nguồn công việc ngoài Claude Code (từ snapshot): dùng để gắn nhãn agent "<id>:<tên>" và phiên "<tiền tố><6 hex>". */
let srcInfo: SourceInfo[] = [];
export const setSourceInfo = (s: SourceInfo[]) => { srcInfo = s; };
export function sessionLabel(id: string): string {
  const s = srcInfo.find((x) => x.sessionPrefix && id.length === x.sessionPrefix.length + 6 && id.startsWith(x.sessionPrefix) && /^[0-9a-f]{6}$/.test(id.slice(x.sessionPrefix.length)));
  return s ? t('sess.source', { src: s.label, id: id.slice(s.sessionPrefix.length) }) : id;
}
setAgentLabeler((a) => {
  if ((AGENT_IDS as readonly string[]).includes(a)) return t(('agent.' + a) as Key);
  const m = /^([a-z0-9-]{1,20}):([A-Za-z0-9 ._-]{1,40})$/.exec(a), s = m && srcInfo.find((x) => x.id === m[1]);
  return s ? s.label + ' · ' + m![2] : a;
});

/** Áp dụng chữ tĩnh trong index.html (data-i18n / data-i18n-title / data-i18n-aria), <html lang> và tiêu đề cửa sổ. */
export function applyStatic(root: ParentNode = document) {
  document.documentElement.lang = cur; document.title = t('doc.title');
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((e) => { e.textContent = t(e.dataset.i18n as Key); });
  root.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach((e) => { e.title = t(e.dataset.i18nTitle as Key); });
  root.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach((e) => { e.setAttribute('aria-label', t(e.dataset.i18nAria as Key)); });
  document.querySelectorAll<HTMLElement>('[data-langtoggle]').forEach((b) => {
    b.innerHTML = `<span class="lg${cur === 'vi' ? ' on' : ''}">VI</span><span class="lsep">|</span><span class="lg${cur === 'en' ? ' on' : ''}">EN</span>`;
    b.title = t('lang.title'); b.setAttribute('aria-label', t('lang.title'));
  });
}
/** Gắn bộ lắng nghe bấm cho mọi nút [data-langtoggle] (kể cả nút dựng sau này). */
export function bindLangToggle() { document.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('[data-langtoggle]')) setLang(cur === 'vi' ? 'en' : 'vi'); }); }
export function setLang(l: Lang) {
  if (l === cur) return; cur = l;
  try { localStorage.setItem(KEY, l); } catch { /* bỏ */ }
  applyStatic(); for (const f of subs) f();
}
