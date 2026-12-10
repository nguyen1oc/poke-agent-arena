// Cảnh 3D: đấu trường, camera quỹ đạo, sinh vật sprite, boss, VFX, áp dụng GameEvent.
import * as THREE from 'three';
import { BOSS_CYCLE, ELEMENT_COLORS, FIELD, PERF, PIXEL, QUALITY, QUALITY_DEFAULT, LINES, agentLabel, entryOf, SERVER, XP, type QualityId } from '../shared/config';
import { maxHpForCreature } from '../shared/rules';
import type { BossState, CreatureInfo, GameEvent, XpInfo } from '../shared/types';
import { BOSS_Z, BossActor, bossDef, bossName } from './boss';
import { Environment } from './env';
import { Post } from './post';
import { paintShadow } from './pixel';
import { Hud, type CardData } from './hud';
import { PX, SpriteActor, SpriteLib } from './sprites';
import { Vfx } from './vfx';

// Đội hình: các hàng cung tròn quanh phía người xem, hàng trong gần boss nhất. Không giới hạn số lượng (hàng xa dần, so le nhau).
const ROW_R0 = 8.6, ROW_DR = 3.3, SPACING = 4.0, MAX_SPAN = Math.PI * 0.98, MAX_ROW_R = 16.6;
/** Các hàng cung theo hệ số phóng đấu trường E (E lớn khi đông: sàn rộng ra, hàng xa nhau hơn, sức chứa mỗi hàng tăng). */
function rowsFor(E: number): { r: number; cap: number }[] {
  const rows: { r: number; cap: number }[] = [];
  for (let r = ROW_R0 * E; rows.length < 40; r += ROW_DR * Math.max(1, E * 0.85)) rows.push({ r, cap: Math.floor((MAX_SPAN * Math.min(r, MAX_ROW_R * E + 3)) / SPACING) + 1 });
  return rows;
}
const centerOut = (k: number) => (k === 0 ? 0 : k % 2 ? (k + 1) / 2 : -k / 2); // 0, 1, -1, 2, -2 ...
const ZOOMS = [1, 1.5, 2];
const ANIMS = ['Idle', 'Walk', 'Attack', 'Charge', 'Shoot', 'Hurt', 'Sleep'];

interface CastRec { dmg?: Extract<GameEvent, { t: 'damage' }>; started: number; fired: boolean }
interface Creature {
  id: string; key: string; session: string; main: boolean;
  group: THREE.Group; actor: SpriteActor; shadow: THREE.Mesh; ring: THREE.Mesh;
  slot: number; ord: number; home: THREE.Vector3; offset: THREE.Vector3; facing: THREE.Vector3;
  stage: number; appear: number; leaving: number; resting: boolean;
  lastActive: number; hurt: number; stun: number; cast: number; castAnim: string; dashT: number; dashDur: number; dashDist: number;
  evo: { t: number; from: number; to: number } | null;
  casts: CastRec[]; tokens: number; mana: number; lvFlash: number;
  frac: number; fainted: boolean; bar: THREE.Group; barFg: THREE.Mesh; barBg: THREE.Mesh; barIn: THREE.Mesh; barTick: THREE.Mesh; leavePending: boolean; reviveFx: number;
}

export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -200, 300);
  private lib = new SpriteLib();
  private vfx = new Vfx();
  private boss = new BossActor(this.lib);
  private env: Environment; private post: Post;
  quality: QualityId = QUALITY_DEFAULT; private fpsAcc = 0; private fpsN = 0; private fpsBad = 0; fps = 0; adapt = true; private reduced = false;
  private rtW = 480; private rtH = 270; private N = 4; private zoom = 1; private tZoom = 1; private shakeAmp = 0; private shadowTex = paintShadow(32, 16).texture();
  onQuality: (q: QualityId, auto: boolean) => void = () => {};
  started = true; assign: Record<string, string> = {}; onMeta: (kind: 'snapshot' | 'assign') => void = () => {};
  private creatures = new Map<string, Creature>();
  private slots: (string | null)[] = [];
  private baseParticles = 1; private crowd = 1; private rows = rowsFor(1); private envScale = 1; private tEnvScale = 1; private hudBottom = 0.06; private autoZoom = 1; private tAutoZoom = 1;
  private barMats = { bg: new THREE.MeshBasicMaterial({ color: 0x0a0c1c, depthTest: false, transparent: true }), inn: new THREE.MeshBasicMaterial({ color: 0x2a2f55, depthTest: false, transparent: true }), grn: new THREE.MeshBasicMaterial({ color: 0x59d36b, depthTest: false, transparent: true }), yel: new THREE.MeshBasicMaterial({ color: 0xffcf5c, depthTest: false, transparent: true }), red: new THREE.MeshBasicMaterial({ color: 0xff5a5f, depthTest: false, transparent: true }), gry: new THREE.MeshBasicMaterial({ color: 0x555566, depthTest: false, transparent: true }) };
  private tickMats = new Map<string, THREE.MeshBasicMaterial>(); private ringMats = new Map<string, THREE.MeshBasicMaterial>();
  private barGeo = new THREE.PlaneGeometry(1, 1); private barGeoL = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0); private ringGeo = new THREE.RingGeometry(1.25, 1.45, 4, 1, Math.PI / 4);
  xp = new Map<string, XpInfo>();
  bossState: BossState | null = null;
  private filter = '';
  private sessions = new Set<string>();
  private floaters: HTMLElement;
  private later: { at: number; fn: () => void }[] = [];
  private time = 0;
  private deathPending = false; private spawnQueue: BossState | null = null; private dying = false;
  private shown: BossState | null = null;
  // camera
  yaw = (40 * Math.PI) / 180; elev = (33 * Math.PI) / 180;
  private tYaw = this.yaw; private tElev = this.elev;
  private running = false; private raf = 0; private last = 0; private hudT = 0;

  constructor(private canvas: HTMLCanvasElement, private hud: Hud) {
    THREE.ColorManagement.enabled = false;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'default', preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(1); this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.autoClear = true;
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const qs = new URLSearchParams(location.search); if (qs.get('noadapt') === '1') this.adapt = false;
    const saved = localStorage.getItem('arena.quality') as QualityId | null; if (saved && saved in QUALITY) this.quality = saved;
    const qq = qs.get('quality') as QualityId | null; if (qq && qq in QUALITY) this.quality = qq;
    this.floaters = document.getElementById('floaters')!;
    this.env = new Environment(() => this.rtH); this.scene.add(this.env.group, this.env.sky);
    this.post = new Post(this.renderer);
    this.scene.add(this.vfx.group);
    this.scene.add(this.boss.group);
    this.boss.group.visible = false;
    this.bossShadow = this.blob(3);
    this.env.setTheme(bossDef(1).theme, true);
    this.hud.onQuality = (q) => { this.adapt = false; this.applyQuality(q, false); };
    this.applyQuality(this.quality, false);
    this.bindInput();
    window.addEventListener('resize', () => this.resize()); this.resize();
    document.addEventListener('visibilitychange', () => (document.hidden ? this.stop() : this.start()));
    for (const e of Object.values(LINES)) this.lib.preload(e.forms[0].dex, ANIMS);
  }

  // ---------------- cảnh / chất lượng ----------------
  private bossShadow!: THREE.Mesh;
  private blob(r: number): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r), new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, opacity: 0.55, alphaTest: 0.5, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.04; m.renderOrder = 1; return m;
  }
  applyQuality(q: QualityId, auto: boolean) {
    this.quality = q; localStorage.setItem('arena.quality', q);
    this.post.bloom = QUALITY[q].bloom && !this.reduced; this.baseParticles = QUALITY[q].particles; this.vfx.maxScale = this.baseParticles * this.crowd; this.env.setQuality(q);
    this.hud.setQuality(q); this.onQuality(q, auto);
  }
  shake(a: number) { if (!this.reduced) this.shakeAmp = Math.max(this.shakeAmp, a); }

  // ---------------- điều khiển / vòng lặp ----------------
  private bindInput() {
    const cv = this.canvas; let drag = false, lx = 0, ly = 0;
    cv.addEventListener('pointerdown', (e) => { drag = true; lx = e.clientX; ly = e.clientY; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointerup', () => (drag = false));
    cv.addEventListener('pointermove', (e) => { if (!drag) return; this.tYaw -= (e.clientX - lx) * 0.006; this.tElev = this.clampElev(this.tElev + (e.clientY - ly) * 0.004); lx = e.clientX; ly = e.clientY; });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); const i = ZOOMS.indexOf(this.tZoom); this.tZoom = ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, i + (e.deltaY < 0 ? 1 : -1)))]; }, { passive: false });
    window.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') this.tYaw += 0.12; if (e.key === 'ArrowRight') this.tYaw -= 0.12; if (e.key === 'ArrowUp') this.tElev = this.clampElev(this.tElev + 0.04); if (e.key === 'ArrowDown') this.tElev = this.clampElev(this.tElev - 0.04); });
  }
  private clampElev = (e: number) => Math.min((50 * Math.PI) / 180, Math.max((20 * Math.PI) / 180, e));
  /** Đặt camera tức thì (dùng cho test/ảnh chụp). */
  setCamera(yawDeg: number, elevDeg = 33, zoom = 1) {
    this.yaw = this.tYaw = (yawDeg * Math.PI) / 180; this.elev = this.tElev = this.clampElev((elevDeg * Math.PI) / 180); this.zoom = this.tZoom = zoom;
  }
  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.N = Math.max(1, Math.round(h / PIXEL.targetRows)); this.rtW = Math.ceil(w / this.N); this.rtH = Math.ceil(h / this.N);
    this.renderer.setSize(this.rtW, this.rtH, false); this.post.setSize(this.rtW, this.rtH);
    this.canvas.style.width = '100%'; this.canvas.style.height = '100%';
    this.vfx.setPPU(1 / PX); this.hud.setUnit(Math.max(2, Math.round(h / 270)));
  }
  /** Khung ortho: 1 pixel nội bộ = PX đơn vị thế giới (chia zoom); đẩy cảnh lên để chừa chỗ HUD dưới. */
  private fitCamera() {
    const z = this.zoom * this.autoZoom, hh = (this.rtH * PX) / 2 / z, hw = (this.rtW * PX) / 2 / z, off = (Math.round(this.rtH * ((this.hudBottom - 0.17) * 0.5)) * PX) / z;
    Object.assign(this.camera, { left: -hw, right: hw, top: hh - off, bottom: -hh - off }); this.camera.updateProjectionMatrix();
  }
  start() { if (this.running) return; this.running = true; this.last = performance.now(); const loop = (t: number) => { if (!this.running) return; this.raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (t - this.last) / 1000); this.last = t; this.tick(dt); }; this.raf = requestAnimationFrame(loop); }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }
  /** Chạy n bước mô phỏng cố định (dùng cho test, không phụ thuộc rAF). */
  step(seconds: number, dt = 1 / 60) { for (let t = 0; t < seconds; t += dt) this.tick(dt, t + dt >= seconds); }

  private tick(dt: number, render = true) {
    this.time += dt;
    const k = 1 - Math.pow(0.001, dt);
    this.yaw += (this.tYaw - this.yaw) * k; this.elev += (this.tElev - this.elev) * k; this.zoom += (this.tZoom - this.zoom) * k;
    if (Math.abs(this.tZoom - this.zoom) < 0.01) this.zoom = this.tZoom;
    this.autoZoom += (this.tAutoZoom - this.autoZoom) * k; if (Math.abs(this.tAutoZoom - this.autoZoom) < 0.005) this.autoZoom = this.tAutoZoom;
    if (this.envScale !== this.tEnvScale) {
      this.envScale += (this.tEnvScale - this.envScale) * k; if (Math.abs(this.tEnvScale - this.envScale) < 0.003) this.envScale = this.tEnvScale;
      this.rows = rowsFor(this.envScale); this.env.group.scale.set(this.envScale, 1, this.envScale);
      for (const c of this.creatures.values()) if (c.slot >= 0) this.slotPos(c.slot, c.home);
    }
    this.fitCamera();
    const ce = Math.cos(this.elev), D = 60;
    this.shakeAmp = Math.max(0, this.shakeAmp - dt * 3);
    const sx = this.shakeAmp > 0.02 ? Math.round((Math.floor(this.time * 45) % 2 ? 1 : -1) * this.shakeAmp * 3) * PX : 0;
    const sy = this.shakeAmp > 0.02 ? Math.round((Math.floor(this.time * 37) % 2 ? 1 : -1) * this.shakeAmp * 2) * PX : 0;
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    this.camera.position.set(Math.sin(this.yaw) * ce * D + rx * sx, 1.8 + Math.sin(this.elev) * D + sy, Math.cos(this.yaw) * ce * D + rz * sx);
    this.camera.lookAt(rx * sx, 1.8 + sy, rz * sx);
    // lịch hẹn
    if (this.later.length) { const due = this.later.filter((x) => x.at <= this.time); if (due.length) { this.later = this.later.filter((x) => x.at > this.time); due.sort((a, b) => a.at - b.at); for (const x of due) x.fn(); } }
    this.env.update(dt, this.yaw, this.elev, this.rtH);
    // boss
    this.boss.update(dt, this.yaw, this.elev);
    this.bossShadow.visible = this.boss.group.visible && this.boss.ready; this.bossShadow.position.set(this.boss.group.position.x, 0.04, this.boss.group.position.z);
    this.bossShadow.scale.setScalar(Math.max(1, this.boss.height * 0.32));
    this.checkBossDeath();
    // sinh vật
    const vx = Math.sin(this.yaw), vz = Math.cos(this.yaw); // hướng ngang từ cảnh tới camera
    for (const c of this.creatures.values()) this.updateCreature(c, dt, vx, vz);
    this.vfx.update(dt);
    if (render) { this.post.render(this.scene, this.camera); this.perf(dt); }
    this.hudT += dt; if (this.hudT > 0.2) { this.hudT = 0; this.refreshCards(); }
  }
  /** Đo fps thật theo thời gian rAF; hạ một mức chất lượng nếu liên tục dưới ngưỡng. */
  private perf(dt: number) {
    if (!this.running) return;
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc >= PERF.windowSec) {
      this.fps = this.fpsN / this.fpsAcc; this.hud.setFps(this.fps); this.fpsAcc = 0; this.fpsN = 0;
      this.fpsBad = this.fps < PERF.minFps ? this.fpsBad + 1 : 0;
      if (this.adapt && this.fpsBad >= PERF.strikes && this.quality !== 'low') { this.fpsBad = 0; this.applyQuality(this.quality === 'high' ? 'medium' : 'low', true); }
    }
  }

  // ---------------- sinh vật ----------------
  private slotPos(slot: number, out: THREE.Vector3) {
    const ROWS = this.rows; let row = 0, k = slot; while (k >= ROWS[row].cap) { k -= ROWS[row].cap; row++; }
    const R = ROWS[row].r, step = SPACING / R, off = centerOut(k) + (row & 1 ? 0.5 : 0);
    const a = Math.PI / 2 + off * step; return out.set(Math.cos(a) * R, 0, Math.sin(a) * R);
  }
  /** Zoom tự động: nhiều sinh vật thì camera lùi ra để thấy hết. */
  private autoZoomFor(n: number) { return n <= 8 ? 1 : n <= 16 ? 0.92 : n <= 28 ? 0.78 : 0.62; }
  private envScaleFor(n: number) { return n <= 8 ? 1 : n <= 16 ? 1.3 : n <= 28 ? 1.55 : 1.8; }
  private visibleOf(c: Creature) { return c.slot >= 0 && (c.main || !this.filter || c.session === this.filter); }
  private formOf(c: Creature, stage = c.stage) { return entryOf(c.key).forms[stage]; }

  private makeCreature(info: { id: string; key: string; session: string; main: boolean }): Creature {
    const group = new THREE.Group(); const actor = new SpriteActor(this.lib); group.add(actor.mesh);
    const shadow = this.blob(1.6); this.scene.add(shadow);
    let rm = this.ringMats.get(info.key); if (!rm) { rm = new THREE.MeshBasicMaterial({ color: entryOf(info.key).color, transparent: true, opacity: 0.6, side: THREE.DoubleSide }); this.ringMats.set(info.key, rm); }
    const ring = new THREE.Mesh(this.ringGeo, rm);
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; this.scene.add(ring);
    actor.setRim(new THREE.Color(entryOf(info.key).color), 0.45);
    this.scene.add(group);
    const bar = new THREE.Group();
    let tm = this.tickMats.get(info.key); if (!tm) { tm = new THREE.MeshBasicMaterial({ color: new THREE.Color(entryOf(info.key).color).getHex(), depthTest: false, transparent: true }); this.tickMats.set(info.key, tm); }
    const mk = (mat: THREE.Material, z: number, anchored = false) => { const m = new THREE.Mesh(anchored ? this.barGeoL : this.barGeo, mat); m.renderOrder = 20 + z; bar.add(m); return m; };
    const barBg = mk(this.barMats.bg, 0), barIn = mk(this.barMats.inn, 1), barFg = mk(this.barMats.grn, 2, true), barTick = mk(tm, 3);
    group.add(bar);
    const stage = this.xp.get(info.key)?.stage ?? 0;
    const c: Creature = {
      ...info, group, actor, shadow, ring, slot: -1, ord: 1, home: new THREE.Vector3(), offset: new THREE.Vector3(), facing: new THREE.Vector3(0, 0, -1),
      stage, appear: 0, leaving: 0, resting: false, lastActive: this.time, hurt: 0, stun: 0, cast: 0, castAnim: 'Shoot', dashT: -1, dashDur: 0, dashDist: 0, evo: null,
      casts: [], tokens: 0, mana: 0, lvFlash: 0, frac: 1, fainted: false, bar, barFg, barBg, barIn, barTick, leavePending: false, reviveFx: 0,
    };
    actor.dex = entryOf(info.key).forms[stage].dex; this.lib.preload(actor.dex, ANIMS);
    return c;
  }
  private assignSlot(c: Creature): boolean {
    let s = this.slots.indexOf(null); if (s < 0) { s = this.slots.length; this.slots.push(null); }
    this.slots[s] = c.id; c.slot = s; this.slotPos(s, c.home); return true;
  }
  private summon(info: { id: string; key: string; session: string; main: boolean; frac?: number; fainted?: boolean }, resumed: boolean, instant = false) {
    this.sessions.add(info.session);
    let c = this.creatures.get(info.id);
    if (c) { c.leaving = 0; if (c.slot < 0) this.assignSlot(c); return c; }
    c = this.makeCreature(info);
    if (!info.main) { const used = new Set([...this.creatures.values()].filter((x) => x.key === info.key && !x.main).map((x) => x.ord)); let o = 1; while (used.has(o)) o++; c.ord = o; }
    this.creatures.set(info.id, c); c.frac = info.frac ?? 1; c.fainted = info.fainted ?? false;
    this.assignSlot(c);
    if (instant) c.appear = 1;
    else if (c.slot >= 0 && this.visibleOf(c)) this.portal(c, resumed);
    return c;
  }
  private portal(c: Creature, _resumed: boolean) {
    const col = new THREE.Color(entryOf(c.key).color);
    this.vfx.ring(new THREE.Vector3(c.home.x, 0.1, c.home.z), col, 2.4, 0.9);
    this.vfx.ring(new THREE.Vector3(c.home.x, 0.1, c.home.z), new THREE.Color(1, 1, 1), 1.4, 0.6);
    const v = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < 40; i++) { const a = Math.random() * 6.28; p.set(c.home.x + Math.cos(a) * 1.4, 0.1, c.home.z + Math.sin(a) * 1.4); v.set(0, 3 + Math.random() * 4, 0); this.vfx.emit(p, v, col, 0.9, 0, 0.9); }
    this.floater(c.home.clone().setY(3.2), 'Triệu hồi!', 'skill', entryOf(c.key).color);
  }
  private removeCreature(c: Creature) {
    if (c.slot >= 0) this.slots[c.slot] = null;
    this.scene.remove(c.group, c.shadow, c.ring); c.actor.mat.dispose(); c.shadow.geometry.dispose(); this.creatures.delete(c.id);
  }

  private rowFor(c: Creature, vx: number, vz: number): number {
    const f = c.facing; // r = (cos yaw, 0, -sin yaw) = (vz, 0, -vx)
    const right = f.x * vz + f.z * -vx, toward = f.x * vx + f.z * vz;
    const a = Math.atan2(right, toward);
    return ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
  }

  private updateCreature(c: Creature, dt: number, vx: number, vz: number) {
    const vis = this.visibleOf(c);
    c.group.visible = c.shadow.visible = c.ring.visible = vis;
    if (!vis) return;
    c.appear = Math.min(1, c.appear + dt * 2.2);
    if (c.leavePending && c.casts.length === 0 && c.cast <= 0) { c.leavePending = false; c.leaving = 1; }
    if (c.leaving > 0) { c.leaving -= dt * 2; if (c.leaving <= 0) { this.removeCreature(c); return; } }
    c.hurt = Math.max(0, c.hurt - dt); c.stun = Math.max(0, c.stun - dt); c.cast = Math.max(0, c.cast - dt); c.lvFlash = Math.max(0, c.lvFlash - dt);
    c.mana = Math.max(0, c.mana - dt * 0.004);
    // di chuyển lao tới (dash)
    c.offset.set(0, 0, 0);
    if (c.dashT >= 0) {
      c.dashT += dt; const k = c.dashT / c.dashDur;
      const out = k < 0.45 ? Math.pow(k / 0.45, 2) : k < 0.6 ? 1 : Math.max(0, 1 - (k - 0.6) / 0.4);
      c.offset.copy(c.facing).multiplyScalar(c.dashDist * out);
      if (k >= 1) c.dashT = -1;
    }
    const bossPos = this.boss.group.position;
    c.facing.set(bossPos.x - c.home.x, 0, bossPos.z - c.home.z).normalize();
    c.group.position.copy(c.home).add(c.offset);
    c.group.rotation.y = this.yaw; // billboard yaw-only: luôn đứng thẳng
    const sc = Math.max(1, Math.round(FIELD.stageScale[c.stage] * 4) / 4) * (c.leaving > 0 ? Math.round(c.leaving * 4) / 4 : 1) * (0.2 + 0.8 * Math.round(easeOutBack(c.appear) * 8) / 8);
    c.actor.baseScale = sc; c.actor.yFix = 1 / Math.cos(this.elev);
    c.shadow.position.set(c.group.position.x, 0.04, c.group.position.z); c.shadow.scale.setScalar(sc * 0.9);
    c.ring.position.set(c.home.x, 0.05, c.home.z); c.ring.scale.setScalar(sc * 0.95);
    
    // thanh HP pixel ngay trên đầu sprite thấy được (đo bằng pixel nhìn thấy, không phải khung)
    const idle = this.lib.get(c.actor.dex, 'Idle'); const yF = 1 / Math.cos(this.elev);
    const topY = idle ? (idle.ground - idle.top) * PX * sc * yF : 4;
    c.bar.position.y = topY + 3 * PX * yF;
    const W = 26 * PX, Hh = 5 * PX * yF;
    c.barBg.scale.set(W, Hh, 1); c.barBg.position.x = 0; c.barIn.scale.set(W - 2 * PX, Hh - 2 * PX * yF, 1);
    c.barFg.scale.set(Math.max(0.0001, Math.round(c.frac * 24) / 24) * (W - 4 * PX), Hh - 4 * PX * yF, 1); c.barFg.position.set(-(W - 4 * PX) / 2, 0, 0.001);
    c.barTick.scale.set(3 * PX, Hh + 2 * PX * yF, 1); c.barTick.position.set(-W / 2 - 3 * PX, 0, 0);
    c.barFg.material = c.fainted ? this.barMats.gry : c.frac > 0.5 ? this.barMats.grn : c.frac > 0.25 ? this.barMats.yel : this.barMats.red;
    c.bar.visible = true;
    c.reviveFx = Math.max(0, c.reviveFx - dt);
    // chọn anim
    const a = c.actor;
    if (c.evo) this.updateEvo(c, dt);
    else if (c.fainted) a.setTint(0x5a5f78, 0.55);
    else a.setTint(c.hurt > 0 ? 0xff6a6a : 0xffffff, c.hurt > 0 ? Math.min(0.55, c.hurt * 1.5) : 0);
    if (c.fainted) a.play('Sleep', true);
    else if (c.stun > 0) a.play('Hurt', true);
    else if (c.hurt > 0.0 && c.cast <= 0) a.play('Hurt', false);
    else if (c.cast > 0) a.play(c.castAnim, false);
    else if (c.resting) a.play('Sleep', true);
    else a.play('Idle', true);
    if (c.stun > 0 && Math.random() < dt * 14) { // sao quay đầu khi choáng
      const p = new THREE.Vector3(c.group.position.x + Math.cos(this.time * 6) * 0.9, 3.6 * sc, c.group.position.z + Math.sin(this.time * 6) * 0.9);
      this.vfx.emit(p, new THREE.Vector3(), new THREE.Color(1, 0.9, 0.3), 0.7, 0, 0.35);
    }
    a.update(dt, this.rowFor(c, vx, vz));
    // sleep không có hướng, thấp hơn: bình thường
    if (!a.mesh.visible) { /* chưa tải xong sheet */ }
  }

  private updateEvo(c: Creature, dt: number) {
    const e = c.evo!; e.t += dt;
    const T = 2.0;
    const rate = 0.28 - 0.2 * (e.t / T); // nhấp nháy nhanh dần
    const phase = Math.floor(e.t / Math.max(0.05, rate)) % 2;
    const showTo = e.t > T * 0.85 ? true : phase === 1;
    const form = entryOf(c.key).forms[showTo ? e.to : e.from];
    if (c.actor.dex !== form.dex) { c.actor.dex = form.dex; this.lib.preload(form.dex, ANIMS); }
    const k = e.t < T ? 1 : Math.max(0, 1 - (e.t - T) / 0.4);
    c.actor.setTint(0xffffff, e.t < T ? 1 : k * 0.9);
    if (e.t < T && Math.random() < dt * 40) { // hạt hút vào
      const p = new THREE.Vector3(c.group.position.x + (Math.random() - 0.5) * 5, Math.random() * 4, c.group.position.z + (Math.random() - 0.5) * 5);
      const v = new THREE.Vector3(c.group.position.x - p.x, 2 - p.y, c.group.position.z - p.z).multiplyScalar(2.4);
      this.vfx.emit(p, v, new THREE.Color(1, 1, 0.8), 0.7, 0.1, 0.45);
    }
    if (e.t >= T && !(e as any).burst) {
      (e as any).burst = true; c.stage = e.to; c.actor.dex = entryOf(c.key).forms[e.to].dex;
      const p = c.group.position.clone().setY(2);
      this.vfx.ring(new THREE.Vector3(p.x, 0.1, p.z), new THREE.Color(1, 1, 1), 6, 0.9); this.vfx.ring(p, new THREE.Color(1, 0.95, 0.6), 5, 0.8, false);
      this.vfx.burst(p, new THREE.Color(1, 0.95, 0.7), 90, 12, 1.1, 1.0, 1);
      this.vfx.burst(p, new THREE.Color(entryOf(c.key).color), 50, 8, 1.0, 1.1, 1);
      this.hud.banner('TIẾN HÓA!', `${entryOf(c.key).forms[e.from].name} → ${entryOf(c.key).forms[e.to].name}`);
    }
    if (e.t >= T + 0.45) c.evo = null;
  }

  // ---------------- tấn công ----------------
  /** Đổi cặp (agent, dòng) của một sinh vật đang trên sân (chỉ main): hình, màu, giai đoạn. */
  private retarget(c: Creature, key: string, stage: number) {
    c.key = key; c.stage = stage; c.evo = null; c.actor.dex = entryOf(key).forms[stage].dex; this.lib.preload(c.actor.dex, ANIMS);
    const col = entryOf(key).color;
    let rm = this.ringMats.get(key); if (!rm) { rm = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6, side: THREE.DoubleSide }); this.ringMats.set(key, rm); }
    c.ring.material = rm;
    let tm = this.tickMats.get(key); if (!tm) { tm = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).getHex(), depthTest: false, transparent: true }); this.tickMats.set(key, tm); }
    c.barTick.material = tm; c.actor.setRim(new THREE.Color(col), 0.45);
    this.vfx.burst(c.group.position.clone().setY(1.5), new THREE.Color(col), 30, 6, 0.9, 0.7, 0);
  }
  private skillOf(c: Creature, tier: 1 | 2 | 3) { return entryOf(c.key).skills[tier][c.evo ? c.evo.to : c.stage]; }
  private castFx(c: Creature, tier: 1 | 2 | 3, rec: CastRec | null) {
    const sk = this.skillOf(c, tier);
    const color = new THREE.Color(ELEMENT_COLORS[sk.el]);
    const stage = c.stage;
    const rich = FIELD.vfxRichness[stage] * (tier === 3 ? 1.5 : 1), big = FIELD.stageScale[stage] * (tier === 3 ? 1.3 : 1);
    const boss = this.boss.center(new THREE.Vector3());
    const from = c.home.clone(); from.y = 1.5 * FIELD.stageScale[stage];
    const dist = Math.hypot(c.home.x - boss.x, c.home.z - boss.z);
    const isDash = sk.vfx === 'dash';
    c.castAnim = isDash ? 'Attack' : (tier === 3 ? 'Charge' : 'Shoot');
    c.actor.play(c.castAnim, false); c.cast = 0.9; c.actor.t = 0;
    c.lastActive = this.time; c.resting = false;
    this.floater(c.group.position.clone().setY(3.4 * FIELD.stageScale[stage]), sk.name, 'skill', ELEMENT_COLORS[sk.el]);
    this.hud.flashCard(c.id);
    const hitT = c.actor.hitTime(c.castAnim);
    const impact = () => {
      this.boss.faceToward(c.home); this.boss.hit(rich * 0.6);
      if (rec) { rec.fired = true; if (rec.dmg) this.applyDamage(c, rec.dmg, color); }
      const i = c.casts.indexOf(rec!); if (i >= 0) c.casts.splice(i, 1);
    };
    if (isDash) {
      c.dashDist = Math.max(0, dist - 2.5 - this.boss.height * 0.18); c.dashDur = Math.max(0.7, hitT / 0.45); c.dashT = 0;
      const to = boss.clone(); to.y = boss.y * 0.8;
      this.later.push({ at: this.time, fn: () => this.vfx.cast({ kind: 'dash', from, to, color, rich, big, onImpact: impact, impactAt: c.dashDur * 0.45, el: sk.el, shake: (a) => this.shake(a) }) });
    } else {
      this.later.push({ at: this.time + hitT, fn: () => this.vfx.cast({ kind: sk.vfx, from, to: boss, color, rich, big, onImpact: impact, el: sk.el, shake: (a) => this.shake(a) }) });
    }
  }

  private applyDamage(c: Creature, d: Extract<GameEvent, { t: 'damage' }>, color: THREE.Color) {
    if (this.bossState) { this.bossState = { ...this.bossState, hp: d.hpAfter }; if (!this.dying) { this.shown = this.bossState; this.hud.setBoss(this.bossState); } }
    const p = this.boss.center(new THREE.Vector3()); p.y += this.boss.height * 0.45; p.x += (Math.random() - 0.5) * 2;
    const amt = Math.max(1, Math.round(d.amount));
    const label = d.kind === 'charge' ? 'CHARGE! ' : d.kind === 'laststand' ? 'ĐÒN CUỐI! ' : d.kind === 'release' ? 'NHẢ SÁT THƯƠNG! ' : d.crit ? 'CRIT! ' : '';
    const sub = d.tokens > 0 ? `${d.tokens.toLocaleString('vi-VN')} token` : d.kind === 'charge' ? '30% sát thương cả task' : 'sát thương cất lại';
    this.floater(p, `${label}-${amt.toLocaleString('vi-VN')}<small>${sub}</small>`, d.crit || d.kind !== 'hit' ? 'dmg crit' : 'dmg', '#' + color.getHexString());
    c.tokens += d.tokens; c.mana = Math.min(1, c.mana + d.cacheRead / 150000);
    const sk = entryOf(c.key);
    const kindTxt = d.kind === 'charge' ? ' · CHARGE' : d.kind === 'laststand' ? ' · đòn cuối' : d.kind === 'release' ? ' · nhả sát thương cất' : '';
    this.hud.feed(`<b>${sk.label}</b> -${amt.toLocaleString('vi-VN')} ${d.tokens > 0 ? `<span style="opacity:.65">(${d.tokens.toLocaleString('vi-VN')} tok)</span>` : ''}${d.crit ? ' · giáp nứt!' : ''}${kindTxt}`, d.kind === 'hit' ? '' : 'evo', sk.color);
  }

  // ---------------- boss ----------------
  private pendingDamageExists() { for (const c of this.creatures.values()) if (c.casts.some((r) => r.dmg && !r.fired)) return true; return false; }
  private checkBossDeath() {
    if (this.deathPending && !this.dying && !this.pendingDamageExists()) {
      this.deathPending = false; this.dying = true;
      const p = this.boss.center(new THREE.Vector3());
      this.vfx.burst(p, new THREE.Color(1, 0.8, 0.4), 80, 12, 1.3, 1.1, 4); this.vfx.ring(new THREE.Vector3(p.x, 0.1, p.z), new THREE.Color(1, 0.7, 0.3), 9, 0.9);
      this.hud.banner('BOSS BỊ HẠ!', `Boss #${this.bossState?.n ?? ''} đã gục`);
      this.boss.die(() => {
        this.dying = false;
        if (this.spawnQueue) { const b = this.spawnQueue; this.spawnQueue = null; this.showBoss(b, true); }
      });
    }
  }
  private showBoss(b: BossState, spawnFx: boolean) {
    this.boss.build(b.n, b.elite); this.bossState = b; this.shown = b; this.hud.setBoss(b, true);
    this.env.setTheme(bossDef(b.n).theme, !spawnFx);
    if (spawnFx) { const col = new THREE.Color(ELEMENT_COLORS[bossDef(b.n).el]); this.vfx.ring(new THREE.Vector3(0, 0.1, BOSS_Z), col, 8, 1.0); this.vfx.burst(new THREE.Vector3(0, 0.5, BOSS_Z), col, 50, 8, 1, 1, 1); this.shake(b.elite ? 1 : 0.5); }
  }

  // ---------------- áp dụng sự kiện ----------------
  setFilter(session: string) { this.filter = session; this.hud.setSessions(this.sessionList(), session); }
  private sessionList() { return [...this.sessions].map((id) => ({ id, label: 'Phiên ' + id })); }

  reset() {
    for (const c of [...this.creatures.values()]) this.removeCreature(c);
    this.slots.length = 0; this.later.length = 0; this.sessions.clear(); this.deathPending = false; this.dying = false; this.spawnQueue = null;
  }
  applySnapshot(ev: Extract<GameEvent, { t: 'snapshot' }>) {
    this.reset();
    for (const x of ev.xp) this.xp.set(x.key, x);
    this.started = ev.started; this.assign = { ...ev.assign };
    this.bossState = ev.boss; this.showBoss(ev.boss, false);
    for (const ci of ev.creatures as CreatureInfo[]) { const c = this.summon(ci, false, true); c.resting = ci.resting; c.frac = ci.frac; c.fainted = ci.fainted; }
    for (const s of ev.sessions) this.sessions.add(s);
    this.hud.setSessions(this.sessionList(), this.filter);
    this.onMeta('snapshot');
  }

  apply(evs: GameEvent[]) { for (const e of evs) this.applyOne(e); }
  private applyOne(e: GameEvent) {
    switch (e.t) {
      case 'snapshot': this.applySnapshot(e); break;
      case 'assign': {
        this.xp.set(e.key, e.info); this.assign[e.agent] = e.line;
        if (e.agent === 'main') { const c = this.creatures.get('main'); if (c && c.key !== e.key) this.retarget(c, e.key, e.info.stage); }
        this.hud.feed(e.auto ? `Agent mới: <b>${agentLabel(e.agent)}</b> nhận ${LINES[e.line].forms[0].name}` : `<b>${agentLabel(e.agent)}</b> đổi sang ${LINES[e.line].forms[0].name} (${e.info.max ? 'MAX' : 'Lv ' + e.info.level})`, 'evo', LINES[e.line].color);
        this.onMeta('assign'); break;
      }
      case 'summon': {
        const c = this.summon(e, e.resumed);
        this.hud.feed(`${e.resumed ? 'Quay lại' : 'Triệu hồi'}: <b>${entryOf(e.key).label}</b> (${this.formOf(c).name})`, '', entryOf(e.key).color);
        this.hud.setSessions(this.sessionList(), this.filter); break;
      }
      case 'leave': { const c = this.creatures.get(e.id); if (c) { c.leavePending = true; if (this.visibleOf(c)) this.vfx.burst(c.group.position.clone().setY(1.5), new THREE.Color(entryOf(c.key).color), 25, 5, 0.8, 0.6, 0); } break; }
      case 'rest': { const c = this.creatures.get(e.id); if (c) c.resting = true; break; }
      case 'cast': {
        const c = this.creatures.get(e.id) ?? this.summon({ id: e.id, key: e.key, session: e.id.split(':')[0], main: e.id === 'main' }, false);
        c.resting = false; c.lastActive = this.time;
        if (c.slot < 0 && !this.assignSlot(c)) break;
        if (!this.visibleOf(c) || !this.boss.alive) break;
        const rec: CastRec = { started: this.time, fired: false };
        c.casts.push(rec); this.castFx(c, e.tier, rec); break;
      }
      case 'damage': {
        let c = this.creatures.get(e.id);
        if (!c) c = this.summon({ id: e.id, key: e.key, session: e.session, main: e.id === 'main' }, false);
        c.lastActive = this.time; c.resting = false;
        if (c.slot < 0) this.assignSlot(c);
        if (!this.visibleOf(c) || !this.boss.alive) { // ẩn / boss đang chuyển: cập nhật HP ngay
          if (this.bossState) { this.bossState = { ...this.bossState, hp: e.hpAfter }; if (!this.dying) this.hud.setBoss(this.bossState); }
          c.tokens += e.tokens; break;
        }
        const free = c.casts.find((r) => !r.dmg && !r.fired);
        if (free) free.dmg = e;
        else { const rec: CastRec = { started: this.time, fired: false, dmg: e }; c.casts.push(rec); this.castFx(c, e.kind === 'hit' ? 1 : 3, rec); }
        break;
      }
      case 'miss': {
        const c = this.creatures.get(e.id); if (!c || !this.visibleOf(c)) break;
        c.hurt = 0.7; c.lastActive = this.time;
        this.floater(c.group.position.clone().setY(3), 'Trượt!', 'miss', '#ff9aa0');
        this.boss.faceToward(c.home); this.boss.play('Attack', 0.7);
        this.later.push({ at: this.time + 0.3, fn: () => { this.vfx.burst(c.group.position.clone().setY(1.2), new THREE.Color(1, 0.3, 0.3), 24, 6, 0.9, 0.5, 2); this.vfx.ring(new THREE.Vector3(c.home.x, 0.1, c.home.z), new THREE.Color(1, 0.3, 0.3), 3, 0.5); c.hurt = 0.6; this.shake(0.5); } });
        this.hud.feed(`<b>${entryOf(c.key).label}</b> đánh trượt, boss phản công!`, 'bad', entryOf(c.key).color); break;
      }
      case 'stun': {
        for (const c of this.creatures.values()) if (c.main || c.session === e.session) c.stun = 2.6;
        this.hud.feed('Lỗi API: cả đội bị choáng!', 'bad'); break;
      }
      case 'xp': this.xp.set(e.info.key, e.info); for (const c of this.creatures.values()) if (c.key === e.info.key && !c.evo) c.stage = e.info.stage; break;
      case 'levelup': {
        for (const c of this.creatures.values()) if (c.key === e.key) {
          c.lvFlash = 1.2;
          if (e.stageTo > e.stageFrom) { c.evo = { t: 0, from: e.stageFrom, to: e.stageTo }; c.stage = e.stageFrom; }
          else this.floater(c.group.position.clone().setY(3.6), `Lv ${e.level}!`, 'skill', '#ffe45c');
        }
        const f = entryOf(e.key).forms;
        this.hud.feed(e.stageTo > e.stageFrom ? `${f[e.stageFrom].name} tiến hóa thành <b>${f[e.stageTo].name}</b>! (Lv ${e.level})` : `${entryOf(e.key).label} lên Lv ${e.level}`, 'evo', entryOf(e.key).color); break;
      }
      case 'prompt': if (this.bossState) { this.bossState = { ...this.bossState, promptsOnBoss: e.boss.promptsOnBoss, armorCracked: e.boss.armorCracked }; if (!this.dying) this.hud.setBoss(this.bossState); }
        if (e.boss.armorCracked && this.shown && !this.shown.armorCracked) { this.hud.banner('GIÁP NỨT!', 'Sát thương x2'); this.boss.hit(2); }
        this.shown = this.bossState; break;
      case 'bossAttack': this.bossAttackFx(e); break;
      case 'stored': { const c = this.creatures.get(e.id); if (c && this.visibleOf(c)) { this.floater(c.group.position.clone().setY(3.6), `+${Math.round(e.amount).toLocaleString('vi-VN')} cất lại`, 'miss', '#a8b0d8'); c.tokens += e.tokens; } break; }
      case 'revive': {
        const c = this.creatures.get(e.id); if (!c) break;
        c.fainted = false; c.frac = e.frac; c.reviveFx = 1.2; c.resting = false; c.lvFlash = 1.2;
        if (this.visibleOf(c)) { const col = new THREE.Color(1, 0.9, 0.5); this.vfx.ring(new THREE.Vector3(c.home.x, 0.1, c.home.z), col, 3.5, 0.9); this.vfx.burst(c.group.position.clone().setY(0.5), col, 40, 6, 0.9, 0.9, -2); this.floater(c.group.position.clone().setY(3.8), 'Hồi sinh! 50% HP', 'skill', '#ffe08a'); }
        this.hud.feed(`<b>${entryOf(c.key).label}</b> hồi sinh (50% HP)`, 'evo', entryOf(c.key).color); break;
      }
      case 'heal': {
        for (const h of e.list) { const c = this.creatures.get(h.id); if (!c) continue; const gain = h.frac - c.frac; c.frac = h.frac; if (gain > 0.001 && this.visibleOf(c)) { this.floater(c.group.position.clone().setY(3.3), `+${Math.round(gain * 100)}% HP`, 'miss', '#8dffa8'); this.vfx.burst(c.group.position.clone().setY(0.4), new THREE.Color(0.4, 1, 0.55), 10, 3, 0.7, 0.8, -1.5); } }
        if (e.reason === 'kill') this.hud.feed('Hạ boss: cả đội hồi 30% HP', 'evo'); break;
      }
      case 'wipe': {
        if (this.bossState) { this.bossState = { ...this.bossState, hp: e.bossHp }; if (!this.dying) this.hud.setBoss(this.bossState); }
        this.hud.banner('CẢ ĐỘI GỤC!', 'Boss hồi 15% máu · cả đội hồi sinh 50% HP');
        this.hud.feed('Cả đội gục! Boss hồi 15%, mọi người hồi sinh.', 'bad');
        const col = new THREE.Color(0.4, 1, 0.5); this.vfx.ring(new THREE.Vector3(0, 0.1, 0), col, 9, 1.0); this.vfx.burst(this.boss.center(new THREE.Vector3()), col, 40, 7, 1, 1, -1); break;
      }
      case 'bossDead': this.deathPending = true; this.hud.feed(`<b>Boss #${e.n} bị hạ!</b>`, 'kill'); break;
      case 'bossSpawn': if (this.dying || this.deathPending) this.spawnQueue = e.boss; else this.showBoss(e.boss, true);
        this.hud.feed(`Boss #${e.boss.n} xuất hiện${e.boss.elite ? ' (ELITE)' : ''}: ${bossName(e.boss.n)}`, 'bad'); break;
    }
  }


  // ---------------- boss tấn công ----------------
  private hpText(c: Creature) { return maxHpForCreature(c.key, this.xp.get(c.key)?.level ?? 1); }
  private bossAttackFx(e: Extract<GameEvent, { t: 'bossAttack' }>) {
    const def = bossDef(this.bossState?.n ?? 1); const col = new THREE.Color(ELEMENT_COLORS[def.el]);
    const red = new THREE.Color(1, 0.3, 0.25);
    const first = e.hits.map((h) => this.creatures.get(h.id)).find((c) => c && this.visibleOf(c));
    const bossUp = this.boss.alive && !!first;
    const anim = e.elite ? 'Charge' : e.counter ? 'Attack' : 'Shoot';
    if (bossUp) { this.boss.faceToward(first!.home); this.boss.play(anim, 0.9); }
    const delay = bossUp ? this.boss.hitTime(anim) : 0;
    if (e.elite && bossUp) this.hud.banner('ĐÒN DIỆN RỘNG!', 'Boss elite đánh cả đội (60% mỗi người)');
    const applyAll = () => {
      for (const h of e.hits) {
        const c = this.creatures.get(h.id); if (!c) continue;
        const maxHp = this.hpText(c); const lost = Math.max(1, Math.round(h.lossFrac * maxHp));
        c.frac = h.frac; c.fainted = h.fainted; c.hurt = 0.7; c.lastActive = this.time;
        if (this.visibleOf(c)) {
          this.vfx.burst(c.group.position.clone().setY(1.2), red, 22, 6, 0.9, 0.5, 2);
          this.floater(c.group.position.clone().setY(3.2), `-${lost} HP`, 'dmg', '#ff7a7a');
          if (h.fainted) { this.floater(c.group.position.clone().setY(4), 'GỤC!', 'dmg crit', '#ff9a9a'); this.vfx.ring(new THREE.Vector3(c.home.x, 0.1, c.home.z), red, 3, 0.7); }
        }
        this.hud.feed(`Boss ${e.counter ? 'phản công' : e.elite ? 'quét cả đội' : 'tấn công'}: <b>${entryOf(c.key).label}</b> -${lost} HP${h.fainted ? ' · GỤC' : ''}`, h.fainted ? 'bad' : '', entryOf(c.key).color);
      }
    };
    if (!bossUp) { applyAll(); return; }
    this.later.push({ at: this.time + delay, fn: () => {
      const from = this.boss.center(new THREE.Vector3());
      const big = this.boss.elite ? 2.2 : 1.6, rich = this.boss.elite ? 2.4 : 1.6;
      if (e.elite) this.vfx.cast({ kind: 'nova', from: new THREE.Vector3(0, 1, 0), to: new THREE.Vector3(0, 1, 0), color: col, rich, big: 3, onImpact: () => { applyAll(); this.shake(1.2); }, el: def.el, shake: (a) => this.shake(a) });
      else this.vfx.cast({ kind: 'projectile', from, to: first!.group.position.clone().setY(1.3), color: col, rich, big, onImpact: () => { applyAll(); this.shake(0.5); }, el: def.el, shake: (a) => this.shake(a) });
    } });
  }

  // ---------------- HUD / floater ----------------
  private refreshCards() {
    const list: CardData[] = [];
    const ordered = [...this.creatures.values()].filter((c) => this.visibleOf(c)).sort((a, b) => (a.main ? -1 : b.main ? 1 : a.slot - b.slot));
    this.tAutoZoom = this.autoZoomFor(ordered.length); this.tEnvScale = this.envScaleFor(ordered.length); this.crowd = ordered.length > 20 ? 0.4 : ordered.length > 8 ? 0.7 : 1; this.vfx.maxScale = this.baseParticles * this.crowd;
    const perKey = new Map<string, number>(); for (const c of ordered) if (!c.main) perKey.set(c.key, (perKey.get(c.key) ?? 0) + 1);
    for (const c of ordered) {
      const x = this.xp.get(c.key);
      const lvTxt = x ? (x.max ? 'MAX' : 'Lv ' + x.level) : 'Lv 1';
      const ratio = x ? (x.max || x.nextXp === null ? 1 : (x.xp - x.levelStartXp) / Math.max(1e-9, x.nextXp - x.levelStartXp)) : 0;
      const label = entryOf(c.key).label + (!c.main && (c.ord > 1 || (perKey.get(c.key) ?? 0) > 1) ? ' #' + c.ord : '');
      list.push({
        id: c.id, color: entryOf(c.key).color, name: this.formOf(c).name, role: label, level: lvTxt, xpRatio: Math.max(0, Math.min(1, ratio)),
        xpText: x ? (x.max ? 'MAX' : `${Math.floor(x.xp)}/${x.nextXp}`) : '0', tokens: c.tokens, mana: c.mana, rest: c.resting, session: c.session,
        dex: this.formOf(c).dex, hpFrac: c.frac, hpText: `${c.frac > 0 ? Math.max(1, Math.round(c.frac * this.hpText(c))) : 0}/${this.hpText(c)}`, fainted: c.fainted,
      });
    }
    this.hud.setCards(list);
    const tw = document.getElementById('teamWrap'); if (tw) this.hudBottom = Math.max(0.05, Math.min(0.3, tw.offsetHeight / window.innerHeight));
  }
  private floater(world: THREE.Vector3, html: string, cls: string, color: string) {
    const v = world.clone().project(this.camera);
    if (v.z > 1) return;
    const el = document.createElement('div'); el.className = 'floater ' + cls; el.innerHTML = html; el.style.color = color;
    el.style.left = ((v.x * 0.5 + 0.5) * window.innerWidth) + 'px'; el.style.top = ((-v.y * 0.5 + 0.5) * window.innerHeight) + 'px';
    this.floaters.appendChild(el); setTimeout(() => el.remove(), 1500);
    while (this.floaters.children.length > 40) this.floaters.firstElementChild!.remove();
  }

  // test hooks
  debug() { return { creatures: [...this.creatures.values()].map((c) => ({ id: c.id, key: c.key, slot: c.slot, stage: c.stage })), boss: this.bossState, PX, xpL: XP.levelCap }; }
}
const easeOutBack = (x: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
