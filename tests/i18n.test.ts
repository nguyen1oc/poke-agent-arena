import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DICT, detectLang } from '../src/client/i18n';

const VI = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

/** Bỏ chú thích // và /* *\/ nhưng giữ nguyên chuỗi, để chỉ còn mã và chuỗi chữ. Template literal (kể cả GLSL) được giữ. */
export function stripComments(src: string): string {
  let out = '', i = 0; const n = src.length;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') out += '\n'; i++; } i += 2; continue; }
    if (c === '"' || c === "'" || c === '`') {
      const q = c; out += c; i++;
      while (i < n && src[i] !== q) { if (src[i] === '\\') { out += src[i++]; } if (q !== '`' && src[i] === '\n') break; out += src[i++]; }
      out += src[i] ?? ''; i++; continue;
    }
    out += c; i++;
  }
  return out;
}
const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.name.startsWith('.') || e.name === 'node_modules' || e.name === 'dist' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));

describe('i18n', () => {
  it('hai từ điển có cùng khóa và cùng tham số {…}', () => {
    const vi = Object.keys(DICT.vi).sort(), en = Object.keys(DICT.en).sort();
    expect(en).toEqual(vi);
    for (const k of vi) { expect(ph((DICT.en as any)[k]), k).toBe(ph((DICT.vi as any)[k])); expect((DICT.en as any)[k].length, k).toBeGreaterThan(0); }
  });
  it('bản tiếng Anh không còn chữ có dấu tiếng Việt (trừ tên nhãn ngôn ngữ)', () => {
    for (const [k, v] of Object.entries(DICT.en)) if (k !== 'lang.title') expect(VI.test(v.replace(/Pokémon/g, '')), k).toBe(false);
  });
  it('ngôn ngữ mặc định theo ngôn ngữ hệ thống', () => {
    expect(detectLang('vi')).toBe('vi'); expect(detectLang('vi-VN')).toBe('vi'); expect(detectLang('en-US')).toBe('en'); expect(detectLang('fr')).toBe('en'); expect(detectLang(undefined)).toBe('en');
  });
  it('giao diện không còn chuỗi tiếng Việt ngoài từ điển (server chỉ qua tr(vi, en))', () => {
    const root = path.resolve(__dirname, '..');
    const files = ['src/client', 'src/shared', 'server', 'electron'].flatMap((d) => walk(path.join(root, d))).concat(['launch', 'fetch-music'].map((n) => path.join(root, 'scripts', n + '.mjs'))).filter((f) => /\.(ts|mjs|html)$/.test(f) && !f.endsWith('src/client/i18n.ts'));
    const bad: string[] = [];
    for (const f of files) {
      const code = /\.html$/.test(f) ? fs.readFileSync(f, 'utf8').replace(/<!--[\s\S]*?-->/g, '') : stripComments(fs.readFileSync(f, 'utf8'));
      code.split('\n').forEach((l, i) => { if (VI.test(l.replace(/\s\/\/.*$/, '').replace(/Pokémon/g, '')) && !(/^(server|electron|scripts)\//.test(path.relative(root, f)) && /\btr\(/.test(l))) bad.push(`${path.relative(root, f)}:${i + 1}: ${l.trim().slice(0, 90)}`); });
    }
    expect(bad).toEqual([]);
  });
});
