import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { MAX_USER_MUSIC, userMusicList, userMusicRoute, userTrack } from '../server/usermusic';
import { MusicLibrary, levelGain, TARGET_RMS } from '../src/client/music';
import { tmpDir } from './helpers';
// @ts-expect-error: module .mjs thuần, không có kiểu
import { zipIndex, zipRead } from '../scripts/fetch-music.mjs';

/** Dựng zip tối thiểu (stored hoặc deflate) để thử trình đọc zip không tin cậy. */
function mkZip(files: { name: string; data: Buffer; deflate?: boolean; usize?: number }[]): Buffer {
  const parts: Buffer[] = [], cd: Buffer[] = []; let off = 0;
  for (const f of files) {
    const nm = Buffer.from(f.name), comp = f.deflate ? zlib.deflateRawSync(f.data) : f.data, method = f.deflate ? 8 : 0;
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(method, 8); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(f.usize ?? f.data.length, 22); lh.writeUInt16LE(nm.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(method, 10); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(f.usize ?? f.data.length, 24); ch.writeUInt16LE(nm.length, 28); ch.writeUInt32LE(off, 42);
    parts.push(lh, nm, comp); cd.push(ch, nm); off += 30 + nm.length + comp.length;
  }
  const cdb = Buffer.concat(cd), eo = Buffer.alloc(22); eo.writeUInt32LE(0x06054b50, 0); eo.writeUInt16LE(files.length, 10); eo.writeUInt32LE(cdb.length, 12); eo.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cdb, eo]);
}

describe('đọc zip không tin cậy', () => {
  it('đọc đúng mục stored và deflate; bỏ tên nguy hiểm', () => {
    const z = mkZip([{ name: 'a/ok.ogg', data: Buffer.from('OggS-data'), deflate: true }, { name: '../evil.ogg', data: Buffer.from('x') }, { name: '/abs.ogg', data: Buffer.from('x') }, { name: 'a\\b.ogg', data: Buffer.from('x') }, { name: 'n\0ul.ogg', data: Buffer.from('x') }, { name: 'dir/../x.ogg', data: Buffer.from('x') }, { name: 'plain.ogg', data: Buffer.from('OggS') }]);
    const idx = zipIndex(z) as Map<string, any>;
    expect([...idx.keys()].sort()).toEqual(['a/ok.ogg', 'plain.ogg']);
    expect(zipRead(z, idx.get('a/ok.ogg')).toString()).toBe('OggS-data'); expect(zipRead(z, idx.get('plain.ogg')).toString()).toBe('OggS');
  });
  it('từ chối rác, kích thước khai man và mục quá lớn', () => {
    expect(() => zipIndex(Buffer.from('không phải zip'))).toThrow();
    const lie = mkZip([{ name: 'x.ogg', data: Buffer.from('abc'), deflate: true, usize: 999 }]);
    expect(() => zipRead(lie, (zipIndex(lie) as Map<string, any>).get('x.ogg'))).toThrow();
    const big = mkZip([{ name: 'b.ogg', data: Buffer.from('a'), usize: 17 * 1024 * 1024 }]);
    expect(() => zipRead(big, (zipIndex(big) as Map<string, any>).get('b.ogg'))).toThrow();
  });
});

describe('nhạc riêng của người dùng', () => {
  it('chỉ nhận battle|elite|calm + ogg/mp3/wav; ưu tiên ogg; bỏ liên kết tượng trưng và file quá lớn', () => {
    const d = tmpDir();
    fs.writeFileSync(path.join(d, 'battle.mp3'), 'mp3'); fs.writeFileSync(path.join(d, 'battle.ogg'), 'ogg'); fs.writeFileSync(path.join(d, 'other.mp3'), 'x');
    fs.writeFileSync(path.join(d, 'secret.txt'), 'bí mật'); fs.symlinkSync(path.join(d, 'secret.txt'), path.join(d, 'elite.mp3'));
    fs.writeFileSync(path.join(d, 'calm.wav'), ''); // rỗng
    expect(userMusicList(d)).toEqual({ battle: 'battle.ogg', elite: null, calm: null });
    fs.writeFileSync(path.join(d, 'calm.ogg'), ''); fs.truncateSync(path.join(d, 'calm.ogg'), MAX_USER_MUSIC + 1);
    expect(userTrack(d, 'calm')).toBeNull();
    expect(userTrack(d, 'other')).toBeNull(); expect(userTrack(d, '../x')).toBeNull();
  });
  it('tuyến /user-music: list, từng chế độ, từ chối tên lạ', () => {
    const d = tmpDir(); fs.writeFileSync(path.join(d, 'calm.mp3'), 'ID3data');
    expect(JSON.parse(String(userMusicRoute(d, 'list')!.body))).toEqual({ battle: null, elite: null, calm: 'calm.mp3' });
    const r = userMusicRoute(d, 'calm')!; expect(r.status).toBe(200); expect(r.type).toBe('audio/mpeg'); expect(String(r.body)).toBe('ID3data');
    for (const bad of ['battle', '..', '../calm', 'calm.mp3', 'CALM', '']) expect(userMusicRoute(d, bad)!.status).toBe(404);
  });
  it('thư mục không tồn tại: danh sách rỗng, không lỗi', () => {
    expect(userMusicList(path.join(tmpDir(), 'khong-co'))).toEqual({ battle: null, elite: null, calm: null });
  });
});

describe('thư viện nhạc: chọn nguồn và lùi dự phòng', () => {
  const lib = (m: Partial<MusicLibrary['manifest']>, own: Partial<MusicLibrary['own']> = {}) => { const l = new MusicLibrary(); l.manifest = m; l.own = { battle: null, elite: null, calm: null, ...own }; return l; };
  it('mặc định: file CC0 (intro + loop), thiếu thì 8-bit', () => {
    const l = lib({ battle: { intro: 'battle-intro.ogg', loop: 'battle-loop.ogg', title: 'B' } });
    const p = l.resolve('battle', 'default'); expect(p).toMatchObject({ kind: 'file', src: 'default', urls: { intro: '/music/battle-intro.ogg', loop: '/music/battle-loop.ogg' } });
    expect(l.resolve('elite', 'default')).toMatchObject({ kind: 'chip' });
  });
  it('nhạc của bạn: có file thì dùng; chưa có thì lùi về mặc định; "8-bit" luôn là chip', () => {
    const l = lib({ calm: { loop: 'calm-loop.ogg', title: 'C' } }, { calm: 'calm.mp3', battle: null });
    expect(l.resolve('calm', 'own')).toMatchObject({ kind: 'file', src: 'own', title: 'calm.mp3', urls: { loop: '/user-music/calm' } });
    expect(l.resolve('battle', 'own')).toMatchObject({ kind: 'chip' });
    expect(l.resolve('calm', 'chip')).toMatchObject({ kind: 'chip', src: 'chip' });
  });
  it('giải mã lỗi: đánh dấu hỏng rồi lùi dự phòng', () => {
    const l = lib({ battle: { loop: 'battle-loop.ogg', title: 'B' } }, { battle: 'battle.ogg' });
    const own = l.resolve('battle', 'own'); expect(own.src).toBe('own'); l.failed.add(own.key);
    expect(l.resolve('battle', 'own').src).toBe('default'); l.failed.add(l.resolve('battle', 'own').key); expect(l.resolve('battle', 'own').kind).toBe('chip');
  });
  it('cân mức: về RMS mục tiêu, có chặn trên/dưới', () => {
    expect(levelGain(0.2) * 0.2).toBeCloseTo(TARGET_RMS, 5); expect(levelGain(0.0000001)).toBe(1); expect(levelGain(0.001)).toBe(3); expect(levelGain(5)).toBe(0.15);
  });
});
