// Kiểu dữ liệu dùng chung. KHÔNG có trường nào chứa nội dung prompt/lệnh/file/đường dẫn.
export type ToolCat = 'read' | 'bash_read' | 'edit' | 'bash_run' | 'agent' | 'other';

/** Sự kiện thô do parser server sinh ra từ transcript (chỉ ID, loại, số token, thời gian). */
export type Activity =
  | { k: 'prompt'; session: string; ts: number }
  | { k: 'usage'; session: string; agent: string | null; ts: number; input: number; output: number; cacheCreate: number; cacheRead: number }
  | { k: 'tool'; session: string; agent: string | null; ts: number; cat: ToolCat; tier?: 1 | 2 | 3 }
  | { k: 'toolError'; session: string; agent: string | null; ts: number }
  | { k: 'agentStart'; session: string; agent: string; agentType: string; ts: number; resume?: boolean }
  | { k: 'agentEnd'; session: string; agent: string; ts: number; completed: boolean }
  | { k: 'turnEnd'; session: string; ts: number }
  | { k: 'apiError'; session: string; ts: number }
  | { k: 'sessionActive'; session: string; ts: number }
  | { k: 'sessionRest'; session: string }
  | { k: 'sessionGone'; session: string };

export interface BossState { n: number; hp: number; hpMax: number; elite: boolean; promptsOnBoss: number; armorCracked: boolean }
export interface XpInfo { key: string; xp: number; level: number; stage: number; max: boolean; levelStartXp: number; nextXp: number | null }
export interface CreatureInfo { id: string; session: string; key: string; main: boolean; resting: boolean; frac: number; fainted: boolean }
export type HitKind = 'hit' | 'charge' | 'laststand' | 'release';
export interface AttackHit { id: string; lossFrac: number; frac: number; fainted: boolean }

/** Sự kiện gửi tới trình duyệt. */
export type GameEvent =
  | { t: 'assign'; agent: string; line: string; key: string; info: XpInfo; auto: boolean }
  | { t: 'snapshot'; started: boolean; assign: Record<string, string>; boss: BossState; xp: XpInfo[]; creatures: CreatureInfo[]; sessions: string[]; demo?: boolean }
  | { t: 'summon'; id: string; session: string; key: string; main: boolean; resumed: boolean; frac?: number }
  | { t: 'leave'; id: string }
  | { t: 'rest'; id: string }
  | { t: 'cast'; id: string; key: string; tier: 1 | 2 | 3; cat: ToolCat }
  | { t: 'damage'; id: string; key: string; session: string; amount: number; base: number; tokens: number; cacheRead: number; crit: boolean; hpAfter: number; kind: HitKind }
  | { t: 'miss'; id: string; key: string }
  | { t: 'stun'; session: string }
  | { t: 'xp'; info: XpInfo }
  | { t: 'levelup'; key: string; level: number; stageFrom: number; stageTo: number }
  | { t: 'prompt'; session: string; boss: BossState }
  | { t: 'bossAttack'; elite: boolean; counter: boolean; source: string | null; hits: AttackHit[] }
  | { t: 'stored'; id: string; amount: number; tokens: number }
  | { t: 'revive'; id: string; frac: number }
  | { t: 'heal'; reason: 'prompt' | 'kill'; list: { id: string; frac: number }[] }
  | { t: 'wipe'; bossHp: number }
  | { t: 'bossDead'; n: number }
  | { t: 'bossSpawn'; boss: BossState };
