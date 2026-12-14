import { describe, expect, it } from 'vitest';
import { LINES, LINE_ORDER } from '../src/shared/config';
import { filterLines, genOfDex } from '../src/client/picker';

describe('màn chọn: lọc bể lớn', () => {
  it('lọc theo tên (mọi dạng), thế hệ, hệ', () => {
    expect(filterLines('', 0, '')).toEqual(LINE_ORDER);
    expect(filterLines('raichu', 0, '')).toContain('pichu'); expect(filterLines('  CHARM ', 0, '')).toEqual(['charmander']);
    expect(filterLines('', 2, '').every((id) => genOfDex(LINES[id].forms[0].dex) === 2)).toBe(true);
    expect(genOfDex(151)).toBe(1); expect(genOfDex(152)).toBe(2); expect(genOfDex(386)).toBe(3); expect(genOfDex(387)).toBe(4);
    const fire = filterLines('', 0, 'fire'); expect(fire).toContain('charmander'); expect(fire.length).toBeGreaterThan(5);
    expect(filterLines('zzzz-none', 0, '')).toEqual([]);
  });
});
