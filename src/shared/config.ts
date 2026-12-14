// =====================================================================
//  CẤU HÌNH DUY NHẤT của Poke Agent Arena - chỉnh file này để tùy biến.
//  Server và trình duyệt cùng đọc file này. Sửa xong chạy lại `npm start`.
//  (State XP lưu CHỈ XP, không lưu level, nên đổi đường cong level ở đây là áp dụng ngay.)
// =====================================================================

import { GENERATED_LINES, GENERATED_ORDER, GENERATED_STATS } from './pool.generated';

export type Tier = 1 | 2 | 3; // K1 = đọc/tìm, K2 = sửa/chạy (main: gọi subagent), K3 = kết thúc (main: hết lượt)
export type VfxKind = 'projectile' | 'beam' | 'cone' | 'nova' | 'chain' | 'dash';
export type Element =
  | 'fire' | 'water' | 'grass' | 'dragon' | 'fighting' | 'ghost' | 'psychic' | 'dark'
  | 'ground' | 'rock' | 'ice' | 'steel' | 'flying' | 'poison' | 'normal' | 'electric' | 'bug';

export interface Skill { name: string; el: Element; vfx: VfxKind }
export interface Form { dex: number; name: string }
export interface LineEntry {
  color: string;               // màu thẻ đội
  /** 1-3 dạng. 3 dạng: Lv1 / Lv(evolveLevels[0]) / Lv(evolveLevels[1]); 2 dạng: Lv1 / Lv(XP.evolveLevelTwoForms); 1 dạng: không tiến hóa. Xem evolveLevelsFor. */
  forms: Form[];
  /** skills[tier][stage]: stage = chỉ số dạng, nên mỗi mảng có đúng forms.length phần tử. */
  skills: { 1: Skill[]; 2: Skill[]; 3: Skill[] };
  /** Hệ chính (để lọc trong màn chọn); thiếu thì lấy hệ của K1 dạng đầu. */
  el?: Element;
}
export interface RosterEntry extends LineEntry { label: string }

const sk = (name: string, el: Element, vfx: VfxKind): Skill => ({ name, el, vfx });

// Màu theo hệ (dùng cho VFX và số damage)
export const ELEMENT_COLORS: Record<Element, string> = {
  fire: '#ff7a2f', water: '#3fa7ff', grass: '#59d36b', dragon: '#7a5cff', fighting: '#d9452f',
  ghost: '#8a63c9', psychic: '#ff5fa2', dark: '#6b5a73', ground: '#d2a45a', rock: '#b8a86b',
  ice: '#8fe8f5', steel: '#b9c4d6', flying: '#a8b8ff', poison: '#b45fd1', normal: '#e6e0d0', electric: '#ffe45c', bug: '#a8c63a',
};

// 13 dòng viết tay (12 starter gen 1-4 + Gastly), 3 dạng tiến hóa (Lv16/36) và 3 kỹ năng x 3 dạng (K1/K2/K3). GIỮ NGUYÊN, không sinh lại.
// Các họ Gen 1-4 còn lại (trừ huyền thoại/thần thoại) nằm trong pool.generated.ts do scripts/build-pool.mjs sinh ra.
const HAND_LINES: Record<string, LineEntry> = {
  charmander: {
    color: '#ff8a3d',
    forms: [{ dex: 4, name: 'Charmander' }, { dex: 5, name: 'Charmeleon' }, { dex: 6, name: 'Charizard' }],
    skills: {
      1: [sk('Ember', 'fire', 'projectile'), sk('Flame Burst', 'fire', 'chain'), sk('Flamethrower', 'fire', 'beam')],
      2: [sk('Dragon Breath', 'dragon', 'cone'), sk('Dragon Claw', 'dragon', 'dash'), sk('Dragon Pulse', 'dragon', 'projectile')],
      3: [sk('Fire Fang', 'fire', 'dash'), sk('Fire Blast', 'fire', 'nova'), sk('Blast Burn', 'fire', 'nova')],
    },
  },
  chimchar: {
    color: '#ff5d3a',
    forms: [{ dex: 390, name: 'Chimchar' }, { dex: 391, name: 'Monferno' }, { dex: 392, name: 'Infernape' }],
    skills: {
      1: [sk('Flame Wheel', 'fire', 'dash'), sk('Fire Spin', 'fire', 'nova'), sk('Heat Wave', 'fire', 'cone')],
      2: [sk('Mach Punch', 'fighting', 'dash'), sk('Fire Punch', 'fire', 'dash'), sk('Close Combat', 'fighting', 'chain')],
      3: [sk('Acrobatics', 'flying', 'dash'), sk('Blaze Kick', 'fire', 'dash'), sk('Flare Blitz', 'fire', 'dash')],
    },
  },
  gastly: {
    color: '#9b6bff',
    forms: [{ dex: 92, name: 'Gastly' }, { dex: 93, name: 'Haunter' }, { dex: 94, name: 'Gengar' }],
    skills: {
      1: [sk('Lick', 'ghost', 'dash'), sk('Night Shade', 'ghost', 'beam'), sk('Shadow Ball', 'ghost', 'projectile')],
      2: [sk('Hypnosis', 'psychic', 'nova'), sk('Dream Eater', 'psychic', 'chain'), sk('Psychic', 'psychic', 'beam')],
      3: [sk('Confuse Ray', 'ghost', 'projectile'), sk('Dark Pulse', 'dark', 'nova'), sk('Destiny Bond', 'ghost', 'chain')],
    },
  },
  mudkip: {
    color: '#3fa7ff',
    forms: [{ dex: 258, name: 'Mudkip' }, { dex: 259, name: 'Marshtomp' }, { dex: 260, name: 'Swampert' }],
    skills: {
      1: [sk('Mud-Slap', 'ground', 'projectile'), sk('Mud Shot', 'ground', 'projectile'), sk('Muddy Water', 'water', 'cone')],
      2: [sk('Rock Throw', 'rock', 'projectile'), sk('Rock Slide', 'rock', 'cone'), sk('Stone Edge', 'rock', 'chain')],
      3: [sk('Water Pulse', 'water', 'projectile'), sk('Earth Power', 'ground', 'nova'), sk('Earthquake', 'ground', 'nova')],
    },
  },
  turtwig: {
    color: '#59d36b',
    forms: [{ dex: 387, name: 'Turtwig' }, { dex: 388, name: 'Grotle' }, { dex: 389, name: 'Torterra' }],
    skills: {
      1: [sk('Absorb', 'grass', 'beam'), sk('Mega Drain', 'grass', 'beam'), sk('Giga Drain', 'grass', 'chain')],
      2: [sk('Razor Leaf', 'grass', 'cone'), sk('Seed Bomb', 'grass', 'projectile'), sk('Wood Hammer', 'grass', 'dash')],
      3: [sk('Bite', 'dark', 'dash'), sk('Crunch', 'dark', 'dash'), sk('Frenzy Plant', 'grass', 'nova')],
    },
  },
  squirtle: {
    color: '#4fd0e8',
    forms: [{ dex: 7, name: 'Squirtle' }, { dex: 8, name: 'Wartortle' }, { dex: 9, name: 'Blastoise' }],
    skills: {
      1: [sk('Bubble', 'water', 'cone'), sk('Water Gun', 'water', 'beam'), sk('Hydro Pump', 'water', 'beam')],
      2: [sk('Rapid Spin', 'normal', 'dash'), sk('Aqua Tail', 'water', 'dash'), sk('Skull Bash', 'normal', 'dash')],
      3: [sk('Ice Beam', 'ice', 'beam'), sk('Flash Cannon', 'steel', 'beam'), sk('Hydro Cannon', 'water', 'nova')],
    },
  },
  piplup: {
    color: '#6f8cff',
    forms: [{ dex: 393, name: 'Piplup' }, { dex: 394, name: 'Prinplup' }, { dex: 395, name: 'Empoleon' }],
    skills: {
      1: [sk('Peck', 'flying', 'dash'), sk('Drill Peck', 'flying', 'dash'), sk('Metal Claw', 'steel', 'dash')],
      2: [sk('Bubble Beam', 'water', 'cone'), sk('Whirlpool', 'water', 'nova'), sk('Surf', 'water', 'nova')],
      3: [sk('Aurora Beam', 'ice', 'beam'), sk('Ice Beam', 'ice', 'beam'), sk('Blizzard', 'ice', 'nova')],
    },
  },
  bulbasaur: {
    color: '#7ddf8a',
    forms: [{ dex: 1, name: 'Bulbasaur' }, { dex: 2, name: 'Ivysaur' }, { dex: 3, name: 'Venusaur' }],
    skills: {
      1: [sk('Vine Whip', 'grass', 'chain'), sk('Leech Seed', 'grass', 'projectile'), sk('Power Whip', 'grass', 'chain')],
      2: [sk('Poison Powder', 'poison', 'cone'), sk('Sludge', 'poison', 'projectile'), sk('Sludge Bomb', 'poison', 'projectile')],
      3: [sk('Magical Leaf', 'grass', 'chain'), sk('Petal Dance', 'grass', 'nova'), sk('Solar Beam', 'grass', 'beam')],
    },
  },

  chikorita: {
    color: '#8ad84a',
    forms: [{ dex: 152, name: 'Chikorita' }, { dex: 153, name: 'Bayleef' }, { dex: 154, name: 'Meganium' }],
    skills: {
      1: [sk('Vine Whip', 'grass', 'chain'), sk('Razor Leaf', 'grass', 'cone'), sk('Magical Leaf', 'grass', 'chain')],
      2: [sk('Tackle', 'normal', 'dash'), sk('Body Slam', 'normal', 'dash'), sk('Petal Dance', 'grass', 'nova')],
      3: [sk('Giga Drain', 'grass', 'beam'), sk('Solar Beam', 'grass', 'beam'), sk('Frenzy Plant', 'grass', 'nova')],
    },
  },
  cyndaquil: {
    color: '#ff9a3a',
    forms: [{ dex: 155, name: 'Cyndaquil' }, { dex: 156, name: 'Quilava' }, { dex: 157, name: 'Typhlosion' }],
    skills: {
      1: [sk('Ember', 'fire', 'projectile'), sk('Flame Wheel', 'fire', 'dash'), sk('Flamethrower', 'fire', 'beam')],
      2: [sk('Quick Attack', 'normal', 'dash'), sk('Swift', 'normal', 'chain'), sk('Thunder Punch', 'electric', 'dash')],
      3: [sk('Flare Blitz', 'fire', 'dash'), sk('Fire Blast', 'fire', 'nova'), sk('Eruption', 'fire', 'nova')],
    },
  },
  totodile: {
    color: '#4aa8ff',
    forms: [{ dex: 158, name: 'Totodile' }, { dex: 159, name: 'Croconaw' }, { dex: 160, name: 'Feraligatr' }],
    skills: {
      1: [sk('Water Gun', 'water', 'beam'), sk('Bite', 'dark', 'dash'), sk('Aqua Tail', 'water', 'dash')],
      2: [sk('Slash', 'normal', 'dash'), sk('Crunch', 'dark', 'dash'), sk('Ice Fang', 'ice', 'dash')],
      3: [sk('Hydro Pump', 'water', 'beam'), sk('Surf', 'water', 'nova'), sk('Hydro Cannon', 'water', 'nova')],
    },
  },
  treecko: {
    color: '#5ad86a',
    forms: [{ dex: 252, name: 'Treecko' }, { dex: 253, name: 'Grovyle' }, { dex: 254, name: 'Sceptile' }],
    skills: {
      1: [sk('Absorb', 'grass', 'beam'), sk('Quick Attack', 'normal', 'dash'), sk('Mega Drain', 'grass', 'beam')],
      2: [sk('Leaf Blade', 'grass', 'dash'), sk('Pursuit', 'dark', 'dash'), sk('Dragon Claw', 'dragon', 'dash')],
      3: [sk('Leaf Storm', 'grass', 'nova'), sk('Giga Drain', 'grass', 'beam'), sk('Frenzy Plant', 'grass', 'nova')],
    },
  },
  torchic: {
    color: '#ffb84a',
    forms: [{ dex: 255, name: 'Torchic' }, { dex: 256, name: 'Combusken' }, { dex: 257, name: 'Blaziken' }],
    skills: {
      1: [sk('Ember', 'fire', 'projectile'), sk('Peck', 'flying', 'dash'), sk('Double Kick', 'fighting', 'dash')],
      2: [sk('Fire Spin', 'fire', 'nova'), sk('Sky Uppercut', 'fighting', 'dash'), sk('Blaze Kick', 'fire', 'dash')],
      3: [sk('Flare Blitz', 'fire', 'dash'), sk('Brave Bird', 'flying', 'dash'), sk('Overheat', 'fire', 'beam')],
    },
  },
};

/** Bể Pokémon của agent: 13 dòng viết tay + mọi họ tiến hóa Gen 1-4 không huyền thoại. Một agent được gán MỘT dòng trong màn chọn; XP tính theo cặp (agent, dòng). */
export const LINES: Record<string, LineEntry> = { ...HAND_LINES, ...GENERATED_LINES };

export const LINE_ORDER = ['charmander', 'chimchar', 'gastly', 'mudkip', 'turtwig', 'squirtle', 'piplup', 'bulbasaur', 'chikorita', 'cyndaquil', 'totodile', 'treecko', 'torchic', ...GENERATED_ORDER];
/** Thứ tự ưu tiên khi cần gán dòng "chưa dùng" cho agent mới (chỉ để XEM tạm, xem peekLine). */
export const LINE_SPARE_ORDER = ['bulbasaur', 'chikorita', 'cyndaquil', 'totodile', 'treecko', 'torchic', 'gastly', 'squirtle', 'piplup', 'mudkip', 'turtwig', 'chimchar', 'charmander', ...GENERATED_ORDER];
export const MAIN_AGENT = 'main';
/** Gán mặc định theo bảng cũ cho các loại agent có sẵn tên; agent chính (main) và mọi loại khác nhận dòng NGẪU NHIÊN (autoLine). */
/** Từ điển có khóa từ bên ngoài (tên agent...): không kế thừa Object.prototype (constructor, __proto__...). */
export const dict = <T extends object>(o: T): T => Object.assign(Object.create(null), o);
export const DEFAULT_ASSIGN: Record<string, string> = dict({
  coder: 'chimchar', researcher: 'gastly', 'code-reviewer': 'mudkip', 'data-auditor': 'turtwig', 'ml-evaluator': 'squirtle', 'quick-writer': 'piplup',
});
/** Tên hiển thị của agent do giao diện đăng ký (song ngữ); mặc định trả nguyên id. */
let labeler: (agent: string) => string = (a) => a;
export const setAgentLabeler = (f: (agent: string) => string) => { labeler = f; };
/** Agent dựng sẵn của Claude Code (thu gọn trong màn chọn nếu chưa từng dùng). */
export const BUILTIN_AGENTS = ['general-purpose', 'Explore', 'Plan', 'statusline-setup', 'claude-code-guide', 'web-fetch'];

// Cặp (agent, dòng) là đơn vị tính XP: key = "agent+dòng", ví dụ "coder+chimchar".
export const pairKey = (agent: string, line: string) => `${agent}+${line}`;
export function splitKey(key: string): { agent: string; line: string } {
  const i = key.lastIndexOf('+'); return i < 0 ? { agent: key, line: 'bulbasaur' } : { agent: key.slice(0, i), line: key.slice(i + 1) };
}
export const agentLabel = (agent: string) => labeler(agent);
/** Đường cong tiến hóa theo số dạng: level cần để lên dạng 2, dạng 3. 3 dạng: [16, 36]; 2 dạng: [26]; 1 dạng: không tiến hóa. */
export const evolveLevelsFor = (nForms: number): number[] => (nForms >= 3 ? [...XP.evolveLevels] : nForms === 2 ? [XP.evolveLevelTwoForms] : []);
export const isLine = (l: unknown): l is string => typeof l === 'string' && Object.hasOwn(LINES, l);
/** Thông tin hiển thị cho một cặp: nhãn = tên agent, hình/kỹ năng/màu = dòng Pokémon đang gán. */
export function entryOf(key: string): RosterEntry {
  const { agent, line } = splitKey(key); const l = isLine(line) ? LINES[line] : LINES.bulbasaur;
  return { label: agentLabel(agent), color: l.color, forms: l.forms, skills: l.skills };
}


// ---------------- XP / Level ----------------
export const XP = {
  perTypedPrompt_main: 1,         // main +1 cho mỗi prompt người dùng gõ
  perSubagentInvocation: 5,       // mỗi lần gọi subagent: +5 cho loại subagent đó
  perPrompt_everySubagentType: 0.2, // mỗi prompt: mọi loại subagent +0.2
  // Đường cong kiểu Pokémon: XP cần để lên level L (L >= 2) = ceil(L^3 / cubeDivisor); Lv1 = 0 XP.
  levelCap: 80,                   // trần level; tới trần hiện "MAX", XP dừng cộng
  cubeDivisor: 40,                // Lv10 = 25, Lv16 = 103, Lv36 = 1167, Lv80 = 12800
  evolveLevels: [16, 36] as [number, number], // dòng 3 dạng: Lv16 -> dạng 2, Lv36 -> dạng 3
  evolveLevelTwoForms: 26,        // dòng 2 dạng: một lần tiến hóa duy nhất ở Lv26; dòng 1 dạng không tiến hóa
};

// ---------------- Sát thương ----------------
export const DAMAGE = {
  inputWeight: 0.25,              // T = output + inputWeight*(input + cache_creation); cache_read không tính
  cacheCreationWeight: 0.25,
  scale: 100,                     // D = scale * sqrt(T_total / unit)
  unit: 1000,
  bonusPerLevel: 0.0075,          // thưởng sát thương mỗi level: 0.75% => đúng +60% ở Lv80
  bonusCap: 0.6,                  // trần thưởng
  armorPromptFactor: 1.5,         // giáp nứt sau ceil(armorPromptFactor * hệ số HP của boss) prompt trên cùng boss (boss 1: 30)
  armorCrackMultiplier: 2,        // x2 sát thương khi giáp nứt
};

// ---------------- Chiến đấu hai chiều (không bao giờ game over; gục không mất XP/level, không ảnh hưởng agent thật) ----------------
export const COMBAT = {
  chargeFraction: 0.3,            // đòn Charge khi subagent hoàn tất thành công = 30% sát thương nó đã gây trong task
  hpBaseMult: 2,                  // maxHP = floor(hpBaseMult * baseHP * L / 100) + L + hpFlat
  hpFlat: 10,
  bossHitPct: 0.20,               // boss đánh thường lấy bossHitPct * (bulkRef / bulk) maxHP
  bulkRef: 60,                    // bulk = trung bình base HP, Def, SpDef của dạng hiện tại
  toolCallsPerAttack: 6,          // cả đội: cứ 6 lần gọi tool thì boss tấn công 1 lần
  errorCooldownMs: 5000,          // sau 1 phản công vì lỗi tool, trong khoảng này lỗi tiếp không phản công nữa (tính theo thời gian sự kiện)
  maxSameTargetInRow: 2,          // không đánh cùng 1 mục tiêu quá ngần này lần liên tiếp nếu còn mục tiêu khác
  eliteAoeFraction: 0.6,          // boss elite: đòn thường đánh cả đội, mỗi con nhận 60% một đòn thường
  healPerPrompt: 0.10,            // mỗi prompt người dùng gõ: hồi 10% maxHP cho con còn sống
  healOnBossKill: 0.30,           // hạ boss: hồi 30%
  faintedDamageFactor: 0.5,       // đang gục: sát thương token giảm một nửa và được cất lại
  reviveHpFraction: 0.5,          // hồi sinh với 50% HP
  faintXpLoss: 3,                 // gục: cặp mất tối đa 3 XP, không bao giờ xuống dưới mốc đầu level hiện tại
  faintDownMs: 5000,              // nằm 5 s (đồng hồ server) rồi tự đứng dậy
  reviveInvulnMs: 2000,           // vừa hồi sinh: bất tử 2 s
  wipeBossHealFraction: 0.15,     // cả sân gục: boss hồi 15% maxHP một lần cho mỗi lần wipe; mọi con cùng đứng dậy sau faintDownMs
};

// Chỉ số base [HP, Def, SpDef] từng form (PokeAPI, scripts/fetch-stats.mjs). Của các dòng sinh ra nằm trong pool.generated.ts (GENERATED_STATS).
const HAND_STATS: Record<number, [number, number, number]> = {
  1: [45, 49, 65], // bulbasaur
  2: [60, 63, 80], // ivysaur
  3: [80, 83, 100], // venusaur
  4: [39, 43, 50], // charmander
  5: [58, 58, 65], // charmeleon
  6: [78, 78, 85], // charizard
  7: [44, 65, 64], // squirtle
  8: [59, 80, 80], // wartortle
  9: [79, 100, 105], // blastoise
  92: [30, 30, 35], // gastly
  93: [45, 45, 55], // haunter
  94: [60, 60, 75], // gengar
  258: [50, 50, 50], // mudkip
  259: [70, 70, 70], // marshtomp
  260: [100, 90, 90], // swampert
  387: [55, 64, 55], // turtwig
  388: [75, 85, 65], // grotle
  389: [95, 105, 85], // torterra
  390: [44, 44, 44], // chimchar
  391: [64, 52, 52], // monferno
  392: [76, 71, 71], // infernape
  393: [53, 53, 56], // piplup
  394: [64, 68, 76], // prinplup
  395: [84, 88, 101], // empoleon
};
export const BASE_STATS: Record<number, [number, number, number]> = { ...GENERATED_STATS, ...HAND_STATS };

// ---------------- Boss ----------------
export const BOSS = {
  medianWindow: 50,               // M = trung vị D của N prompt gần nhất
  defaultM: 300,                  // dùng khi chưa có lịch sử
  baseMultiplier: 20,             // HP = M * min(maxMultiplier, baseMultiplier * growth^(n-1)) * (elite ? eliteHpFactor : 1)
  growth: 1.03,
  maxMultiplier: 50,
  eliteEvery: 5,                  // boss thứ 5,10,... là elite
  eliteHpFactor: 2,
  maxChainKills: 3,               // một đòn tối đa hạ 3 boss liên tiếp (phần dư chuyển sang boss kế); dư nữa bỏ
  dVersion: 2,                    // phiên bản công thức D (căn bậc hai theo message); recentD cũ không dùng lẫn
};

// ---------------- Server / theo dõi transcript ----------------
export const SERVER = {
  host: '127.0.0.1',              // chỉ bind localhost (không đổi trừ khi bạn hiểu rủi ro)
  port: 5174,
  transcriptDir: '~/.claude/projects', // có thể đè bằng biến môi trường ARENA_TRANSCRIPT_DIR
  stateFile: 'data/state.json',   // có thể đè bằng ARENA_STATE_FILE
  pollMs: 700,                    // chu kỳ quét file transcript
  activeSessionMinutes: 30,       // session "gần đây" nếu file sửa trong khoảng này
  subagentQuietMs: 4000,          // subagent kết thúc (end_turn) và im lặng ngần này -> rời sân
  turnIdleMs: 120000,             // lượt bị ngắt (không có dấu kết thúc): im lặng ngần này -> nghỉ
  countPromptSources: ['typed', 'queued'], // promptSource được tính là người dùng tự gõ
};

// ---------------- Phân loại tool ----------------
export const TOOLS = {
  // K1 (đọc/tìm)
  tier1: ['Read', 'Grep', 'Glob', 'WebFetch', 'WebSearch', 'ToolSearch', 'Monitor', 'LS', 'TaskOutput'],
  // K2 (sửa/chạy)
  tier2: ['Edit', 'Write', 'NotebookEdit', 'MultiEdit', 'Skill'],
  agentTools: ['Agent', 'Task'],          // main gọi subagent -> K2 của main
  ignore: ['SubagentHandback', 'SendMessage'], // không tạo đòn đánh
  mcpTier: 1 as Tier,                      // tool mcp__* mặc định tính K1
  defaultTier: 2 as Tier,                  // tool lạ
  // Bash: server phân loại thô rồi bỏ lệnh. Chỉ nếu MỌI đoạn lệnh bắt đầu bằng từ trong danh sách này (và không ghi file) mới là K1.
  bashReadOnly: [
    'cat', 'ls', 'grep', 'rg', 'find', 'head', 'tail', 'wc', 'pwd', 'echo', 'stat', 'du', 'df', 'file',
    'which', 'type', 'ps', 'sort', 'uniq', 'cut', 'tr', 'diff', 'tree', 'date', 'env', 'printenv', 'id',
    'whoami', 'uname', 'basename', 'dirname', 'readlink', 'realpath', 'jq', 'sleep', 'test', '[', 'true',
    'node -v', 'node --version', 'npm -v', 'npm ls', 'npm view', 'python3 -V', 'python3 --version',
    'git status', 'git log', 'git diff', 'git show', 'git branch', 'git remote', 'git rev-parse', 'git ls-files', 'git blame',
    'sed -n', 'awk', 'curl -s', 'ss', 'lsof', 'nvidia-smi', 'sha256sum', 'md5sum', 'xxd', 'od',
  ],
};

// ---------------- Hiển thị ----------------
export const FIELD = {
  stageScale: [1.0, 1.25, 1.55],  // dạng càng cao càng to
  vfxRichness: [1, 1.6, 2.4],     // dạng càng cao VFX càng nhiều hạt
};

// =====================================================================
//  BOSS: chu kỳ 20 con huyền thoại/thần thoại (sprite PMD SpriteCollab). n=5,10,15,20 là elite (n%5==0).
//  Sau 20 con chu kỳ lặp lại, thêm hào quang và số vòng. HP/chiến đấu dùng công thức ở trên, không đổi.
// =====================================================================
export type ThemeId = 'storm' | 'fire' | 'sea' | 'psychic' | 'sky' | 'shadow';
export interface BossDef { dex: number; name: string; el: Element; theme: ThemeId }
export const BOSS_CYCLE: BossDef[] = [
  { dex: 144, name: 'Articuno', el: 'ice', theme: 'storm' },
  { dex: 145, name: 'Zapdos', el: 'electric', theme: 'storm' },
  { dex: 146, name: 'Moltres', el: 'fire', theme: 'fire' },
  { dex: 151, name: 'Mew', el: 'psychic', theme: 'psychic' },
  { dex: 150, name: 'Mewtwo', el: 'psychic', theme: 'psychic' },       // 5*
  { dex: 243, name: 'Raikou', el: 'electric', theme: 'storm' },
  { dex: 244, name: 'Entei', el: 'fire', theme: 'fire' },
  { dex: 245, name: 'Suicune', el: 'water', theme: 'sea' },
  { dex: 250, name: 'Ho-Oh', el: 'fire', theme: 'sky' },
  { dex: 249, name: 'Lugia', el: 'flying', theme: 'sea' },              // 10*
  { dex: 382, name: 'Kyogre', el: 'water', theme: 'sea' },
  { dex: 383, name: 'Groudon', el: 'ground', theme: 'fire' },
  { dex: 385, name: 'Jirachi', el: 'steel', theme: 'psychic' },
  { dex: 386, name: 'Deoxys', el: 'psychic', theme: 'psychic' },
  { dex: 384, name: 'Rayquaza', el: 'dragon', theme: 'sky' },          // 15*
  { dex: 483, name: 'Dialga', el: 'steel', theme: 'psychic' },
  { dex: 484, name: 'Palkia', el: 'dragon', theme: 'psychic' },
  { dex: 491, name: 'Darkrai', el: 'dark', theme: 'shadow' },
  { dex: 487, name: 'Giratina', el: 'ghost', theme: 'shadow' },
  { dex: 493, name: 'Arceus', el: 'normal', theme: 'sky' },            // 20*
];
export const BOSS_VIEW = {
  targetPx: 112,       // chiều cao nhìn thấy mong muốn của boss (pixel sprite, làm tròn thành bội nguyên 1x-3x)
  eliteTargetPx: 144,  // elite to hơn
  maxScale: 3,
};

// ---------------- Chủ đề đấu trường (bảng màu pixel-art giới hạn cho mỗi chủ đề) ----------------
export interface Theme {
  sky: string[];                 // dải màu bầu trời từ trên xuống (7 màu, có dither giữa các dải)
  skyKind: 'storm' | 'fire' | 'sea' | 'space' | 'sky' | 'shadow'; // kiểu chi tiết vẽ trên trời
  floor: { a: string; b: string; edge: string; crack: string; rune: string; glow: string };
  cliff: [string, string, string];
  moat: { kind: 'water' | 'lava' | 'cloud' | 'ice' | 'void'; colors: [string, string, string, string] };
  prop: { stone: [string, string, string]; crystal: [string, string, string]; flame: [string, string, string] };
  props: ('pillar' | 'crystal' | 'torch' | 'rock' | 'coral' | 'cloud' | 'spike')[];
  ambient: 'snow' | 'ember' | 'bubble' | 'star' | 'feather' | 'wisp';
  ambientColor: string;
}
export const THEMES: Record<ThemeId, Theme> = {
  storm: {
    sky: ['#0d1430', '#18274f', '#26407a', '#3f64a8', '#6f95c8', '#a9c6e0', '#d6e4ee'], skyKind: 'storm',
    floor: { a: '#4a5f86', b: '#566d96', edge: '#2a3858', crack: '#33466b', rune: '#a8e8ff', glow: '#e8f8ff' },
    cliff: ['#7a93b8', '#566d96', '#33466b'],
    moat: { kind: 'ice', colors: ['#cfe6f4', '#a5c8e2', '#7ea6cc', '#5a86b2'] },
    prop: { stone: ['#8aa0c4', '#5f7499', '#34425f'], crystal: ['#dff8ff', '#8fdcff', '#3fa0e0'], flame: ['#ffffff', '#bfe8ff', '#5fb0f0'] },
    props: ['spike', 'pillar', 'crystal', 'rock'], ambient: 'snow', ambientColor: '#f4fbff',
  },
  fire: {
    sky: ['#1a0a14', '#3a1220', '#6a1c1c', '#a8321c', '#d8641c', '#f0a028', '#f8d868'], skyKind: 'fire',
    floor: { a: '#4a3038', b: '#583a42', edge: '#24141c', crack: '#ff7a2a', rune: '#ffb030', glow: '#ffe070' },
    cliff: ['#6a4448', '#4a2c34', '#2a181e'],
    moat: { kind: 'lava', colors: ['#ffd848', '#ff9a28', '#e8501c', '#a8281a'] },
    prop: { stone: ['#7a5a5c', '#523840', '#2c1c24'], crystal: ['#ffe888', '#ff9a30', '#c8401c'], flame: ['#fff0a0', '#ffa030', '#e8481c'] },
    props: ['torch', 'rock', 'pillar', 'spike'], ambient: 'ember', ambientColor: '#ffb040',
  },
  sea: {
    sky: ['#06182e', '#0c2c52', '#12487a', '#1c68a0', '#3c90c4', '#78bede', '#bfe6ee'], skyKind: 'sea',
    floor: { a: '#3a6a7a', b: '#467c8c', edge: '#1c3a4a', crack: '#2a5666', rune: '#8ff0ff', glow: '#d8ffff' },
    cliff: ['#5a8a94', '#3a6a7a', '#1c3a4a'],
    moat: { kind: 'water', colors: ['#bfeaf8', '#4cb4e0', '#2a84c0', '#1a5a96'] },
    prop: { stone: ['#7aa6aa', '#4c7a84', '#24485a'], crystal: ['#d8fff8', '#58e0d0', '#1c9aa8'], flame: ['#e8ffff', '#80e8f0', '#2a9ad0'] },
    props: ['coral', 'pillar', 'rock', 'crystal'], ambient: 'bubble', ambientColor: '#d8f8ff',
  },
  psychic: {
    sky: ['#06041a', '#0e0a2e', '#1a1048', '#2a1a68', '#40288a', '#6a3aa8', '#9a5ac4'], skyKind: 'space',
    floor: { a: '#3a3060', b: '#463a74', edge: '#1a1434', crack: '#2a2250', rune: '#ff8ae0', glow: '#ffd0f4' },
    cliff: ['#5a4a8a', '#3a3060', '#1a1434'],
    moat: { kind: 'void', colors: ['#0a0620', '#140c36', '#1e1250', '#2c1c70'] },
    prop: { stone: ['#7a6aa8', '#4c4080', '#261e4a'], crystal: ['#ffd8f8', '#ff7ad8', '#a83ab8'], flame: ['#ffe8ff', '#e08aff', '#8a3ad8'] },
    props: ['crystal', 'pillar', 'rock', 'torch'], ambient: 'star', ambientColor: '#ffe8ff',
  },
  sky: {
    sky: ['#3a64b8', '#5a8ad0', '#7eaee4', '#a6cef0', '#cce4f8', '#f0e8c8', '#ffe8a0'], skyKind: 'sky',
    floor: { a: '#9a9ab0', b: '#a8a8bc', edge: '#5a5a78', crack: '#7a7a98', rune: '#ffd048', glow: '#fff4b8' },
    cliff: ['#c8c8d8', '#9a9ab0', '#5a5a78'],
    moat: { kind: 'cloud', colors: ['#ffffff', '#dce8f8', '#b0c8e8', '#86a8d4'] },
    prop: { stone: ['#e0e0ee', '#a8a8c0', '#6a6a88'], crystal: ['#fff8d0', '#ffd848', '#e8a028'], flame: ['#ffffff', '#ffe890', '#f0b030'] },
    props: ['pillar', 'cloud', 'crystal', 'torch'], ambient: 'feather', ambientColor: '#ffffff',
  },
  shadow: {
    sky: ['#04030a', '#0a0814', '#140e26', '#201838', '#30244e', '#463468', '#5e4a84'], skyKind: 'shadow',
    floor: { a: '#34303e', b: '#3e3a4a', edge: '#16141e', crack: '#221e2c', rune: '#b04aff', glow: '#e0a8ff' },
    cliff: ['#4a4658', '#34303e', '#16141e'],
    moat: { kind: 'void', colors: ['#06040c', '#0c0818', '#140e26', '#1e1636'] },
    prop: { stone: ['#5e5a6e', '#3c384a', '#1e1c28'], crystal: ['#e8c8ff', '#a84aff', '#5a1a9a'], flame: ['#f0d0ff', '#b858ff', '#5a2a9a'] },
    props: ['spike', 'pillar', 'torch', 'rock'], ambient: 'wisp', ambientColor: '#c890ff',
  },
};

// ---------------- Chất lượng đồ họa ----------------
export type QualityId = 'low' | 'medium' | 'high';
export const QUALITY_DEFAULT: QualityId = 'medium'; // mặc định Medium (iGPU), tự hạ nếu fps thấp
export const QUALITY: Record<QualityId, { bloom: boolean; ambient: number; props: number; waterAnim: boolean; particles: number }> = {
  low:    { bloom: false, ambient: 0.35, props: 0.6, waterAnim: false, particles: 0.5 },
  medium: { bloom: true,  ambient: 0.7,  props: 1.0, waterAnim: true,  particles: 0.8 },
  high:   { bloom: true,  ambient: 1.0,  props: 1.0, waterAnim: true,  particles: 1.0 },
};
export const PERF = { minFps: 24, windowSec: 3, strikes: 2 }; // dưới minFps trong 2 cửa sổ liên tiếp thì tự hạ một mức
export const PIXEL = { targetRows: 400, spriteWorldPx: 0.11 }; // ~270 hàng pixel nội bộ; 1 pixel sprite = 1 pixel nội bộ

/** Hoạt ảnh thanh máu (mọi thanh HP): mất máu thì phần tô tụt ngay, vệt trắng giữ rồi trượt về mượt. Thời gian tính bằng ms. */
export const HP_ANIM = {
  holdMs: 400,      // vệt trắng giữ nguyên sau mỗi đòn
  holdCapMs: 1000,  // tổng thời gian giữ tối đa kể từ đòn đầu của một đợt (đánh liên tục không làm vệt đứng yên mãi)
  drainMs: 600,     // thời gian trượt về giá trị mới (ease-out)
  riseMs: 350,      // hồi máu: phần tô dâng lên mượt, không có vệt trắng
  minTrailPx: 2,    // đòn rất nhỏ vẫn thấy vệt >= 2 px
  bigHit: 0.12,     // mất >= 12% thanh thì rung/nháy nhẹ
};

// ---------------- Đòn liên tục: mỗi message chia 40% đòn kỹ năng ngay + 60% đòn thường nhỏ rải đều (tổng không đổi) ----------------
export const DRIP = {
  skillShare: 0.4,                // phần đánh ngay (kỹ năng)
  intervalMs: 1750,               // giãn cách giữa các đòn thường
  minIntervalMs: 700,             // message mới dồn vào: tăng tốc nhưng không dưới mức này
  speedup: 0.7,                   // hệ số nhân giãn cách mỗi lần dồn
  hitUnit: 60,                    // số đòn = ceil(phần còn lại / hitUnit), kẹp trong [minHits, maxHits]
  minHits: 2,
  maxHits: 6,
  comboWindowMs: 3500,            // client: các đòn thường liền nhau trong khoảng này cộng dồn "xN"
};
// ---------------- Chiếu lại phần việc làm lúc game đóng ----------------
export const REPLAY = {
  minWork: 5,            // dưới mức này (số prompt + số message sau mốc bắt đầu) coi như không bỏ lỡ gì đáng kể: không chiếu
  minSec: 10,            // thời lượng chiếu tối thiểu / tối đa (giây, tốc độ x1); trần cứng 60 giây
  maxSec: 60,
  secPerWork: 0.3,       // thời lượng = minSec + secPerWork * công việc, kẹp trong [minSec, maxSec]
  stepMax: 1.2,          // mỗi đơn vị công việc chiếm tối đa bao nhiêu giây (ít việc: gần như bình thường; nhiều việc: nhanh hơn để vừa thời lượng)
  windowMs: 150,         // gom sự kiện theo cửa sổ này; việc nhiều thì dùng cửa sổ dài (montage)
  montageWindowMs: 500,
  visibleMax: 3000,      // lịch sử quá dài: chỉ chiếu phần cuối này, phần trước tua nhanh (cùng luật, không vẽ)
  summaryMs: 10000,      // hộp tổng kết tự đóng sau
  deathScale: 0.35,      // client: rút ngắn cảnh boss chết khi đang chiếu lại
  sfxPerSec: 5,          // client: tối đa số âm thanh mỗi giây khi đang chiếu lại
  tickMs: 100,           // nhịp điều khiển của server
  sliceMs: 30,           // mỗi nhịp tối đa chạy bao lâu (không chặn server)
  speeds: [1, 2, 4],
};
// Giới hạn thời gian cảnh boss chết (client): bắt đầu chết sau tối đa, và boss kế đứng vững sau tối đa
export const DEATH = { startMaxMs: 1500, nextMaxMs: 3000, compressAbove: 8 };
