import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { Arena } from '../server/arena';
import { DEFAULT_ASSIGN } from '../src/shared/config';
import { Game } from '../src/shared/game';
import { asstLine, iso, tmpDir, toolUse, userLine, writeMain, writeSub } from './helpers';
import type { Activity, GameEvent } from '../src/shared/types';

const BASE = Date.now() - 3_600_000;
// Các test cũ giả định mấy loại agent thường gặp đã có Pokémon: gán sẵn sau init (hành vi chọn lúc triệu hồi có test riêng ở pick.test.ts)
const mk = (dir: string, state: string, now = Date.now) => {
  const a = new Arena({ autoStart: true, dir, stateFile: state, now });
  const init = a.init.bind(a);
  a.init = () => { init(); for (const t of ['coder', 'researcher', 'code-reviewer', 'data-auditor', 'ml-evaluator', 'quick-writer']) a.game.setAssign(t, DEFAULT_ASSIGN[t]); a.game.setAssign('main', 'charmander'); };
  return a;
};

function fixture(dir: string, startOffset = 0) {
  const t = BASE + startOffset;
  writeMain(dir, 'aaaaaaaa-1111', [
    userLine(t, 'typed'), asstLine(t + 1, 'm1', { output_tokens: 1000 }, [toolUse('Read')]),
    userLine(t + 2, 'system'), userLine(t + 3, 'typed'), asstLine(t + 4, 'm2', { output_tokens: 500 }),
  ]);
  writeSub(dir, 'aaaaaaaa-1111', 'agent-bbbb1111', 'coder', [asstLine(t + 5, 's1', { output_tokens: 2000 })]);
}

describe('Arena: thời điểm bắt đầu & lịch sử', () => {
  it('lần đầu: mọi thứ cũ không tính XP/boss, nhưng dùng cho M', () => {
    const dir = tmpDir(), st = path.join(tmpDir(), 's.json');
    fixture(dir);
    const a = mk(dir, st); a.init();
    const g = a.game;
    expect((g.xp['main+charmander'] ?? 0)).toBe(0); expect((g.xp['coder+chimchar'] ?? 0)).toBe(0);
    expect(g.boss!.n).toBe(1); expect(g.boss!.hp).toBe(g.boss!.hpMax);
    expect(g.medianM()).not.toBe(300); // lấy từ lịch sử (đọc-only)
    expect(g.boss!.promptsOnBoss).toBe(0);
    a.stop();
  });

  it('sự kiện từ startTs trở đi được tính; file cũ đọc muộn / session cũ được resume thì dòng cũ không tính', () => {
    const dir = tmpDir(), st = path.join(tmpDir(), 's.json');
    fixture(dir);
    let clock = Date.now();
    const a = mk(dir, st, () => clock); a.init();
    const start = a.game.startTs!;
    // session cũ được resume: dòng mới (ts >= start) tính, nhưng dòng với ts cũ chèn sau thì không
    writeMain(dir, 'aaaaaaaa-1111', [userLine(start - 5000, 'typed'), userLine(start + 10, 'typed'), asstLine(start + 11, 'm3', { output_tokens: 4000 })], true);
    clock += 1000; a.poll();
    expect((a.game.xp['main+charmander'] ?? 0)).toBe(1); // chỉ 1 prompt mới
    expect(a.game.boss!.hp).toBeLessThan(a.game.boss!.hpMax);
    // file hoàn toàn mới nhưng toàn dòng cũ (đọc lần đầu muộn): không tính
    writeMain(dir, 'old-session-xx', [userLine(start - 99999, 'typed'), asstLine(start - 99998, 'o1', { output_tokens: 99999 })]);
    const hp = a.game.boss!.hp;
    clock += 1000; a.poll();
    expect((a.game.xp['main+charmander'] ?? 0)).toBe(1); expect(a.game.boss!.hp).toBe(hp);
    // subagent cũ: không XP
    writeSub(dir, 'old-session-xx', 'agent-old00001', 'coder', [asstLine(start - 90000, 'so', { output_tokens: 5 })]);
    clock += 4000; a.poll();
    expect((a.game.xp['coder+chimchar'] ?? 0)).toBeCloseTo(0.2, 5); // chỉ 0.2/prompt (1 prompt) - không +5
    a.stop();
  });

  it('khởi động lại: giữ tiến độ, bắt kịp phần chưa đếm, không đếm đôi', () => {
    const dir = tmpDir(), st = path.join(tmpDir(), 's.json');
    fixture(dir);
    let clock = Date.now();
    const a = mk(dir, st, () => clock); a.init();
    const start = a.game.startTs!;
    writeMain(dir, 'aaaaaaaa-1111', [userLine(start + 10, 'typed'), asstLine(start + 11, 'p1', { output_tokens: 3000 })], true);
    writeSub(dir, 'aaaaaaaa-1111', 'agent-cccc2222', 'researcher', [asstLine(start + 12, 'r1', { output_tokens: 100 })]);
    clock += 1000; a.poll(); clock += 3000; a.poll();
    a.stop();
    const before = JSON.stringify([a.game.xp, a.game.boss]);
    expect((a.game.xp['researcher+gastly'] ?? 0)).toBeCloseTo(5.2, 5);
    // khởi động lại ngay: không đổi
    const b = mk(dir, st, () => clock); b.init();
    expect(JSON.stringify(b.game.xp)).toBe(JSON.stringify(a.game.xp));
    // sát thương: HP trừ phần còn nợ (đòn thường chưa tung) phải bằng nhau: không mất, không tính đôi qua khởi động lại
    const owed = (g: typeof a.game) => [...g.drips.values()].reduce((x, d) => x + d.rem, 0);
    expect(b.game.boss!.hp - owed(b.game)).toBeCloseTo(a.game.boss!.hp - owed(a.game), 3); expect(b.game.boss!.n).toBe(a.game.boss!.n);
    expect(b.game.startTs!).toBe(start);
    b.stop();
    // thêm dữ liệu khi server tắt rồi khởi động lại: bắt kịp đúng phần mới
    writeMain(dir, 'aaaaaaaa-1111', [userLine(start + 20, 'typed')], true);
    const c = mk(dir, st, () => clock); c.init();
    expect((c.game.xp['main+charmander'] ?? 0)).toBe((a.game.xp['main+charmander'] ?? 0) + 1);
    c.stop();
    const d = mk(dir, st, () => clock); d.init();
    expect((d.game.xp['main+charmander'] ?? 0)).toBe((c.game.xp['main+charmander'] ?? 0)); // lại khởi động: không đếm đôi
    d.stop();
  });

  it('dòng ghi dở không bị đếm sớm, sau đó hoàn tất thì đếm đúng 1 lần', () => {
    const dir = tmpDir(), st = path.join(tmpDir(), 's.json');
    fixture(dir);
    let clock = Date.now(); const a = mk(dir, st, () => clock); a.init();
    const s = a.game.startTs!;
    const f = path.join(dir, 'proj', 'aaaaaaaa-1111.jsonl');
    const line = userLine(s + 5, 'typed');
    fs.appendFileSync(f, line.slice(0, 20));
    clock += 1000; a.poll(); expect((a.game.xp['main+charmander'] ?? 0)).toBe(0);
    fs.appendFileSync(f, line.slice(20) + '\n');
    clock += 1000; a.poll(); expect((a.game.xp['main+charmander'] ?? 0)).toBe(1);
    clock += 1000; a.poll(); expect((a.game.xp['main+charmander'] ?? 0)).toBe(1);
    a.stop();
  });

  it('file state ghi nguyên tử, lưu XP chứ không lưu level', () => {
    const dir = tmpDir(), sd = tmpDir(), st = path.join(sd, 's.json');
    fixture(dir);
    const a = mk(dir, st); a.init(); a.stop();
    const j = JSON.parse(fs.readFileSync(st, 'utf8'));
    expect(j.game.xp).toBeDefined(); expect(JSON.stringify(j)).not.toMatch(/"level"/);
    expect(fs.existsSync(st + '.tmp')).toBe(false);
  });
});

describe('Arena: sự kiện trực tiếp (live)', () => {
  it('prompt -> XP; subagent summon; damage ghi cho đúng sinh vật; subagent rời sân sau end_turn', () => {
    const dir = tmpDir(), st = path.join(tmpDir(), 's.json');
    fixture(dir);
    let clock = Date.now(); const a = mk(dir, st, () => clock); a.init();
    const evs: GameEvent[] = []; a.onEvents((e) => evs.push(...e));
    const s = a.game.startTs!;
    writeMain(dir, 'aaaaaaaa-1111', [userLine(s + 1, 'typed'), asstLine(s + 2, 'n1', { output_tokens: 1000, input_tokens: 400 }, [toolUse('Agent')])], true);
    writeSub(dir, 'aaaaaaaa-1111', 'agent-dddd3333', 'code-reviewer', [asstLine(s + 3, 'x1', { output_tokens: 800 }, [toolUse('Grep')])]);
    clock += 1000; a.poll();
    const types = evs.map((e) => e.t);
    expect(types).toContain('summon'); expect(types).toContain('cast'); expect(types).toContain('damage');
    const dmg = evs.filter((e) => e.t === 'damage') as Extract<GameEvent, { t: 'damage' }>[];
    expect(dmg.map((d) => d.key).sort()).toEqual(['code-reviewer+mudkip', 'main+charmander']);
    expect((a.game.xp['code-reviewer+mudkip'] ?? 0)).toBeCloseTo(5.2, 5);
    // subagent kết thúc
    writeSub(dir, 'aaaaaaaa-1111', 'agent-dddd3333', null, [asstLine(s + 4, 'x2', { output_tokens: 10 }, [], 'end_turn')], true);
    clock += 1000; a.poll(); clock += 5000; a.poll();
    expect(evs.some((e) => e.t === 'leave')).toBe(true);
    // resume (cùng agent id): summon lại nhưng KHÔNG thêm XP
    const xpBefore = (a.game.xp['code-reviewer+mudkip'] ?? 0);
    writeSub(dir, 'aaaaaaaa-1111', 'agent-dddd3333', null, [asstLine(s + 6, 'x3', { output_tokens: 10 })], true);
    clock += 1000; a.poll();
    expect((a.game.xp['code-reviewer+mudkip'] ?? 0)).toBe(xpBefore);
    expect(evs.filter((e) => e.t === 'summon' && e.resumed).length).toBeGreaterThan(0);
    a.stop();
  });

  it('đa session: hai session cùng một sân; lỗi tool -> miss; im lặng -> nghỉ', () => {
    const dir = tmpDir(), st = path.join(tmpDir(), 's.json');
    fixture(dir);
    let clock = Date.now(); const a = mk(dir, st, () => clock); a.init();
    const evs: GameEvent[] = []; a.onEvents((e) => evs.push(...e));
    const s = a.game.startTs!;
    writeMain(dir, 'bbbbbbbb-2222', [userLine(s + 1, 'typed'), asstLine(s + 2, 'q1', { output_tokens: 100 }, [toolUse('Bash', { command: 'ls' })]), JSON.stringify({ type: 'user', timestamp: iso(s + 3), message: { content: [{ type: 'tool_result', is_error: true }] } })]);
    clock += 1000; a.poll();
    expect(evs.some((e) => e.t === 'miss')).toBe(true);
    const cast = evs.find((e) => e.t === 'cast') as Extract<GameEvent, { t: 'cast' }>;
    expect(cast.tier).toBe(1);
    clock += 200000; a.poll();
    expect(evs.some((e) => e.t === 'rest')).toBe(true);
    a.stop();
  });

  it('không có nội dung nhạy cảm trong sự kiện gửi trình duyệt', () => {
    const dir = tmpDir(), st = path.join(tmpDir(), 's.json');
    fixture(dir);
    let clock = Date.now(); const a = mk(dir, st, () => clock); a.init();
    const evs: GameEvent[] = []; a.onEvents((e) => evs.push(...e));
    const s = a.game.startTs!;
    writeMain(dir, 'cccccccc-3333', [userLine(s + 1, 'typed', 'BÍ-MẬT-PROMPT'), asstLine(s + 2, 'k1', { output_tokens: 50 }, [toolUse('Bash', { command: 'cat /etc/BÍ-MẬT-LỆNH' }), toolUse('Read', { file_path: '/home/BÍ-MẬT-ĐƯỜNG-DẪN' })])]);
    clock += 1000; a.poll();
    const dump = JSON.stringify([evs, a.snapshot()]);
    expect(dump).not.toMatch(/BÍ-MẬT/);
    a.stop();
  });
});

describe('Game thuần: boss', () => {
  const ev = (o: Partial<Activity> & { k: string }) => o as Activity;
  it('armor nứt sau 30 prompt trên boss 1 (x2); một đòn hạ tối đa 3 boss liên tiếp, dư nữa bỏ', () => {
    const g = new Game(null, 0); g.setAssign('main', 'charmander');
    g.ingest(ev({ k: 'prompt', session: 's', ts: 1 }), false);
    g.ensureBoss();
    const hp0 = g.boss!.hpMax;
    for (let i = 0; i < 28; i++) g.ingest(ev({ k: 'prompt', session: 's', ts: 2 + i }), false);
    expect(g.boss!.armorCracked).toBe(false);
    g.ingest(ev({ k: 'prompt', session: 's', ts: 100 }), false); expect(g.boss!.promptsOnBoss).toBe(30); expect(g.boss!.armorNeed).toBe(30);
    expect(g.boss!.armorCracked).toBe(true);
    const out = g.ingest(ev({ k: 'usage', session: 's', agent: null, ts: 101, input: 0, output: 1000, cacheCreate: 0, cacheRead: 0 }), true);
    const d = out.find((e) => e.t === 'damage') as any;
    expect(d.crit).toBe(true);
    expect(d.amount).toBeCloseTo(d.base * (1 + 0.0075 * g.levelOf('main+charmander')) * 2 * 0.4, 5); // 40% đánh ngay
    // đánh chết boss
    const big: any[] = []; (g as any).dealToBoss(1e9, 'main', 'main+charmander', 's', 'hit', 0, 0, false, true, big); // dư rất lớn: chuyển sang boss kế, tối đa 3 boss
    expect(big.map((e) => e.t)).toEqual(expect.arrayContaining(['bossDead', 'bossSpawn']));
    expect(g.boss!.n).toBe(1 + 3); expect(big.filter((e) => e.t === 'bossDead')).toHaveLength(3); expect(g.boss!.promptsOnBoss).toBe(0); expect(hp0).toBeGreaterThan(0);
  });
  it('XP: main +1/prompt, subagent +0.2 mỗi loại, +5 khi gọi, levelup/evolve có sự kiện', () => {
    const g = new Game(null, 0); g.setAssign('coder', DEFAULT_ASSIGN.coder); g.setAssign('main', 'charmander');
    const out = g.ingest(ev({ k: 'prompt', session: 's', ts: 5 }), true);
    expect((g.xp['main+charmander'] ?? 0)).toBe(1); expect((g.xp['coder+chimchar'] ?? 0)).toBeCloseTo(0.2);
    g.ingest(ev({ k: 'agentStart', session: 's', agent: 'agent-x', agentType: 'coder', ts: 6 }), true);
    expect((g.xp['coder+chimchar'] ?? 0)).toBeCloseTo(5.2);
    g.xp['main+charmander'] = 102;
    const o2 = g.ingest(ev({ k: 'prompt', session: 's', ts: 7 }), true);
    const lu = o2.find((e) => e.t === 'levelup') as any;
    expect(lu).toMatchObject({ key: 'main+charmander', stageFrom: 0, stageTo: 1 }); // 102 -> 103 = Lv16
    void out;
  });
});
