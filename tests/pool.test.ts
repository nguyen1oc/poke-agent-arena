import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BASE_STATS, BOSS_CYCLE, ELEMENT_COLORS, LINES, LINE_ORDER, LINE_SPARE_ORDER, XP, entryOf, evolveLevelsFor, isLine } from '../src/shared/config';
import { Game } from '../src/shared/game';
import { stageForLevel, stageOf, maxHpForCreature } from '../src/shared/rules';
import { vfxFor } from '../scripts/vfx-map.mjs';
import type { Activity } from '../src/shared/types';

const VFX = ['projectile', 'beam', 'cone', 'nova', 'chain', 'dash'];
const HAND = ['charmander', 'chimchar', 'gastly', 'mudkip', 'turtwig', 'squirtle', 'piplup', 'bulbasaur', 'chikorita', 'cyndaquil', 'totodile', 'treecko', 'torchic'];
// huyền thoại / thần thoại Gen 1-4: chỉ làm boss, không bao giờ nằm trong bể agent
const LEGENDARY = [144, 145, 146, 150, 151, 243, 244, 245, 249, 250, 251, 377, 378, 379, 380, 381, 382, 383, 384, 385, 386, 480, 481, 482, 483, 484, 485, 486, 487, 488, 489, 490, 491, 492, 493];
const ev = (o: Partial<Activity> & { k: string }) => o as Activity;

describe('bể Pokémon: toàn vẹn dữ liệu', () => {
  const ids = Object.keys(LINES);
  it('bể lớn (mọi họ Gen 1-4 không huyền thoại), thứ tự khớp LINES, 13 dòng viết tay còn nguyên', () => {
    expect(ids.length).toBeGreaterThan(150);
    expect([...LINE_ORDER].sort()).toEqual([...ids].sort()); expect(new Set(LINE_ORDER).size).toBe(LINE_ORDER.length);
    expect([...LINE_SPARE_ORDER].sort()).toEqual([...ids].sort());
    expect(LINE_ORDER.slice(0, 13)).toEqual(HAND);
    for (const h of HAND) expect(LINES[h].forms).toHaveLength(3);
    expect(LINES.charmander.skills[1][0].name).toBe('Ember'); expect(LINES.gastly.color).toBe('#9b6bff');
    expect(isLine('eevee')).toBe(true); expect(isLine('mewtwo')).toBe(false); expect(isLine('__proto__')).toBe(false);
  });
  it('mỗi dòng 1-3 dạng; mỗi dạng có chỉ số base và đúng 3 kỹ năng (K1-K3) theo từng dạng', () => {
    for (const id of ids) {
      const l = LINES[id];
      expect(l.forms.length, id).toBeGreaterThanOrEqual(1); expect(l.forms.length, id).toBeLessThanOrEqual(3);
      expect(id).toMatch(/^[^+]{1,60}$/); expect(l.color, id).toMatch(/^#[0-9a-f]{6}$/i);
      for (const f of l.forms) { expect(BASE_STATS[f.dex], id + ' ' + f.name).toBeDefined(); expect(f.name.length).toBeGreaterThan(0); }
      for (const t of [1, 2, 3] as const) {
        expect(l.skills[t], id + ' K' + t).toHaveLength(l.forms.length);
        for (const s of l.skills[t]) { expect(s.name.length).toBeGreaterThan(0); expect(Object.hasOwn(ELEMENT_COLORS, s.el), id + ' ' + s.el).toBe(true); expect(VFX, id + ' ' + s.vfx).toContain(s.vfx); }
      }
      if (l.el) expect(Object.hasOwn(ELEMENT_COLORS, l.el)).toBe(true);
    }
  });
  it('không dex nào xuất hiện hai lần giữa các dòng; dex 1..493; không huyền thoại/thần thoại; không trùng boss', () => {
    const seen = new Map<number, string>();
    for (const id of ids) for (const f of LINES[id].forms) {
      expect(f.dex).toBeGreaterThanOrEqual(1); expect(f.dex).toBeLessThanOrEqual(493);
      expect(seen.has(f.dex), `${f.name} ở ${id} và ${seen.get(f.dex)}`).toBe(false); seen.set(f.dex, id);
      expect(LEGENDARY).not.toContain(f.dex);
    }
    for (const b of BOSS_CYCLE) expect(seen.has(b.dex)).toBe(false);
  });
  it('họ rẽ nhánh: dòng chính theo nhánh dex nhỏ nhất, nhánh khác thành dòng riêng; baby thuộc họ của nó', () => {
    expect(LINES.eevee.forms.map((f) => f.name)).toEqual(['Eevee', 'Vaporeon']);
    for (const e of ['jolteon', 'flareon', 'espeon', 'umbreon', 'leafeon', 'glaceon']) expect(LINES[e].forms).toHaveLength(1);
    expect(LINES.poliwag.forms.map((f) => f.name)).toEqual(['Poliwag', 'Poliwhirl', 'Poliwrath']); expect(LINES.politoed.forms).toHaveLength(1);
    expect(LINES.pichu.forms.map((f) => f.name)).toEqual(['Pichu', 'Pikachu', 'Raichu']);
    expect(LINES.ditto.forms).toHaveLength(1); expect(LINES.magikarp.forms).toHaveLength(2);
    expect(isLine('sylveon')).toBe(false); expect(Object.values(LINES).flatMap((l) => l.forms.map((f) => f.dex))).not.toContain(700);
  });
  it('Pokémon không có đòn gây sát thương (Ditto) dùng đòn Normal dự phòng', () => {
    expect(LINES.ditto.skills[1][0].name).toBe('Tackle'); expect(LINES.ditto.skills[2][0].name).toBe('Body Slam'); expect(LINES.ditto.skills[3][0].name).toBe('Hyper Beam');
    for (const t of [1, 2, 3] as const) expect(LINES.ditto.skills[t][0].el).toBe('normal');
  });
  it('scripts/pool-dex.json khớp đúng tập dex của bể (script tải sprite/chân dung dùng file này)', () => {
    const j = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'scripts', 'pool-dex.json'), 'utf8')) as { dex: number[] };
    expect(j.dex).toEqual(Object.values(LINES).flatMap((l) => l.forms.map((f) => f.dex)).sort((a, b) => a - b));
  });
  it('vfxFor: ánh xạ đòn -> hiệu ứng', () => {
    expect(vfxFor('flamethrower', 'selected-pokemon', 3)).toBe('beam');
    expect(vfxFor('earthquake', 'all-other-pokemon', 2)).toBe('nova');
    expect(vfxFor('surf', 'all-opponents', 3)).toBe('nova');
    expect(vfxFor('razor-leaf', 'all-opponents', 2)).toBe('cone');
    expect(vfxFor('vine-whip', 'selected-pokemon', 2)).toBe('chain');
    expect(vfxFor('shadow-ball', 'selected-pokemon', 3)).toBe('projectile');
    expect(vfxFor('tackle', 'selected-pokemon', 2)).toBe('dash');
    expect(vfxFor('confusion', 'selected-pokemon', 3)).toBe('projectile');
  });
});

describe('tiến hóa theo số dạng', () => {
  it('3 dạng Lv16/36; 2 dạng một lần ở evolveLevelTwoForms; 1 dạng không tiến hóa', () => {
    expect(evolveLevelsFor(3)).toEqual([16, 36]); expect(XP.evolveLevels).toEqual([16, 36]);
    expect(evolveLevelsFor(2)).toEqual([XP.evolveLevelTwoForms]); expect(evolveLevelsFor(1)).toEqual([]);
    const L2 = XP.evolveLevelTwoForms;
    expect([1, L2 - 1, L2, 80].map((l) => stageForLevel(l, 2))).toEqual([0, 0, 1, 1]);
    expect([1, 16, 36, 80].map((l) => stageForLevel(l, 1))).toEqual([0, 0, 0, 0]);
    expect([15, 16, 35, 36].map((l) => stageForLevel(l, 3))).toEqual([0, 1, 1, 2]); expect(stageForLevel(80)).toBe(2);
  });
  it('stageOf/xpInfo/HP dùng đúng số dạng của dòng; mọi dòng luôn trỏ tới dạng hợp lệ ở mọi level', () => {
    for (const id of Object.keys(LINES)) for (const lv of [1, 16, 26, 36, 80]) {
      const key = 'main+' + id, s = stageOf(key, lv);
      expect(s).toBeLessThan(LINES[id].forms.length); expect(entryOf(key).forms[s]).toBeDefined(); expect(maxHpForCreature(key, lv)).toBeGreaterThan(0);
    }
    const g = new Game(null, 0); g.setAssign('main', 'magikarp'); g.xp['main+magikarp'] = 440; // Lv26
    expect(g.xpInfo('main+magikarp')).toMatchObject({ level: 26, stage: 1 }); expect(g.xpInfo('main+ditto').stage).toBe(0);
    g.xp['main+ditto'] = 12800; expect(g.xpInfo('main+ditto')).toMatchObject({ level: 80, stage: 0, max: true });
  });
  it('dòng 2 dạng tiến hóa đúng một lần (sự kiện levelup) và dòng 1 dạng không bao giờ', () => {
    const g = new Game(null, 0); g.setAssign('main', 'magikarp'); g.xp['main+magikarp'] = 439.5; // sát Lv26 (xp 440)
    const out = g.ingest(ev({ k: 'prompt', session: 's', ts: 5 }), true).filter((e) => e.t === 'levelup') as any[];
    expect(out).toHaveLength(1); expect(out[0]).toMatchObject({ level: 26, stageFrom: 0, stageTo: 1 });
    const h = new Game(null, 0); h.setAssign('main', 'ditto'); h.xp['main+ditto'] = 1166.5; // sát Lv36
    const o2 = h.ingest(ev({ k: 'prompt', session: 's', ts: 5 }), true).filter((e) => e.t === 'levelup') as any[];
    expect(o2).toHaveLength(1); expect(o2[0]).toMatchObject({ level: 36, stageFrom: 0, stageTo: 0 });
  });
});

describe('gán ngẫu nhiên cho main và agent trong bể lớn', () => {
  it('main chưa có gán nhận Pokémon qua autoLine: xác định (cùng mốc bắt đầu -> cùng dòng), khác nhau giữa các mốc, thuộc bể', () => {
    const a = new Game(null, 1000), b = new Game(null, 1000);
    expect(isLine(a.assign.main)).toBe(true); expect(a.assign.main).toBe(b.assign.main);
    expect(a.mainKey()).toBe('main+' + a.assign.main);
    const lines = new Set(Array.from({ length: 60 }, (_, i) => new Game(null, 1000 + i * 7919).assign.main));
    expect(lines.size).toBeGreaterThan(20); // không còn mặc định charmander
    expect(new Game(null, 0).dirty).toBe(true);
  });
  it('replay == tua nhanh: gán của main và subagent chỉ phụ thuộc loại + mốc bắt đầu, không phụ thuộc rng hay thứ tự', () => {
    const run = (rng: () => number) => { const g = new Game(null, 5000, rng); for (const t of ['coder', 'researcher', 'x-agent']) g.ensureAgent(t); return JSON.stringify(g.assign); };
    expect(run(() => 0.1)).toBe(run(() => 0.9));
  });
  it('main đã có gán (state cũ hoặc người dùng chọn) thì giữ nguyên, kể cả sau khi khởi động lại', () => {
    const g = new Game(null, 0); g.setAssign('main', 'torchic');
    const h = new Game(JSON.parse(JSON.stringify(g.serialize())), null); expect(h.assign.main).toBe('torchic'); expect(h.mainKey()).toBe('main+torchic');
    const old = new Game({ startTs: 5, assign: { main: 'charmander', coder: 'chimchar' }, xp: { 'main+charmander': 7, 'coder+chimchar': 3 }, boss: null, recentD: [], seenAgents: [] } as any, null);
    expect(old.assign.main).toBe('charmander'); expect(old.xp['main+charmander']).toBe(7); expect(old.xpInfo('main+charmander').level).toBeGreaterThan(1);
    expect(old.xpInfo('coder+chimchar').level).toBe(4);
  });
  it('state không có gán cho main: main nhận dòng ngẫu nhiên và tránh dòng đang gán cho agent khác', () => {
    for (let i = 0; i < 30; i++) {
      const h = new Game({ startTs: i, assign: { coder: 'bulbasaur' }, xp: {}, boss: null, recentD: [], seenAgents: [] } as any, null);
      expect(isLine(h.assign.main)).toBe(true); expect(h.assign.main).not.toBe('bulbasaur');
    }
  });
  it('N loại agent đầu tiên nhận N dòng khác nhau (và khác main), N lớn hơn 13 vẫn không trùng', () => {
    const g = new Game(null, 424242);
    const types = Array.from({ length: 60 }, (_, i) => 'agent-type-' + i);
    for (const t of types) g.ensureAgent(t);
    const lines = [g.assign.main, ...types.map((t) => g.assign[t])];
    expect(new Set(lines).size).toBe(lines.length);
  });
  it('khóa XP (agent, dòng) và 13 dòng cũ không đổi; XP cũ trong dòng bể mới cũng nạp được', () => {
    const g = new Game({ startTs: 1, assign: { main: 'eevee' }, xp: { 'main+eevee': 50, 'coder+chimchar': 4, 'main+nonexistent-line': 9 }, boss: null, recentD: [], seenAgents: [] } as any, null);
    expect(g.xp['main+eevee']).toBe(50); expect(g.xp['coder+chimchar']).toBe(4); expect(g.xp['main+nonexistent-line']).toBeUndefined();
    expect(g.xpInfo('main+eevee').level).toBeGreaterThan(10);
  });
});
