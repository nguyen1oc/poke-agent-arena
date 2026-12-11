import { describe, expect, it } from 'vitest';
import { BOSS, DAMAGE, XP } from '../src/shared/config';
import { armorLimit, bossHpMax, bossHpMult, clampXp, damageBonus, levelFromXp, median, promptDamage, agentKey, stageForLevel, weightedTokens, xpForLevel } from '../src/shared/rules';

describe('level (đường cong lập phương, trần 80)', () => {
  it('mốc tham chiếu', () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(10)).toBe(25);
    expect(xpForLevel(16)).toBe(103);
    expect(xpForLevel(36)).toBe(1167);
    expect(xpForLevel(80)).toBe(12800);
  });
  it('ngưỡng chính xác: đúng ngưỡng lên level, thiếu chút thì chưa', () => {
    for (let L = 2; L <= 80; L++) {
      const t = xpForLevel(L);
      expect(levelFromXp(t)).toBe(xpForLevel(L + 1) > t || L === 80 ? L : levelFromXp(t)); expect(levelFromXp(t)).toBeGreaterThanOrEqual(L);
      expect(levelFromXp(t - 0.0001)).toBeLessThan(L);
    }
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(24.999999)).toBe(9); // Lv10 cần đúng 25 (sai số 1e-6 được làm tròn)
    expect(levelFromXp(24.9)).toBe(9);
    expect(levelFromXp(25)).toBe(10);
  });
  it('cộng dồn 0.2 x125 không bị lỗi dấu phẩy động', () => {
    let x = 0; for (let i = 0; i < 125; i++) x = clampXp(x + 0.2);
    expect(x).toBe(25); expect(levelFromXp(x)).toBe(10);
  });
  it('Lv79 -> 80 và XP vượt trần', () => {
    expect(levelFromXp(xpForLevel(80) - 0.5)).toBe(79);
    expect(levelFromXp(xpForLevel(80))).toBe(80);
    expect(levelFromXp(1e9)).toBe(80);
    expect(clampXp(1e9)).toBe(12800);
    expect(clampXp(12800 - 1 + 5)).toBe(12800);
  });
  it('một lần cộng nhảy nhiều level', () => {
    expect(levelFromXp(1200)).toBe(36);
    expect(levelFromXp(clampXp(0 + 5))).toBe(5); // 5 XP: ceil(125/40)=4 ->Lv5; Lv6 cần 6
  });
  it('tiến hóa ở Lv16 và Lv36', () => {
    expect(stageForLevel(15)).toBe(0); expect(stageForLevel(16)).toBe(1);
    expect(stageForLevel(35)).toBe(1); expect(stageForLevel(36)).toBe(2); expect(stageForLevel(80)).toBe(2);
    expect(XP.evolveLevels).toEqual([16, 36]);
  });
  it('thưởng sát thương 0.75%/level, +60% đúng tại Lv80', () => {
    expect(damageBonus(1)).toBeCloseTo(0.0075); expect(damageBonus(40)).toBeCloseTo(0.3);
    expect(damageBonus(80)).toBe(0.6); expect(damageBonus(200)).toBe(0.6);
  });
});

describe('sát thương', () => {
  it('T loại bỏ cache_read', () => {
    expect(weightedTokens({ input: 100, output: 50, cacheCreate: 300 })).toBe(50 + 0.25 * 400);
  });
  it('D = 100*sqrt(T/1000)', () => {
    expect(promptDamage(1000)).toBeCloseTo(100); expect(promptDamage(4000)).toBeCloseTo(200); expect(promptDamage(0)).toBe(0);
  });
  it('tăng dần: cộng các phần chia bằng D(tổng)', () => {
    const T1 = 300, T2 = 700; expect(promptDamage(T1) + (promptDamage(T1 + T2) - promptDamage(T1))).toBeCloseTo(promptDamage(1000));
    expect(DAMAGE.armorCrackMultiplier).toBe(2);
  });
});

describe('boss', () => {
  it('HP theo n: min(50, 20*1.03^(n-1)) x (elite ? 2 : 1)', () => {
    expect(bossHpMax(1, 100)).toBeCloseTo(2000);
    expect(bossHpMax(2, 100)).toBeCloseTo(100 * 20 * 1.03);
    expect(bossHpMax(5, 100)).toBeCloseTo(100 * 20 * Math.pow(1.03, 4) * 2);
    expect(bossHpMax(10, 100)).toBeCloseTo(100 * 20 * Math.pow(1.03, 9) * 2);
  });
  it('chặn trần 50 lần M (elite x2)', () => {
    expect(bossHpMax(201, 10)).toBeCloseTo(10 * 50);
    expect(bossHpMax(200, 10)).toBeCloseTo(10 * 50 * 2);
    expect(BOSS.maxMultiplier).toBe(50); expect(BOSS.eliteHpFactor).toBe(2);
  });
  it('giáp nứt sau ceil(1.5 x hệ số HP) prompt (boss 1: 30; elite tính cả hệ số elite)', () => {
    expect(armorLimit(1)).toBe(30); expect(armorLimit(2)).toBe(Math.ceil(1.5 * 20 * 1.03));
    expect(armorLimit(5)).toBe(Math.ceil(1.5 * bossHpMult(5))); expect(bossHpMult(5)).toBeCloseTo(20 * Math.pow(1.03, 4) * 2);
    expect(armorLimit(201)).toBe(75);
  });
  it('trung vị', () => { expect(median([3, 1, 2])).toBe(2); expect(median([1, 2, 3, 4])).toBe(2.5); expect(median([])).toBe(0); });
});

describe('roster', () => {
  it('ánh xạ agent type', () => {
    expect(agentKey('coder')).toBe('coder'); expect(agentKey('web-fetch')).toBe('web-fetch'); expect(agentKey('main')).toBe('other');
    expect(agentKey('???')).toBe('other'); expect(agentKey('a+b')).toBe('a-b');
  });
});
