// Luật thuần (không I/O): level, sát thương, boss. Có unit test.
import { BASE_STATS, BOSS, COMBAT, DAMAGE, XP, entryOf, evolveLevelsFor } from './config';

const r6 = (x: number) => Math.round(x * 1e6) / 1e6;

/** XP cần để đạt level L: Lv1 = 0, L>=2: ceil(L^3 / cubeDivisor). Chỉ dùng số nguyên (không căn bậc ba) nên không sai số. */
export function xpForLevel(L: number): number {
  if (L <= 1) return 0;
  return Math.ceil((L * L * L) / XP.cubeDivisor);
}
export const maxXp = () => xpForLevel(XP.levelCap);
export const clampXp = (xp: number) => Math.min(maxXp(), Math.max(0, r6(xp)));

/** Level lớn nhất L <= cap mà xpForLevel(L) <= xp. */
export function levelFromXp(xp: number): number {
  const x = r6(xp);
  let lo = 1, hi = XP.levelCap;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (xpForLevel(mid) <= x) lo = mid; else hi = mid - 1;
  }
  return lo;
}
/** Chỉ số dạng ở level này. nForms = số dạng của dòng (1-3, mặc định 3): 3 dạng Lv16/36, 2 dạng Lv26, 1 dạng luôn 0. */
export function stageForLevel(level: number, nForms = 3): number {
  return evolveLevelsFor(nForms).filter((l) => level >= l).length;
}
/** Số dạng của dòng thuộc cặp `key`. */
export const formCountOf = (key: string): number => entryOf(key).forms.length;
/** Chỉ số dạng của cặp `key` ở level đã cho. */
export const stageOf = (key: string, level: number): number => stageForLevel(level, formCountOf(key));
export const damageBonus = (level: number) => Math.min(DAMAGE.bonusCap, DAMAGE.bonusPerLevel * level);

/** Chuẩn hóa tên agent type (từ meta.json) thành id an toàn; lạ/xấu thì 'other'. 'main' dành riêng cho agent chính. */
export function agentKey(agentType: string): string {
  const t = String(agentType ?? '').trim().replace(/\+/g, '-');
  return /^[A-Za-z0-9][A-Za-z0-9 ._:-]{0,59}$/.test(t) && t !== 'main' ? t : 'other';
}

/** T = output + w*(input + cache_creation); cache_read bị loại. */
export function weightedTokens(u: { input: number; output: number; cacheCreate: number }): number {
  return u.output + DAMAGE.inputWeight * (u.input + u.cacheCreate);
}
/** D của MỘT message = scale * sqrt(T_msg / unit). D của prompt = tổng D các message của cả đội trong prompt đó. */
export const messageDamage = (T: number) => DAMAGE.scale * Math.sqrt(Math.max(0, T) / DAMAGE.unit);
export const promptDamage = messageDamage;

export function median(xs: number[]): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
export const isElite = (n: number) => n % BOSS.eliteEvery === 0;
/** Hệ số HP của boss n (đã gồm elite): min(max, base*growth^(n-1)) * (elite ? eliteHpFactor : 1). */
export function bossHpMult(n: number): number {
  return Math.min(BOSS.maxMultiplier, BOSS.baseMultiplier * Math.pow(BOSS.growth, n - 1)) * (isElite(n) ? BOSS.eliteHpFactor : 1);
}
export const bossHpMax = (n: number, M: number): number => M * bossHpMult(n);
/** Số prompt trên cùng boss để giáp nứt: ceil(1.5 * hệ số HP) (boss 1: 30). */
export const armorLimit = (n: number): number => Math.ceil(r6(DAMAGE.armorPromptFactor * bossHpMult(n)));

// ---------------- HP / chiến đấu ----------------
/** maxHP = floor(2*baseHP*L/100) + L + 10 (hằng số trong COMBAT). */
export const maxHpOf = (baseHp: number, level: number) => Math.floor((COMBAT.hpBaseMult * baseHp * level) / 100) + level + COMBAT.hpFlat;
export const baseStatsOf = (dex: number): [number, number, number] => BASE_STATS[dex] ?? [50, 50, 50];
/** bulk = trung bình base HP, Def, SpDef. */
export function bulkOfDex(dex: number): number { const [h, d, s] = baseStatsOf(dex); return (h + d + s) / 3; }
/** Tỉ lệ maxHP mất khi boss đánh thường: 20% * 60 / bulk. */
export const bossHitFraction = (dex: number) => (COMBAT.bossHitPct * COMBAT.bulkRef) / bulkOfDex(dex);
export function maxHpForCreature(key: string, level: number): number {
  const dex = entryOf(key).forms[stageOf(key, level)].dex; return maxHpOf(baseStatsOf(dex)[0], level);
}
/** Số ngẫu nhiên có seed (mulberry32). */
export function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
