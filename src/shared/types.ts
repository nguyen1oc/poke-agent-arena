// Kiểu dữ liệu dùng chung. KHÔNG có trường nào chứa nội dung prompt/lệnh/file/đường dẫn.
export type ToolCat = 'read' | 'bash_read' | 'edit' | 'bash_run' | 'agent' | 'other';

/** Sự kiện thô do parser server sinh ra từ transcript (chỉ ID, loại, số token, thời gian). */
export type Activity =
  | { k: 'prompt'; session: string; ts: number }
  /** input/output/cacheCreate/cacheRead = phần tăng thêm; tot* = tổng cộng dồn của message (cùng message.id) sau lần này (thiếu thì coi như message mới). */
  | { k: 'usage'; session: string; agent: string | null; ts: number; input: number; output: number; cacheCreate: number; cacheRead: number; totInput?: number; totOutput?: number; totCacheCreate?: number }
  | { k: 'tool'; session: string; agent: string | null; ts: number; cat: ToolCat; tier?: 1 | 2 | 3 }
  | { k: 'toolError'; session: string; agent: string | null; ts: number }
  | { k: 'agentStart'; session: string; agent: string; agentType: string; ts: number; resume?: boolean }
  | { k: 'agentEnd'; session: string; agent: string; ts: number; completed: boolean }
  | { k: 'turnEnd'; session: string; ts: number }
  | { k: 'apiError'; session: string; ts: number }
  | { k: 'sessionActive'; session: string; ts: number }
  | { k: 'sessionRest'; session: string }
  | { k: 'sessionGone'; session: string };

export interface ReplaySummary {
  from: number; to: number; prompts: number; tokens: number; damage: number; bosses: number; skipped: boolean;
  xp: { key: string; gain: number }[]; levelups: { key: string; level: number; evolved: boolean }[];
}
export interface BossState { n: number; hp: number; hpMax: number; elite: boolean; promptsOnBoss: number; armorCracked: boolean; armorNeed: number }
export interface XpInfo { key: string; xp: number; level: number; stage: number; max: boolean; levelStartXp: number; nextXp: number | null }
/** Thông báo từ server: chỉ mã và giá trị, giao diện tự dựng câu theo ngôn ngữ. */
export interface NoticePart { code: string; v?: Record<string, string | number> }
export interface CreatureInfo { id: string; session: string; key: string; main: boolean; resting: boolean; frac: number; fainted: boolean; pending?: boolean; agent?: string; pendingMs?: number; downMs?: number }
/** drip = đòn thường nhỏ rải đều của 60% sát thương một message. */
export type HitKind = 'hit' | 'charge' | 'laststand' | 'release' | 'drip';
export interface AttackHit { id: string; lossFrac: number; frac: number; fainted: boolean; xpLoss?: number; downMs?: number }

export interface SourceInfo { id: string; label: string; sessionPrefix: string; online: boolean }
/** Sự kiện gửi tới trình duyệt. */
export type GameEvent =
  | { t: 'assign'; agent: string; line: string; key: string; info: XpInfo; auto: boolean }
  | { t: 'snapshot'; started: boolean; assign: Record<string, string>; boss: BossState; xp: XpInfo[]; creatures: CreatureInfo[]; sessions: string[]; demo?: boolean; notice?: NoticePart[]; /** Nguồn công việc ngoài Claude Code: chỉ id, nhãn, tiền tố phiên, online. */ sources?: SourceInfo[]; replay?: { from: number; to: number; frac: number; speed: number } }
  | { t: 'summon'; id: string; session: string; key: string; main: boolean; resumed: boolean; frac?: number; pending?: boolean; agent?: string; pendingMs?: number }
  | { t: 'resolve'; agent: string; line: string; key: string; ids: string[]; auto: boolean; info: XpInfo }
  | { t: 'leave'; id: string }
  | { t: 'rest'; id: string }
  | { t: 'cast'; id: string; key: string; tier: 1 | 2 | 3; cat: ToolCat; n: number }
  | { t: 'damage'; id: string; key: string; session: string; amount: number; base: number; tokens: number; cacheRead: number; crit: boolean; hpAfter: number; kind: HitKind; n: number }
  | { t: 'miss'; id: string; key: string; n: number }
  | { t: 'stun'; session: string }
  | { t: 'xp'; info: XpInfo }
  | { t: 'levelup'; key: string; level: number; stageFrom: number; stageTo: number }
  | { t: 'prompt'; session: string; boss: BossState }
  | { t: 'bossAttack'; elite: boolean; counter: boolean; source: string | null; hits: AttackHit[]; n: number }
  | { t: 'stored'; id: string; amount: number; tokens: number }
  | { t: 'revive'; id: string; frac: number; invulnMs?: number }
  | { t: 'heal'; reason: 'prompt' | 'kill'; list: { id: string; frac: number }[] }
  | { t: 'wipe'; bossHp: number; n: number; reviveMs: number }
  | { t: 'bossDead'; n: number }
  | { t: 'bossSpawn'; boss: BossState }
  /** Chiếu lại phần việc lúc vắng mặt: start (kèm khoảng thời gian), progress, end (kèm tổng kết). */
  | { t: 'replay'; phase: 'start'; from: number; to: number; seconds: number; speed: number }
  | { t: 'replay'; phase: 'progress'; frac: number; speed: number }
  | { t: 'replay'; phase: 'end'; summary: ReplaySummary }
  /** Sau khi chiếu xong: các loại agent chưa có Pokémon (XP đang giữ) cần hỏi một lần. */
  | { t: 'replayAsk'; agents: string[] };
