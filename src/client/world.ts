// Cảnh 3D: đấu trường, camera quỹ đạo, sinh vật sprite, boss, VFX, áp dụng GameEvent.
import * as THREE from 'three';
import { BOSS_CYCLE, ELEMENT_COLORS, FIELD, PERF, PIXEL, QUALITY, QUALITY_DEFAULT, LINES, agentLabel, entryOf, SERVER, XP, type QualityId } from '../shared/config';
import { maxHpForCreature } from '../shared/rules';
import type { BossState, CreatureInfo, GameEvent, XpInfo } from '../shared/types';
import { BOSS_Z, BossActor, bossDef, bossName, densestCentroid } from './boss';
import { Environment } from './env';
import { Post } from './post';
import { paintBall, paintShadow } from './pixel';
import { Hud, type CardData } from './hud';
import { esc } from './esc';
import { typeIconURL, unitFor } from './pxui';
import { HpBarView } from './hpbar';
import { DEATH, DRIP, REPLAY } from '../shared/config';
import { PX, SpriteActor, SpriteLib } from './sprites';
import { Vfx } from './vfx';
import { fmtN, sessionLabel, setSourceInfo, t } from './i18n';
import { sfxForElement, type AudioEngine, type SfxId } from './audio';

// Đội hình: các hàng cung tròn quanh phía người xem, hàng trong gần boss nhất. Không giới hạn số lượng (hàng xa dần, so le nhau).
const ROW_R0 = 10.4, ROW_DR = 4.6, SPACING = 6.2, MAX_SPAN = Math.PI * 0.98, MAX_ROW_R = 16.6;
/** Các hàng cung theo hệ số phóng đấu trường E (E lớn khi đông: sàn rộng ra, hàng xa nhau hơn, sức chứa mỗi hàng tăng). */
function rowsFor(E: number): { r: number; cap: number }[] {
  const rows: { r: number; cap: number }[] = [];
  for (let r = ROW_R0 * E; rows.length < 40; r += ROW_DR * Math.max(1, E * 0.85)) rows.push({ r, cap: Math.floor((MAX_SPAN * Math.min(r, MAX_ROW_R * E + 3)) / SPACING) + 1 });
  return rows;
}
const centerOut = (k: number) => (k === 0 ? 0 : k % 2 ? (k + 1) / 2 : -k / 2); // 0, 1, -1, 2, -2 ...
const ZOOMS = [1, 1.5, 2];
/** Tâm cung đội hình: hướng từ boss tới camera mặc định (yaw 40 độ), nên trên màn hình đội hình đối xứng quanh boss. */
const ARC_CENTER = Math.PI / 2 - (40 * Math.PI) / 180;
const SPRITE_K = 1.25; // sprite lớn hơn 25%
const ANIMS = ['Idle', 'Walk', 'Attack', 'Charge', 'Shoot', 'Hurt', 'Sleep'];

interface CastRec { dmg?: Extract<GameEvent, { t: 'damage' }>; started: number; fired: boolean }
interface Creature {
  id: string; key: string; session: string; main: boolean;
  group: THREE.Group; actor: SpriteActor; shadow: THREE.Mesh; ring: THREE.Mesh;
  slot: number; ord: number; home: THREE.Vector3; offset: THREE.Vector3; facing: THREE.Vector3;
  stage: number; appear: number; leaving: number; resting: boolean;
  lastActive: number; hurt: number; stun: number; cast: number; castAnim: string; dashT: number; dashDur: number; dashDist: number;
  evo: { t: number; from: number; to: number } | null;
  casts: CastRec[]; tokens: number; mana: number; lvFlash: number; downUntil: number; combo: { n: number; at: number }; skillAt: number; skillName: string;
  plate: HTMLElement; headY: number; hitAt: number; healFlash: number; pl: Record<string, string>; hp: HpBarView; plateW: number; hpSnap: boolean; invuln: number;
  pending: boolean; agent: string; ball: THREE.Mesh; phase: number; hopT: number; nextHop: number; zNext: number; wobbleT: number; nextWobble: number;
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
  started = true; assign: Record<string, string> = Object.create(null); onMeta: (kind: 'snapshot' | 'assign') => void = () => {};
  private creatures = new Map<string, Creature>();
  private slots: (string | null)[] = [];
  private baseParticles = 1; private crowd = 1; private rows = rowsFor(1); private envScale = 1; private tEnvScale = 1; private limTop = 0; private limBot = 1e9; private fitMul = 1; private fitShift = 0; private fitInit = false; private autoZoom = 1; private tAutoZoom = 1;
  private barMats = { bg: new THREE.MeshBasicMaterial({ color: 0x0a0c1c, depthTest: true, transparent: true }), inn: new THREE.MeshBasicMaterial({ color: 0x2a2f55, depthTest: true, transparent: true }), grn: new THREE.MeshBasicMaterial({ color: 0x59d36b, depthTest: true, transparent: true }), yel: new THREE.MeshBasicMaterial({ color: 0xffcf5c, depthTest: true, transparent: true }), red: new THREE.MeshBasicMaterial({ color: 0xff5a5f, depthTest: true, transparent: true }), gry: new THREE.MeshBasicMaterial({ color: 0x555566, depthTest: true, transparent: true }) };
  private ballGeo = new THREE.PlaneGeometry(16, 16).translate(0, 8, 0); private ballMat = new THREE.MeshBasicMaterial({ map: paintBall().texture(), alphaTest: 0.5, side: THREE.DoubleSide });
  private tickMats = new Map<string, THREE.MeshBasicMaterial>(); private ringMats = new Map<string, THREE.MeshBasicMaterial>();
  private barGeo = new THREE.PlaneGeometry(1, 1); private barGeoL = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0); private ringGeo = new THREE.RingGeometry(1.25, 1.45, 4, 1, Math.PI / 4);
  xp = new Map<string, XpInfo>();
  bossState: BossState | null = null;
  private filter = '';
  private sessions = new Set<string>();
  audio: AudioEngine | null = null; private lastEvt = 0; private modeT = 0; private sessT = 0;
  /** Đang chiếu lại phần việc lúc vắng mặt: rút ngắn cảnh boss chết, giảm số âm thanh. */
  replaying = false; private askAfter: string[] | null = null; private sfxAt = 0; onReplayAsk: (agents: string[]) => void = () => {};
  private sfx(id: SfxId) { if (this.replaying) { const t = performance.now(); if (t - this.sfxAt < 1000 / REPLAY.sfxPerSec && id !== 'bossDefeat' && id !== 'levelup') return; this.sfxAt = t; } this.audio?.sfxPlay(id); }
  private floaters: HTMLElement; private plates: HTMLElement; private mouse = { x: -999, y: -999 };
  private later: { at: number; fn: () => void; tag?: string }[] = [];
  private time = 0;
  private deathPending = false; private dying = false;
  /** Số boss đang đứng trên sân; sự kiện của boss kế phải đợi ở hàng chờ cho tới khi nó xuất hiện. */
  private curN = 0; private held: GameEvent[] = []; private deathAt = 0; private dyingAt = 0; private deathToken = 0;
  private epoch = 0;
  private atkPending: { id: number; silent: () => void }[] = []; private atkSeq = 0;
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
    this.floaters = document.getElementById('floaters')!; this.plates = document.getElementById('plates')!;
    window.addEventListener('pointermove', (e) => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; });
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
    this.hud.setQuality(q, auto); this.onQuality(q, auto);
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
    this.vfx.setPPU(1 / PX); this.hud.setUnit(unitFor(w, h));
  }
  /** Khung ortho: 1 pixel nội bộ = PX đơn vị thế giới (chia zoom). fitShift (hàng pixel) và fitMul được tính ở updateFit để cả boss lẫn đội nằm giữa hộp boss và thẻ đội. */
  private fitCamera() {
    const z = this.zoom * this.autoZoom * this.fitMul, hh = (this.rtH * PX) / 2 / z, hw = (this.rtW * PX) / 2 / z, off = (Math.round(this.fitShift) * PX) / z;
    Object.assign(this.camera, { left: -hw, right: hw, top: hh - off, bottom: -hh - off }); this.camera.updateProjectionMatrix();
  }
  /** Đặt khung nhìn thẳng đứng: đỉnh boss ngay dưới hộp boss, chân hàng đội gần nhất ngay trên thẻ đội. Chỉ thu nhỏ khi thiếu chỗ. */
  private updateFit(k: number) {
    const v = new THREE.Vector3(); const cy = (x: number, y: number, z: number) => v.set(x, y, z).applyMatrix4(this.camera.matrixWorldInverse).y;
    const yF = 1 / Math.cos(this.elev);
    const top = cy(0, (this.boss.ready ? this.boss.height : 9) * yF, BOSS_Z);
    let bot = Infinity; for (const c of this.creatures.values()) if (c.slot >= 0 && c.leaving <= 0) bot = Math.min(bot, cy(c.home.x, 0, c.home.z));
    if (!isFinite(bot)) bot = cy(0, 0, ROW_R0 * this.envScale);
    bot -= 1.2; // bóng + chân
    const N = this.N, Rt = (this.limTop + 6) / N, Rb = Math.min(this.rtH, (this.limBot - 4) / N);
    const base = this.zoom * this.autoZoom; if (Rb - Rt < 20 || top <= bot) return;
    const zFit = ((Rb - Rt) / (top - bot)) * PX;
    const wantMul = this.tZoom <= 1.001 ? Math.min(1, zFit / base) : 1;
    const s = (base * wantMul) / PX; // hàng pixel / đơn vị thế giới
    const span = (top - bot) * s, room = Rb - Rt;
    const wantShift = this.rtH / 2 - top * s - (Rt + Math.max(0, (room - span) * 0.5));
    if (!this.fitInit) { this.fitInit = true; this.fitMul = wantMul; this.fitShift = wantShift; return; }
    this.fitMul += (wantMul - this.fitMul) * k; this.fitShift += (wantShift - this.fitShift) * k;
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
    const ce = Math.cos(this.elev), D = 60;
    this.shakeAmp = Math.max(0, this.shakeAmp - dt * 3);
    const sx = this.shakeAmp > 0.02 ? Math.round((Math.floor(this.time * 45) % 2 ? 1 : -1) * this.shakeAmp * 3) * PX : 0;
    const sy = this.shakeAmp > 0.02 ? Math.round((Math.floor(this.time * 37) % 2 ? 1 : -1) * this.shakeAmp * 2) * PX : 0;
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    this.camera.position.set(Math.sin(this.yaw) * ce * D + rx * sx, 1.8 + Math.sin(this.elev) * D + sy, Math.cos(this.yaw) * ce * D + rz * sx);
    this.camera.lookAt(rx * sx, 1.8 + sy, rz * sx); this.camera.updateMatrixWorld();
    if (this.shakeAmp < 0.02) this.updateFit(k);
    this.fitCamera();
    // lịch hẹn
    if (this.later.length) { const due = this.later.filter((x) => x.at <= this.time); if (due.length) { this.later = this.later.filter((x) => x.at > this.time); due.sort((a, b) => a.at - b.at); for (const x of due) x.fn(); } }
    this.env.update(dt, this.yaw, this.elev, this.rtH);
    // boss
    this.aimBoss();
    this.boss.update(dt, this.yaw, this.elev);
    this.bossShadow.visible = this.boss.group.visible && this.boss.ready; this.bossShadow.position.set(this.boss.group.position.x, 0.04, this.boss.group.position.z);
    this.bossShadow.scale.setScalar(Math.max(1, this.boss.height * 0.32));
    this.checkBossDeath();
    // sinh vật
    const vx = Math.sin(this.yaw), vz = Math.cos(this.yaw); // hướng ngang từ cảnh tới camera
    for (const c of this.creatures.values()) this.updateCreature(c, dt, vx, vz);
    HpBarView.tickAll(); this.updatePlates(dt);
    this.sessT -= dt; if (this.sessT <= 0) { this.sessT = 1; this.pushSessions(); } // chấm hoạt động / số sinh vật cập nhật trực tiếp
    this.modeT -= dt; if (this.modeT <= 0 && this.audio) { this.modeT = 0.5; this.audio.setMode(this.bossState?.elite ? 'elite' : this.time - this.lastEvt > 25 ? 'calm' : 'battle'); }
    this.vfx.update(dt); this.post.amt = 0.55 * Math.max(0.25, Math.min(1, 1.15 - this.vfx.density / 500)); // nhiều hạt chồng nhau: giảm bloom để không cháy trắng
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
    const a = ARC_CENTER + off * step; return out.set(Math.cos(a) * R, 0, Math.sin(a) * R);
  }
  /** Zoom tự động: nhiều sinh vật thì camera lùi ra để thấy hết. */
  private autoZoomFor(n: number) { return n <= 8 ? 1 : n <= 16 ? 0.92 : n <= 28 ? 0.78 : 0.62; }
  private envScaleFor(n: number) { return n <= 8 ? 1 : n <= 16 ? 1.3 : n <= 28 ? 1.55 : 1.8; }
  /** Hướng boss nhìn: main còn sống thì về main; main gục thì về trọng tâm nhóm đông nhất; không ai sống thì giữ hướng cũ. */
  private aimBoss() {
    const live = [...this.creatures.values()].filter((c) => c.slot >= 0 && !c.fainted && !c.pending);
    const main = live.find((c) => c.main);
    const p = main ? { x: main.home.x, z: main.home.z } : densestCentroid(live.map((c) => ({ x: c.home.x, z: c.home.z })));
    if (!p) { return; }
    const dx = p.x - this.boss.group.position.x, dz = p.z - BOSS_Z;
    if (Math.hypot(dx, dz) < 0.01) return;
    if (!this.boss.aim) this.boss.aim = new THREE.Vector3();
    this.boss.aim.set(dx, 0, dz).normalize();
  }
  private visibleOf(c: Creature) { return c.slot >= 0 && (c.main || !this.filter || c.session === this.filter); }
  private formOf(c: Creature, stage = c.stage) { return entryOf(c.key).forms[stage]; }

  private makeCreature(info: { id: string; key: string; session: string; main: boolean; pending?: boolean; agent?: string }): Creature {
    const pending = !!info.pending; const pk = pending ? '~pending' : info.key; const pcol = pending ? '#c8cce4' : entryOf(info.key).color;
    const group = new THREE.Group(); const actor = new SpriteActor(this.lib); group.add(actor.mesh);
    const ball = new THREE.Mesh(this.ballGeo, this.ballMat); ball.frustumCulled = false; ball.visible = false; group.add(ball);
    const shadow = this.blob(1.6); this.scene.add(shadow);
    let rm = this.ringMats.get(pk); if (!rm) { rm = new THREE.MeshBasicMaterial({ color: pcol, transparent: true, opacity: 0.6, side: THREE.DoubleSide }); this.ringMats.set(pk, rm); }
    const ring = new THREE.Mesh(this.ringGeo, rm);
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; this.scene.add(ring);
    actor.setRim(new THREE.Color(pcol), 0.45); actor.phase = Math.random() * 10;
    this.scene.add(group);
    const bar = new THREE.Group();
    let tm = this.tickMats.get(pk); if (!tm) { tm = new THREE.MeshBasicMaterial({ color: new THREE.Color(pcol).getHex(), depthTest: true, transparent: true }); this.tickMats.set(pk, tm); }
    const mk = (mat: THREE.Material, z: number, anchored = false) => { const m = new THREE.Mesh(anchored ? this.barGeoL : this.barGeo, mat); m.renderOrder = 20 + z; m.userData.z = z * 0.03; bar.add(m); return m; };
    const barBg = mk(this.barMats.bg, 0), barIn = mk(this.barMats.inn, 1), barFg = mk(this.barMats.grn, 2, true), barTick = mk(tm, 3);
    group.add(bar);
    const stage = this.xp.get(info.key)?.stage ?? 0;
    const c: Creature = {
      ...info, group, actor, shadow, ring, slot: -1, ord: 1, home: new THREE.Vector3(), offset: new THREE.Vector3(), facing: new THREE.Vector3(0, 0, -1),
      plate: undefined as unknown as HTMLElement, headY: 4, hitAt: -99, healFlash: 0, pl: {}, hp: undefined as unknown as HpBarView, plateW: 40, hpSnap: false, invuln: 0,
      pending, agent: info.agent ?? '', ball, phase: Math.random() * 10, hopT: -1, nextHop: this.time + 1.5 + Math.random() * 6, zNext: this.time + 2 + Math.random() * 3, wobbleT: -1, nextWobble: this.time + 1 + Math.random() * 2,
      downUntil: 0, combo: { n: 0, at: -99 }, skillAt: -9, skillName: '',
      stage, appear: 0, leaving: 0, resting: false, lastActive: this.time, hurt: 0, stun: 0, cast: 0, castAnim: 'Shoot', dashT: -1, dashDur: 0, dashDist: 0, evo: null,
      casts: [], tokens: 0, mana: 0, lvFlash: 0, frac: 1, fainted: false, bar, barFg, barBg, barIn, barTick, leavePending: false, reviveFx: 0,
    };
    actor.dex = entryOf(info.key).forms[stage].dex; this.lib.preload(actor.dex, ANIMS);
    c.plate = this.makePlate(); c.hp = new HpBarView(c.plate.querySelector('.pl-tr') as HTMLElement, () => Math.max(1, c.plateW));
    return c;
  }
  private assignSlot(c: Creature): boolean {
    let s = this.slots.indexOf(null); if (s < 0) { s = this.slots.length; this.slots.push(null); }
    this.slots[s] = c.id; c.slot = s; this.slotPos(s, c.home); return true;
  }
  private summon(info: { id: string; key: string; session: string; main: boolean; frac?: number; fainted?: boolean; pending?: boolean; agent?: string }, resumed: boolean, instant = false) {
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
    this.floater(c.home.clone().setY(3.2), t('fl.summon'), 'skill', entryOf(c.key).color);
  }
  private makePlate(): HTMLElement {
    const p = document.createElement('div'); p.className = 'plate';
    p.innerHTML = '<div class="pl-nm"><span class="pl-n"></span><b class="pl-lv"></b></div><div class="pl-bar"><i class="pl-cap"><img alt=""></i><span class="pl-tr"></span></div><b class="pl-cd"></b>'; this.plates.appendChild(p); return p;
  }
  private removeCreature(c: Creature) {
    c.plate.remove();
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
    // rời sân vẫn được xử lý khi bị bộ lọc phiên ẩn, nếu không con vật ẩn sẽ ở lại mãi
    if (c.leavePending && (!vis || (c.casts.length === 0 && c.cast <= 0))) { c.leavePending = false; c.leaving = vis ? 1 : 0.0001; }
    if (c.leaving > 0) { c.leaving -= dt * (vis ? 2 : 1000); if (c.leaving <= 0) { this.removeCreature(c); return; } }
    if (!vis) return;
    c.appear = Math.min(1, c.appear + dt * 2.2);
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
    c.facing.set(-c.home.x, 0, BOSS_Z - c.home.z).normalize(); // luôn nhìn về boss (vị trí cố định, không theo rung)
    c.group.position.copy(c.home).add(c.offset);
    c.group.rotation.y = this.yaw; // billboard yaw-only: luôn đứng thẳng
    const sc = Math.max(1, Math.round(FIELD.stageScale[c.stage] * SPRITE_K * 4) / 4) * (c.leaving > 0 ? Math.round(c.leaving * 4) / 4 : 1) * (0.2 + 0.8 * Math.round(easeOutBack(c.appear) * 8) / 8);
    c.actor.baseScale = sc; c.actor.yFix = 1 / Math.cos(this.elev);
    c.shadow.position.set(c.group.position.x, 0.04, c.group.position.z); c.shadow.scale.setScalar(sc * 0.9);
    c.ring.position.set(c.home.x, 0.05, c.home.z); c.ring.scale.setScalar(sc * 0.95);
    
    // thanh HP pixel ngay trên đầu sprite thấy được (đo bằng pixel nhìn thấy, không phải khung); có kiểm tra độ sâu nên sinh vật đứng trước che được thanh của con đứng sau
    const idle = this.lib.get(c.actor.dex, 'Idle'); const yF = 1 / Math.cos(this.elev);
    const BALL_K = 1;
    const topY = c.pending ? 16 * BALL_K * PX * yF * sc : idle ? (idle.ground - idle.top) * PX * sc * yF : 4;
    c.bar.position.set(0, topY + 3 * PX * yF, 0.6);
    const W = (this.crowd < 0.5 ? 18 : this.crowd < 1 ? 22 : 26) * PX, Hh = 5 * PX * yF; // đông thì thanh hẹp hơn để không chồng lên hàng xóm
    c.barBg.scale.set(W, Hh, 1); c.barBg.position.set(0, 0, 0); c.barIn.scale.set(W - 2 * PX, Hh - 2 * PX * yF, 1); c.barIn.position.z = c.barIn.userData.z;
    c.barFg.scale.set(Math.max(0.0001, Math.round(c.frac * 24) / 24) * (W - 2 * PX), Hh - 2 * PX * yF, 1); c.barFg.position.set(-(W - 2 * PX) / 2, 0, c.barFg.userData.z);
    c.barTick.scale.set(3 * PX, Hh + 2 * PX * yF, 1); c.barTick.position.set(-W / 2 - 3 * PX, 0, c.barTick.userData.z);
    c.barFg.material = c.fainted ? this.barMats.gry : c.frac > 0.5 ? this.barMats.grn : c.frac > 0.25 ? this.barMats.yel : this.barMats.red;
    c.bar.visible = false; // thanh HP vẽ bằng DOM (updatePlates)
    c.reviveFx = Math.max(0, c.reviveFx - dt);
    // chọn anim. Không dùng sheet Sleep (chỉ có 1 hướng, luôn quay mặt ra người xem): ngủ = Idle chậm, đúng hướng nhìn boss, xám, nhún nhẹ
    const a = c.actor;
    if (c.evo) this.updateEvo(c, dt);
    else if (c.fainted) a.setTint(0x5a5f78, 0.55);
    else a.setTint(c.hurt > 0 ? 0xff6a6a : 0xffffff, c.hurt > 0 ? Math.min(0.55, c.hurt * 1.5) : 0);
    if (c.fainted) a.play('Idle', true);
    else if (c.stun > 0) a.play('Hurt', true);
    else if (c.hurt > 0.0 && c.cast <= 0) a.play('Hurt', false);
    else if (c.cast > 0) a.play(c.castAnim, false);
    else a.play('Idle', true);
    a.speed = c.fainted ? 0.3 : (c.resting ? 0.7 : 1);
    if (c.stun > 0 && Math.random() < dt * 14) { // sao quay đầu khi choáng
      const p = new THREE.Vector3(c.group.position.x + Math.cos(this.time * 6) * 0.9, 3.6 * sc, c.group.position.z + Math.sin(this.time * 6) * 0.9);
      this.vfx.emit(p, new THREE.Vector3(), new THREE.Color(1, 0.9, 0.3), 0.7, 0, 0.35);
    }
    // chuyển động nghỉ: luôn có, không phụ thuộc server. Nhún pixel theo bước khi Idle ít khung, thỉnh thoảng nhảy nhỏ, ngủ thì thở chậm kèm "z".
    const calm = !c.evo && c.cast <= 0 && c.hurt <= 0 && c.stun <= 0 && c.dashT < 0;
    let lift = 0;
    if (calm && !c.fainted) {
      if (c.pending || (a.frames > 0 && a.frames < 6)) lift += Math.round(1 + Math.sin(this.time * 2.2 + c.phase));
      if (c.hopT < 0 && this.time >= c.nextHop) c.hopT = 0;
      if (c.hopT >= 0) { c.hopT += dt; const k = c.hopT / 0.42; if (k >= 1) { c.hopT = -1; c.nextHop = this.time + (c.pending ? 2.5 : 4) + Math.random() * 7; } else lift += Math.round(5 * 4 * k * (1 - k)); }
    } else if (c.fainted && !c.evo) {
      lift = Math.round(0.5 + 0.5 * Math.sin(this.time * 1.2 + c.phase)) - 1;
      if (this.time >= c.zNext) { c.zNext = this.time + 2.4 + Math.random() * 1.6; this.floater(c.group.position.clone().setY(3.4 * sc), 'z', 'miss', '#a8b0d8'); }
    }
    a.lift = lift; c.headY = topY + lift * PX * sc * yF;
    if (c.pending) { // viên nang: lắc trái phải theo bước pixel thỉnh thoảng
      a.mesh.visible = false;
      if (c.wobbleT < 0 && this.time >= c.nextWobble) c.wobbleT = 0;
      let wx = 0; if (c.wobbleT >= 0) { c.wobbleT += dt; if (c.wobbleT > 0.7) { c.wobbleT = -1; c.nextWobble = this.time + 1.6 + Math.random() * 2.4; } else wx = [-2, 0, 2, 0][Math.floor(c.wobbleT * 14) % 4]; }
      const bs = PX * BALL_K * sc;
      c.ball.visible = true; c.ball.scale.set(bs, bs * yF, 1); c.ball.position.set(wx * PX * BALL_K, lift * PX * BALL_K * yF, 0);
      return;
    }
    c.ball.visible = false;
    a.update(dt, this.rowFor(c, vx, vz));
  }

  /** Thanh HP kiểu hộp pixel ngay trên đỉnh đầu nhìn thấy: kích thước cố định theo pixel nguyên, không chồng nhau; đông thì chỉ còn thanh trơn (đủ hộp khi bị đánh gần đây hoặc rê chuột). */
  private nameW(font: string, text: string): number {
    const k = font + '|' + text; let w = this.textW.get(k);
    if (w === undefined) { this.mctx.font = font; w = Math.ceil(this.mctx.measureText(text).width); this.textW.set(k, w); }
    return w;
  }
  private textW = new Map<string, number>(); private mctx = document.createElement('canvas').getContext('2d')!;
  private updatePlates(dt: number) {
    const u = unitFor(window.innerWidth, window.innerHeight), N = this.N, W = window.innerWidth, H = window.innerHeight, yF = 1 / Math.cos(this.elev);
    const vis = [...this.creatures.values()].filter((c) => this.visibleOf(c) && c.leaving <= 0);
    const crowd = vis.length > 16, mid = vis.length > 8; const v = new THREE.Vector3(), now = performance.now() / 1000;
    const fpx = Math.max(11, Math.round(4 * u)), font = `${fpx}px VT323, "DejaVu Sans Mono", monospace`, lineH = Math.round(fpx * 1.05) + 1;
    const boxes: { c: Creature; x: number; y: number; w: number; h: number; tier: 'full' | 'bar' | 'mini'; bh: number; tw: number; nm: string; lv: string }[] = [];
    for (const c of this.creatures.values()) c.plate.style.display = 'none';
    for (const c of vis) {
      c.hp.set(c.frac, !c.hpSnap, c.fainted); c.hpSnap = false; c.healFlash = Math.max(0, c.healFlash - dt);
      v.set(c.group.position.x, c.headY + 1.2 * PX * yF, c.group.position.z).project(this.camera);
      const x = Math.round(((v.x * 0.5 + 0.5) * W) / N) * N, y = Math.round(((-v.y * 0.5 + 0.5) * H) / N) * N;
      const near = Math.abs(this.mouse.x - x) < 11 * u && Math.abs(this.mouse.y - y) < 8 * u;
      const tier = !mid ? 'full' : !crowd ? 'bar' : (this.time - c.hitAt < 2.5 || near) ? 'full' : 'mini';
      const big = c.main ? 1.2 : 1, bw = Math.round((tier === 'mini' ? 10 : tier === 'bar' ? 15 : 21.33) * u * big), bh = Math.max(8, Math.round((tier === 'mini' ? 2.8 : 3.4) * u * big));
      const xp = c.pending ? undefined : this.xp.get(c.key);
      const nm = c.pending ? '???' : this.formOf(c).name, lv = c.pending ? '' : xp ? (xp.max ? 'MAX' : 'Lv' + xp.level) : 'Lv1';
      const tw = this.nameW(font, nm + (lv ? ' ' + lv : ''));
      boxes.push({ c, x: x - Math.round(bw / 2), y, w: bw, h: bh, tier, bh, tw, nm, lv });
    }
    // thanh nằm ngay trên đầu con của nó; gần nhau thì thu hẹp bề rộng quanh tâm; tên chỉ hiện khi đủ chỗ
    for (const b of boxes) {
      const bc = b.x + b.w / 2; let half = b.w / 2;
      for (const o of boxes) { if (o === b || Math.abs(o.y - b.y) > 2 * (b.h + lineH) + u) continue; const d = Math.abs(o.x + o.w / 2 - bc); half = Math.min(half, Math.max(3 * u, (d - u) / 2)); }
      half = Math.max(3 * u, half); b.x = Math.round(bc - half); b.w = Math.round(half * 2);
    }
    // tên: ưu tiên main rồi từ trước ra sau; chỉ hiện khi khung chữ không đè thanh hay tên đã đặt
    const nameRects: { l: number; r: number; t: number; b: number }[] = [], shown = new Set<typeof boxes[number]>();
    const barR = (o: typeof boxes[number]) => ({ l: o.x, r: o.x + o.w, t: o.y - o.h - u, b: o.y - u });
    const hit = (a: { l: number; r: number; t: number; b: number }, o: typeof a) => a.l < o.r + u && o.l < a.r + u && a.t < o.b && o.t < a.b;
    for (const b of [...boxes].sort((p, q) => (q.c.main ? 1 : 0) - (p.c.main ? 1 : 0) || q.y - p.y)) {
      if (b.tier !== 'full') continue; const bc = b.x + b.w / 2, yb = b.y - u - b.h;
      const r = { l: bc - b.tw / 2 - 1, r: bc + b.tw / 2 + 1, t: yb - lineH, b: yb };
      if (boxes.some((o) => o !== b && hit(r, barR(o))) || nameRects.some((o) => hit(r, o))) continue;
      nameRects.push(r); shown.add(b);
    }
    for (const b of boxes) {
      const c = b.c, el = c.plate, st = el.style, pl = c.pl; const set = (k: string, val: string, fn: () => void) => { if (pl[k] !== val) { pl[k] = val; fn(); } };
      const showName = shown.has(b), nameH = showName ? lineH : 0;
      const pw = showName ? Math.max(b.w, b.tw + 2) : b.w, bc = b.x + b.w / 2, px = Math.round(bc - pw / 2), ph = b.h + nameH;
      el.style.display = 'block';
      st.left = px + 'px'; st.top = b.y - u - ph + 'px'; st.width = pw + 'px'; st.height = ph + 'px';
      st.setProperty('--bw', b.w + 'px'); st.setProperty('--bh', b.h + 'px'); st.setProperty('--lh', lineH + 'px'); st.setProperty('--fp', fpx + 'px');
      const el_ = c.pending ? 'normal' : entryOf(c.key).skills[1][c.stage].el, rem = c.fainted && c.downUntil > now ? Math.ceil(c.downUntil - now) : 0;
      const cls = ['plate', b.tier, showName ? 'nm' : '', c.main ? 'main' : '', c.pending ? 'pend' : '', c.fainted ? 'f' : '', now < c.invuln ? 'inv' : '', this.time - c.hitAt < 0.22 ? 'hit' : '', c.healFlash > 0 ? 'heal' : ''].filter(Boolean).join(' ');
      set('cls', cls, () => { el.className = cls; });
      set('el', el_, () => { st.setProperty('--ty', c.pending ? '#aab0cc' : ELEMENT_COLORS[el_]); (el.querySelector('.pl-cap img') as HTMLImageElement).src = typeIconURL(el_); });
      set('nm', b.nm + '|' + b.lv, () => { (el.querySelector('.pl-n') as HTMLElement).textContent = b.nm; (el.querySelector('.pl-lv') as HTMLElement).textContent = b.lv; });
      c.plateW = Math.max(1, b.w - 4);
      const cd = c.fainted ? 'Zz' + (rem ? ' ' + rem : '') : '';
      set('cd', cd, () => { (el.querySelector('.pl-cd') as HTMLElement).textContent = cd; });
    }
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
      this.hud.banner(t('bn.evolve'), `${entryOf(c.key).forms[e.from].name} → ${entryOf(c.key).forms[e.to].name}`);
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
    let tm = this.tickMats.get(key); if (!tm) { tm = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).getHex(), depthTest: true, transparent: true }); this.tickMats.set(key, tm); }
    c.barTick.material = tm; c.actor.setRim(new THREE.Color(col), 0.45);
    this.vfx.burst(c.group.position.clone().setY(1.5), new THREE.Color(col), 30, 6, 0.9, 0.7, 0);
  }
  private skillOf(c: Creature, tier: 1 | 2 | 3) { return c.pending ? { name: t('fl.bump'), el: 'normal' as const, vfx: 'projectile' as const } : entryOf(c.key).skills[tier][c.evo ? c.evo.to : c.stage]; }
  /** Con vừa gục: huỷ mọi đòn đang xếp hàng / đang bay của nó (HP boss mà server đã tính vẫn được áp, im lặng); hiện -XP và đếm ngược. */
  private onFaint(c: Creature, downMs: number, xpLoss: number, since = performance.now() / 1000) {
    const tag = 'c:' + c.id;
    this.later = this.later.filter((x) => x.tag !== tag); this.vfx.cancelTag(tag);
    for (const r of c.casts) if (r.dmg && !r.fired && r.dmg.kind !== 'laststand') this.silentDamage(r.dmg);
    c.casts = c.casts.filter((r) => r.dmg?.kind === 'laststand'); c.cast = 0; c.dashT = -1;
    if (downMs > 0) c.downUntil = since + downMs / 1000; // tính từ lúc sự kiện tới (đồng hồ thật, như server), không phải lúc hiệu ứng chạm
    if (xpLoss > 0 && this.visibleOf(c)) this.floater(c.group.position.clone().setY(4.6), `-${Math.round(xpLoss * 10) / 10} XP`, 'dmg crit', '#ffb0b0');
  }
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
    if (rec?.dmg?.kind !== 'drip') this.sfx(tier === 3 ? 'charge' : sfxForElement(sk.el));
    c.lastActive = this.time; c.resting = false;
    if (rec?.dmg?.kind !== 'drip' && (!this.replaying || this.time - c.skillAt > 0.8) && !(c.skillName === sk.name && this.time - c.skillAt < 1.5)) { c.skillAt = this.time; c.skillName = sk.name; this.floater(c.group.position.clone().setY(-0.4), sk.name, 'skill', ELEMENT_COLORS[sk.el]); } // một tên kỹ năng của một con chỉ hiện một lần mỗi lúc, nằm dưới chân (không đè lên thân boss)
    this.hud.flashCard(c.id);
    const hitT = c.actor.hitTime(c.castAnim);
    const ep = this.epoch;
    const impact = () => {
      if (ep !== this.epoch) return; // đã tải lại trạng thái (snapshot): đòn cũ không còn hiệu lực
      if (this.dying || !this.boss.alive) { if (rec) rec.fired = true; const i0 = c.casts.indexOf(rec!); if (i0 >= 0) c.casts.splice(i0, 1); return; } // boss đã chết: không phản ứng, không âm thanh
      this.boss.hit(rich * (rec?.dmg?.kind === 'drip' ? 0.3 : 0.6)); { const k = rec?.dmg?.kind; this.sfx(k === 'drip' ? 'hit' : k && k !== 'hit' ? 'release' : 'hit'); }
      if (rec) { rec.fired = true; if (rec.dmg) this.applyDamage(c, rec.dmg, color); }
      const i = c.casts.indexOf(rec!); if (i >= 0) c.casts.splice(i, 1);
    };
    if (isDash) {
      c.dashDist = Math.max(0, dist - 2.5 - this.boss.height * 0.18); c.dashDur = Math.max(0.7, hitT / 0.45); c.dashT = 0;
      const to = boss.clone(); to.y = boss.y * 0.8;
      this.later.push({ at: this.time, tag: 'c:' + c.id, fn: () => this.vfx.cast({ kind: 'dash', from, to, color, rich, big, onImpact: impact, impactAt: c.dashDur * 0.45, el: sk.el, tag: 'c:' + c.id, shake: (a) => this.shake(a) }) });
    } else {
      this.later.push({ at: this.time + hitT, tag: 'c:' + c.id, fn: () => this.vfx.cast({ kind: sk.vfx, from, to: boss, color, rich, big, onImpact: impact, el: sk.el, tag: 'c:' + c.id, shake: (a) => this.shake(a) }) });
    }
  }

  /** Số sát thương trên boss: các đòn liền nhau (< 0.5 s) gộp thành MỘT số cộng dồn kèm xN, thay vì chồng nhiều số lên nhau. */
  private bf: { el: HTMLElement; sum: number; n: number; at: number; kind: string; color: string; sub: string } | null = null;
  private bossFloat(p: THREE.Vector3, amt: number, color: THREE.Color, kind: string, sub = '') {
    const f = this.bf; const now = this.time;
    if (f && f.el.isConnected && now - f.at < 0.5) {
      f.sum += amt; f.n++; f.at = now;
      f.el.innerHTML = `-${f.sum.toLocaleString('vi-VN')} <small>x${f.n}</small>`;
      f.el.style.animation = 'none'; void f.el.offsetWidth; f.el.style.animation = ''; return;
    }
    this.floater(p, `-${fmtN(amt)}${sub ? `<small>${sub}</small>` : ''}`, 'dmg', '#' + color.getHexString());
    const el = this.floaters.lastElementChild as HTMLElement | null;
    this.bf = el ? { el, sum: amt, n: 1, at: now, kind, color: '#' + color.getHexString(), sub } : null;
  }
  private applyDamage(c: Creature, d: Extract<GameEvent, { t: 'damage' }>, color: THREE.Color) {
    if (this.bossState && d.n === this.bossState.n) { this.bossState = { ...this.bossState, hp: d.hpAfter }; if (!this.dying) { this.shown = this.bossState; this.hud.setBoss(this.bossState); } }
    const p = this.boss.center(new THREE.Vector3()); p.y += this.boss.height * 0.45; p.x += (Math.random() - 0.5) * 2;
    const amt = Math.max(1, Math.round(d.amount));
    c.tokens += d.tokens; c.mana = Math.min(1, c.mana + d.cacheRead / 150000);
    if (d.kind === 'drip') { // đòn thường: số nhỏ, cộng dồn "xN" khi liền nhau; không ghi nhật ký
      c.combo = this.time - c.combo.at < DRIP.comboWindowMs / 1000 ? { n: c.combo.n + 1, at: this.time } : { n: 1, at: this.time };
      this.bossFloat(p, amt, color, 'drip');
      return;
    }
    c.combo = { n: 0, at: -99 };
    const label = d.kind === 'charge' ? t('fl.charge') : d.kind === 'laststand' ? t('fl.last') : d.kind === 'release' ? t('fl.release') : d.crit ? t('fl.crit') : '';
    const sub = d.tokens > 0 ? t('fl.tokens', { n: fmtN(d.tokens) }) : d.kind === 'charge' ? t('fl.chargeSub') : d.kind === 'hit' ? t('fl.finisher') : t('fl.storedSub');
    if (d.kind === 'hit' && !d.crit && d.tokens > 0) this.bossFloat(p, amt, color, 'hit', sub); // đòn token thường: gộp khi dồn dập
    else this.floater(p, `${label}-${fmtN(amt)}<small>${sub}</small>`, d.crit || d.kind !== 'hit' ? 'dmg crit' : 'dmg', '#' + color.getHexString());
    if (d.kind === 'hit' && d.tokens === 0) return; // đòn kết / phần dư sang boss kế: không thêm dòng nhật ký (mỗi message một dòng)
    const sk = entryOf(c.key);
    const kindTxt = d.kind === 'charge' ? t('log.kCharge') : d.kind === 'laststand' ? t('log.kLast') : d.kind === 'release' ? t('log.kRelease') : '';
    this.hud.feed(`<b>${sk.label}</b> -${fmtN(amt)} ${d.tokens > 0 ? `<span style="opacity:.65">(${fmtN(d.tokens)} tok)</span>` : ''}${d.crit ? t('log.crit') : ''}${kindTxt}`, d.kind === 'hit' ? '' : 'evo', sk.color);
  }

  // ---------------- boss ----------------
  private pendingDamageExists() { for (const c of this.creatures.values()) if (c.casts.some((r) => r.dmg && !r.fired)) return true; return false; }
  /** Huỷ mọi đòn của boss đang chờ / đang bay (boss chết, hoặc reset). Trạng thái HP mà server đã quyết vẫn được áp, im lặng. */
  private cancelBossAttacks() {
    this.later = this.later.filter((x) => x.tag !== 'atk'); this.vfx.cancelTag('atk');
    const list = this.atkPending; this.atkPending = []; for (const a of list) a.silent();
  }
  private checkBossDeath() {
    const wall = performance.now() / 1000; // giới hạn theo đồng hồ thật (khung hình chậm cũng không kéo dài cảnh chết)
    const dsc = this.replaying ? REPLAY.deathScale : 1;
    const rush = this.replaying && (this.held.length > 8 || this.held.some((e) => e.t === 'bossDead')); // còn dồn việc phía sau: gộp cảnh chết để tổng thời gian không vượt hạn
    if (this.dying) { if (wall - this.dyingAt > (DEATH.nextMaxMs * dsc) / 1000) this.finishDeath(this.deathToken); return; }
    if (!this.deathPending) return;
    const ready = !this.pendingDamageExists() && this.hud.bossSettled();
    if (!ready && wall - this.deathAt < (DEATH.startMaxMs * dsc) / 1000) return; // quá hạn thì ép chết, không để dòng đòn/vệt thanh kéo dài
    for (const c of this.creatures.values()) c.casts = c.casts.filter((r) => r.fired || !r.dmg);
    if (this.bossState && this.bossState.hp > 0) { this.bossState = { ...this.bossState, hp: 0 }; this.hud.setBoss(this.bossState); }
    if (rush) { this.deathPending = false; this.dying = true; this.dyingAt = wall; this.deathToken++; this.boss.die(() => {}); this.hud.feed(t('log.bossDead', { n: this.bossState?.n ?? '' }), 'kill'); this.cancelBossAttacks(); this.finishDeath(this.deathToken); return; }
    this.deathPending = false; this.dying = true; this.dyingAt = wall; this.sfx('bossDefeat');
    this.cancelBossAttacks(); // boss đã chết: không còn đòn nào (kể cả đòn đang xếp hàng hoặc đang bay)
    const p = this.boss.center(new THREE.Vector3());
    this.vfx.burst(p, new THREE.Color(1, 0.8, 0.4), 80, 12, 1.3, 1.1, 4); this.vfx.ring(new THREE.Vector3(p.x, 0.1, p.z), new THREE.Color(1, 0.7, 0.3), 9, 0.9);
    this.hud.banner(t('bn.bossDown'), t('bn.bossDownSub', { n: this.bossState?.n ?? '' }));
    const tok = ++this.deathToken;
    this.boss.die(() => this.finishDeath(tok));
  }
  private finishDeath(tok: number) {
    if (tok !== this.deathToken || !this.dying) return;
    this.dying = false; this.advance();
  }
  // ---------- hàng chờ sự kiện theo số boss ----------
  private evBoss(e: GameEvent): number | null {
    switch (e.t) { case 'cast': case 'damage': case 'bossAttack': case 'wipe': case 'bossDead': case 'miss': return e.n; case 'prompt': return e.boss.n; default: return null; }
  }
  /** Điều phối: sự kiện của boss kế (n > boss đang đứng) đợi; sự kiện của boss đã chết bị bỏ; boss đang chết không nhận đòn mới. */
  private route(e: GameEvent, fromQueue = false) {
    if (this.curN === 0) { this.applyOne(e); return; }
    // đang có sự kiện chờ: mọi sự kiện chiến đấu theo sau phải xếp hàng sau chúng để giữ đúng thứ tự (đòn của boss kế không được vượt mặt hồi sinh, v.v.)
    if (!fromQueue && this.held.length && (this.evBoss(e) !== null || e.t === 'bossSpawn' || e.t === 'revive' || e.t === 'heal' || (e.t === 'replay' && e.phase === 'end') || e.t === 'replayAsk')) { this.held.push(e); return; }
    if (e.t === 'bossSpawn') { if (this.deathPending || this.dying) this.held.push(e); else this.applyOne(e); return; }
    const n = this.evBoss(e);
    if (n === null) { this.applyOne(e); return; }
    if (n > this.curN) { this.held.push(e); return; }
    if (n < this.curN) { if (e.t === 'bossDead') return; if (e.t === 'bossAttack') this.silentAttack(e); return; } // của boss cũ: không phát lại
    if (this.dying && (e.t === 'cast' || e.t === 'damage' || e.t === 'bossAttack' || e.t === 'wipe' || e.t === 'miss')) { if (e.t === 'bossAttack') this.silentAttack(e); else if (e.t === 'damage') this.silentDamage(e); return; }
    this.applyOne(e);
  }
  private silentDamage(e: Extract<GameEvent, { t: 'damage' }>) { if (this.bossState && e.n === this.bossState.n) { this.bossState = { ...this.bossState, hp: e.hpAfter }; if (!this.dying) this.hud.setBoss(this.bossState); } }
  private silentAttack(e: Extract<GameEvent, { t: 'bossAttack' }>) {
    for (const h of e.hits) { const c = this.creatures.get(h.id); if (!c) continue; if (h.frac < c.frac) this.hudT = 1; c.frac = h.frac; c.fainted = h.fainted; if (h.fainted) this.onFaint(c, h.downMs ?? 0, 0); }
  }
  private silent(e: GameEvent) { if (e.t === 'damage') this.silentDamage(e); else if (e.t === 'bossAttack') this.silentAttack(e); else if (e.t === 'wipe' && this.bossState) { this.bossState = { ...this.bossState, hp: e.bossHp }; this.hud.setBoss(this.bossState); } }
  /** Phát tiếp hàng chờ: boss kế vào sân, các sự kiện của nó phát theo thứ tự (nén nếu quá nhiều); dừng khi lại có boss chết. Nhiều boss chết liên tiếp thì nhảy thẳng tới boss cuối. */
  private advance() {
    const spawns = this.held.filter((e) => e.t === 'bossSpawn').length;
    if (spawns >= 2) { // tua nhanh: bỏ qua các boss ở giữa (chỉ cập nhật trạng thái, ghi nhật ký)
      let last = -1; this.held.forEach((e, i) => { if (e.t === 'bossSpawn') last = i; });
      const skip = this.held.slice(0, last); this.held = this.held.slice(last);
      for (const e of skip) { if (e.t === 'bossDead') this.hud.feed(t('log.bossDead', { n: e.n }), 'kill'); else if (e.t === 'heal' || e.t === 'revive') this.applyOne(e); else this.silent(e); }
    }
    while (this.held.length && !this.deathPending && !this.dying) {
      const e = this.held[0];
      if (e.t === 'bossSpawn') { this.held.shift(); this.applyOne(e); this.compressRun(); continue; }
      const n = this.evBoss(e);
      if (n !== null && n > this.curN) break;
      this.held.shift(); this.route(e, true);
    }
  }
  /** Quá nhiều sự kiện hiệu ứng cho cùng một boss: giữ vài cái đầu và cuối, đoạn giữa chỉ cập nhật trạng thái. */
  private compressRun() {
    let end = this.held.findIndex((e) => e.t === 'bossDead' || e.t === 'bossSpawn'); if (end < 0) end = this.held.length;
    const run = this.held.slice(0, end).filter((e) => e.t === 'cast' || e.t === 'damage' || e.t === 'bossAttack');
    if (run.length <= DEATH.compressAbove) return;
    const drop = new Set<GameEvent>(run.slice(3, run.length - 3));
    const rest: GameEvent[] = [];
    this.held.forEach((e, i) => { if (i < end && drop.has(e)) this.silent(e); else rest.push(e); });
    this.held = rest;
  }
  private showBoss(b: BossState, spawnFx: boolean) {
    if (spawnFx) this.sfx('bossEnter');
    this.boss.build(b.n, b.elite); this.bossState = b; this.shown = b; this.curN = b.n; this.hud.setBoss(b, true);
    this.env.setTheme(bossDef(b.n).theme, !spawnFx);
    if (spawnFx) { const col = new THREE.Color(ELEMENT_COLORS[bossDef(b.n).el]); this.vfx.ring(new THREE.Vector3(0, 0.1, BOSS_Z), col, 8, 1.0); this.vfx.burst(new THREE.Vector3(0, 0.5, BOSS_Z), col, 50, 8, 1, 1, 1); this.shake(b.elite ? 1 : 0.5); }
  }

  // ---------------- áp dụng sự kiện ----------------
  setFilter(session: string) { this.filter = session; this.pushSessions(); }
  /** Phiên: nhãn thân thiện, chấm hoạt động (có sinh vật vừa hoạt động trong 30 s), số sinh vật (subagent của phiên + agent chính). */
  private sessionList() {
    const now = this.time, main = this.creatures.get('main');
    return [...this.sessions].filter((id) => id).map((id) => {
      const mine = [...this.creatures.values()].filter((c) => !c.main && c.session === id);
      const active = mine.some((c) => !c.resting && now - c.lastActive < 30) || (this.sessions.size === 1 && !!main && !main.resting && now - main.lastActive < 30);
      return { id, label: sessionLabel(id), active, count: mine.length + 1 };
    });
  }
  private pushSessions() { this.hud.setSessions(this.sessionList(), this.filter, this.creatures.size); }

  reset() {
    for (const c of [...this.creatures.values()]) this.removeCreature(c);
    this.slots.length = 0; this.later.length = 0; this.sessions.clear(); this.deathPending = false; this.dying = false; this.held = []; this.atkPending = []; this.deathToken++; this.curN = 0; this.epoch++;
  }
  applySnapshot(ev: Extract<GameEvent, { t: 'snapshot' }>) {
    this.reset();
    for (const x of ev.xp) this.xp.set(x.key, x);
    this.started = ev.started; this.assign = Object.assign(Object.create(null), ev.assign);
    this.bossState = ev.boss; this.showBoss(ev.boss, false);
    for (const ci of ev.creatures as CreatureInfo[]) { const c = this.summon(ci, false, true); c.resting = ci.resting; c.frac = ci.frac; c.fainted = ci.fainted; c.hpSnap = true; c.downUntil = ci.fainted && ci.downMs ? performance.now() / 1000 + ci.downMs / 1000 : 0; }
    this.hud.snapBars();
    for (const s of ev.sessions) this.sessions.add(s);
    setSourceInfo(ev.sources ?? []); this.hud.setSources(ev.sources ?? []);
    this.pushSessions();
    if (ev.replay) { this.replaying = true; this.hud.replayStart(ev.replay.from, ev.replay.to, ev.replay.speed, ev.replay.frac); } // cửa sổ mở/tải lại giữa lúc chiếu: chỉ hiện tiến độ, không chiếu lần hai
    this.onMeta('snapshot');
  }

  private onReplay(e: Extract<GameEvent, { t: 'replay' }>) {
    if (e.phase === 'start') { this.replaying = true; this.hud.replayStart(e.from, e.to, e.speed); }
    else if (e.phase === 'progress') this.hud.replayProgress(e.frac, e.speed);
    else {
      this.replaying = false; const s = e.summary; const fmt = fmtN;
      const lv = new Map<string, { a: number; b: number; evo: boolean }>(); // mỗi Pokémon một dòng: cấp đầu -> cấp cuối
      for (const u of s.levelups) { const x = lv.get(u.key); if (x) { x.b = u.level; x.evo = x.evo || u.evolved; } else lv.set(u.key, { a: u.level - 1, b: u.level, evo: u.evolved }); }
      const rows = () => s.xp.filter((x) => x.gain > 0 || lv.has(x.key)).sort((p, q) => q.gain - p.gain).map((x) => {
        const en = entryOf(x.key), xi = this.xp.get(x.key), l = lv.get(x.key);
        const name = `${en.forms[xi ? xi.stage : 0].name} (${en.label})`, xp = fmtN(x.gain);
        return { text: l ? t('rp.lvRange', { name, a: l.a, b: l.b, xp, evo: l.evo ? t('rp.evo') : '' }) : t('rp.lvOnly', { name, lv: xi?.level ?? '?', xp }), evo: !!l?.evo };
      });
      this.hud.replaySummary(() => ({ period: Hud.period(s.from, s.to), skipped: s.skipped, stats: [[t('rp.prompts'), fmt(s.prompts)], [t('rp.tokens'), fmt(s.tokens)], [t('rp.damage'), fmt(s.damage)], [t('rp.bosses'), fmt(s.bosses)]], ups: rows() }), REPLAY.summaryMs, () => { const a = this.askAfter; this.askAfter = null; if (a) this.onReplayAsk(a); });
    }
  }
  apply(evs: GameEvent[]) { for (const e of evs) this.route(e); }
  private applyOne(e: GameEvent) {
    if (e.t === 'cast' || e.t === 'damage' || e.t === 'prompt' || e.t === 'bossAttack') this.lastEvt = this.time;
    switch (e.t) {
      case 'snapshot': this.applySnapshot(e); break;
      case 'replay': this.onReplay(e); break;
      case 'replayAsk': if (this.hud.summaryOpen) this.askAfter = e.agents; else this.onReplayAsk(e.agents); break;
      case 'assign': {
        this.xp.set(e.key, e.info); this.assign[e.agent] = e.line;
        if (e.agent === 'main') { const c = this.creatures.get('main'); if (c && c.key !== e.key) this.retarget(c, e.key, e.info.stage); }
        this.hud.feed(e.auto ? t('log.newAgent', { agent: esc(agentLabel(e.agent)), poke: LINES[e.line].forms[0].name }) : t('log.switch', { agent: esc(agentLabel(e.agent)), poke: LINES[e.line].forms[0].name, lv: e.info.max ? 'MAX' : 'Lv ' + e.info.level }), 'evo', LINES[e.line].color);
        this.onMeta('assign'); break;
      }
      case 'summon': {
        const c = this.summon(e, e.resumed); if (!e.main && !e.resumed) this.sfx(e.pending ? 'prompt' : 'summon');
        this.hud.feed(e.pending ? t('log.summonPending', { name: esc(entryOf(e.key).label) }) : t(e.resumed ? 'log.return' : 'log.summon', { name: esc(entryOf(e.key).label), poke: this.formOf(c).name }), '', e.pending ? '#c8cce4' : entryOf(e.key).color);
        this.pushSessions(); break;
      }
      case 'resolve': {
        this.xp.set(e.key, e.info);
        for (const id of e.ids) { const c = this.creatures.get(id); if (!c || !c.pending) continue; c.pending = false; c.agent = e.agent; { const used = new Set([...this.creatures.values()].filter((x) => x !== c && x.key === e.key && !x.main).map((x) => x.ord)); let o = 1; while (used.has(o)) o++; c.ord = o; } this.retarget(c, e.key, e.info.stage); c.appear = 0.3; c.hopT = -1; c.nextHop = this.time + 2 + Math.random() * 4; if (this.visibleOf(c)) this.portal(c, false); }
        this.onMeta('assign'); break;
      }
      case 'leave': { const c = this.creatures.get(e.id); if (c) { c.leavePending = true; if (this.visibleOf(c)) this.vfx.burst(c.group.position.clone().setY(1.5), new THREE.Color(entryOf(c.key).color), 25, 5, 0.8, 0.6, 0); } break; }
      case 'rest': { const c = this.creatures.get(e.id); if (c) c.resting = true; break; }
      case 'cast': {
        const c = this.creatures.get(e.id) ?? this.summon({ id: e.id, key: e.key, session: e.id.split(':')[0], main: e.id === 'main' }, false);
        c.resting = false; c.lastActive = this.time;
        if (c.slot < 0 && !this.assignSlot(c)) break;
        if (c.fainted || !this.visibleOf(c) || !this.boss.alive) break; // đang gục: không làm gì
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
        const free = e.kind === 'drip' ? undefined : c.casts.find((r) => !r.dmg && !r.fired); // đòn thường nhỏ luôn có nhịp tấn công riêng
        if (free) free.dmg = e;
        else { const rec: CastRec = { started: this.time, fired: false, dmg: e }; c.casts.push(rec); this.castFx(c, e.kind === 'hit' || e.kind === 'drip' ? 1 : 3, rec); }
        break;
      }
      case 'miss': {
        const c = this.creatures.get(e.id); if (!c || !this.visibleOf(c)) break;
        c.hurt = 0.7; c.lastActive = this.time;
        this.floater(c.group.position.clone().setY(3), t('fl.miss'), 'miss', '#ff9aa0');
        this.boss.play('Attack', 0.7); this.sfx('miss'); this.later.push({ at: this.time + 0.3, fn: () => this.sfx('bossAttack') });
        this.later.push({ at: this.time + 0.3, fn: () => { this.vfx.burst(c.group.position.clone().setY(1.2), new THREE.Color(1, 0.3, 0.3), 24, 6, 0.9, 0.5, 2); this.vfx.ring(new THREE.Vector3(c.home.x, 0.1, c.home.z), new THREE.Color(1, 0.3, 0.3), 3, 0.5); c.hurt = 0.6; this.shake(0.5); } });
        this.hud.feed(t('log.miss', { name: esc(entryOf(c.key).label) }), 'bad', entryOf(c.key).color); break;
      }
      case 'stun': {
        for (const c of this.creatures.values()) if (c.main || c.session === e.session) c.stun = 2.6;
        this.hud.feed(t('log.apiError'), 'bad'); break;
      }
      case 'xp': this.xp.set(e.info.key, e.info); for (const c of this.creatures.values()) if (c.key === e.info.key && !c.evo) c.stage = e.info.stage; break;
      case 'levelup': {
        for (const c of this.creatures.values()) if (c.key === e.key) {
          c.lvFlash = 1.2; this.sfx(e.stageTo > e.stageFrom ? 'evolve' : 'levelup');
          if (e.stageTo > e.stageFrom) { c.evo = { t: 0, from: e.stageFrom, to: e.stageTo }; c.stage = e.stageFrom; }
          else this.floater(c.group.position.clone().setY(3.6), `Lv ${e.level}!`, 'skill', '#ffe45c');
        }
        const f = entryOf(e.key).forms;
        this.hud.feed(e.stageTo > e.stageFrom ? t('log.evolve', { from: f[e.stageFrom].name, to: f[e.stageTo].name, lv: e.level }) : t('log.levelUp', { name: esc(entryOf(e.key).label), lv: e.level }), 'evo', entryOf(e.key).color); break;
      }
      case 'prompt': if (this.bossState) { this.bossState = { ...this.bossState, promptsOnBoss: e.boss.promptsOnBoss, armorCracked: e.boss.armorCracked }; if (!this.dying) this.hud.setBoss(this.bossState); }
        if (e.boss.armorCracked && this.shown && !this.shown.armorCracked) { this.hud.banner(t('bn.armor'), t('bn.armorSub')); this.boss.hit(2); }
        this.shown = this.bossState; break;
      case 'bossAttack': this.bossAttackFx(e); break;
      case 'stored': { const c = this.creatures.get(e.id); if (c && this.visibleOf(c)) { this.floater(c.group.position.clone().setY(3.6), t('fl.stored', { n: fmtN(e.amount) }), 'miss', '#a8b0d8'); c.tokens += e.tokens; } break; }
      case 'revive': {
        const c = this.creatures.get(e.id); if (!c) break; this.sfx('revive');
        c.fainted = false; c.downUntil = 0; c.invuln = performance.now() / 1000 + (e.invulnMs ?? 0) / 1000; c.frac = e.frac; c.healFlash = 0.5; c.reviveFx = 1.2; c.resting = false; c.lvFlash = 1.2;
        if (this.visibleOf(c)) { const col = new THREE.Color(1, 0.9, 0.5); this.vfx.ring(new THREE.Vector3(c.home.x, 0.1, c.home.z), col, 3.5, 0.9); this.vfx.burst(c.group.position.clone().setY(0.5), col, 40, 6, 0.9, 0.9, -2); this.floater(c.group.position.clone().setY(3.8), t('fl.revive'), 'skill', '#ffe08a'); }
        this.hud.feed(t('log.revive', { name: esc(entryOf(c.key).label) }), 'evo', entryOf(c.key).color); break;
      }
      case 'heal': {
        for (const h of e.list) { const c = this.creatures.get(h.id); if (!c) continue; const gain = h.frac - c.frac; c.frac = h.frac; if (gain > 0.001) c.healFlash = 0.4; if (gain > 0.001 && this.visibleOf(c)) { this.floater(c.group.position.clone().setY(3.3), `+${Math.round(gain * 100)}% HP`, 'miss', '#8dffa8'); this.vfx.burst(c.group.position.clone().setY(0.4), new THREE.Color(0.4, 1, 0.55), 10, 3, 0.7, 0.8, -1.5); } }
        if (e.reason === 'kill') this.hud.feed(t('log.killHeal'), 'evo'); break;
      }
      case 'wipe': {
        if (this.bossState) { this.bossState = { ...this.bossState, hp: e.bossHp }; if (!this.dying) this.hud.setBoss(this.bossState); }
        this.sfx('wipe'); this.hud.banner(t('bn.wipe'), t('bn.wipeSub', { s: Math.round(e.reviveMs / 1000) }));
        this.hud.feed(t('log.wipe', { s: Math.round(e.reviveMs / 1000) }), 'bad');
        const col = new THREE.Color(0.4, 1, 0.5); this.vfx.ring(new THREE.Vector3(0, 0.1, 0), col, 9, 1.0); this.vfx.burst(this.boss.center(new THREE.Vector3()), col, 40, 7, 1, 1, -1); break;
      }
      case 'bossDead': this.deathPending = true; this.deathAt = performance.now() / 1000; this.hud.feed(t('log.bossDead', { n: e.n }), 'kill'); break;
      case 'bossSpawn': this.showBoss(e.boss, true);
        this.hud.feed(t('log.bossSpawn', { n: e.boss.n, elite: e.boss.elite ? ' (ELITE)' : '', name: bossName(e.boss.n) }), 'bad'); break;
    }
  }


  // ---------------- boss tấn công ----------------
  private hpText(c: Creature) { return maxHpForCreature(c.key, this.xp.get(c.key)?.level ?? 1); }
  private bossAttackFx(e: Extract<GameEvent, { t: 'bossAttack' }>) {
    if (!this.boss.alive || this.dying) { this.silentAttack(e); return; } // boss chết không đánh được
    const arrived = performance.now() / 1000;
    const def = bossDef(this.bossState?.n ?? 1); const col = new THREE.Color(ELEMENT_COLORS[def.el]);
    const red = new THREE.Color(1, 0.3, 0.25);
    const first = e.hits.map((h) => this.creatures.get(h.id)).find((c) => c && this.visibleOf(c));
    const bossUp = this.boss.alive && !!first;
    const anim = e.elite ? 'Charge' : e.counter ? 'Attack' : 'Shoot';
    if (bossUp) this.boss.play(anim, 0.9); // boss giữ nguyên một hướng; đòn vẫn bay tới mục tiêu
    const delay = bossUp ? this.boss.hitTime(anim) : 0;
    if (e.elite && bossUp) this.hud.banner(t('bn.aoe'), t('bn.aoeSub'));
    const applyAll = () => {
      for (const h of e.hits) {
        const c = this.creatures.get(h.id); if (!c) continue;
        const maxHp = this.hpText(c); const lost = Math.max(1, Math.round(h.lossFrac * maxHp));
        if (h.frac < c.frac) { c.hitAt = this.time; this.hudT = 1; } c.frac = h.frac; c.fainted = h.fainted; c.hurt = 0.7; c.lastActive = this.time;
        if (h.fainted) this.onFaint(c, h.downMs ?? 0, h.xpLoss ?? 0, arrived);
        if (this.visibleOf(c)) {
          this.vfx.burst(c.group.position.clone().setY(1.2), red, 22, 6, 0.9, 0.5, 2);
          this.floater(c.group.position.clone().setY(3.2), `-${lost} HP`, 'dmg', '#ff7a7a');
          if (h.fainted) { this.sfx('faint'); this.floater(c.group.position.clone().setY(4), t('fl.faint'), 'dmg crit', '#ff9a9a'); this.vfx.ring(new THREE.Vector3(c.home.x, 0.1, c.home.z), red, 3, 0.7); }
        }
        this.hud.feed(t('log.bossHitLine', { verb: t(e.counter ? 'log.bossCounter' : e.elite ? 'log.bossSweep' : 'log.bossAttack'), name: esc(entryOf(c.key).label), lost, faint: h.fainted ? t('log.faintTag') : '' }), h.fainted ? 'bad' : '', entryOf(c.key).color);
      }
    };
    if (!bossUp) { applyAll(); return; }
    const aid = ++this.atkSeq; let done = false;
    const finish = () => { done = true; this.atkPending = this.atkPending.filter((x) => x.id !== aid); };
    this.atkPending.push({ id: aid, silent: () => { if (!done) { done = true; this.silentAttack(e); } } });
    const ep = this.epoch;
    const applyOnce = () => { if (done || ep !== this.epoch) return; finish(); applyAll(); };
    this.later.push({ at: this.time + delay, tag: 'atk', fn: () => {
      if (done) return;
      if (!this.boss.alive || this.dying) { done = true; this.silentAttack(e); return; }
      this.sfx('bossAttack');
      const from = this.boss.center(new THREE.Vector3());
      const big = this.boss.elite ? 2.2 : 1.6, rich = this.boss.elite ? 2.4 : 1.6;
      if (e.elite) this.vfx.cast({ kind: 'nova', from: new THREE.Vector3(0, 1, 0), to: new THREE.Vector3(0, 1, 0), color: col, rich, big: 3, onImpact: () => { applyOnce(); this.shake(1.2); }, el: def.el, tag: 'atk', shake: (a) => this.shake(a) });
      else this.vfx.cast({ kind: 'projectile', from, to: first!.group.position.clone().setY(1.3), color: col, rich, big, onImpact: () => { applyOnce(); this.shake(0.5); }, el: def.el, tag: 'atk', shake: (a) => this.shake(a) });
    } });
  }

  // ---------------- HUD / floater ----------------
  private refreshCards() {
    const list: CardData[] = [];
    const ordered = [...this.creatures.values()].filter((c) => this.visibleOf(c)).sort((a, b) => (a.main ? -1 : b.main ? 1 : a.slot - b.slot));
    this.tAutoZoom = this.autoZoomFor(ordered.length); this.tEnvScale = this.envScaleFor(ordered.length); this.crowd = ordered.length > 20 ? 0.4 : ordered.length > 8 ? 0.7 : 1; this.vfx.maxScale = this.baseParticles * this.crowd;
    const perKey = new Map<string, number>(); for (const c of ordered) if (!c.main) perKey.set(c.key, (perKey.get(c.key) ?? 0) + 1);
    for (const c of ordered) {
      const x = c.pending ? undefined : this.xp.get(c.key);
      const lvTxt = c.pending ? 'Lv ?' : x ? (x.max ? 'MAX' : 'Lv ' + x.level) : 'Lv 1';
      const ratio = x ? (x.max || x.nextXp === null ? 1 : (x.xp - x.levelStartXp) / Math.max(1e-9, x.nextXp - x.levelStartXp)) : 0;
      const label = entryOf(c.key).label + (!c.main && (c.ord > 1 || (perKey.get(c.key) ?? 0) > 1) ? ' #' + c.ord : '');
      list.push({
        id: c.id, pending: c.pending, color: c.pending ? '#c8cce4' : entryOf(c.key).color, name: c.pending ? t('card.pending') : this.formOf(c).name, role: label, level: lvTxt, xpRatio: Math.max(0, Math.min(1, ratio)),
        xpText: x ? (x.max ? 'MAX' : `${Math.floor(x.xp)}/${x.nextXp}`) : '0', tokens: c.tokens, mana: c.mana, rest: c.resting, session: c.session,
        dex: this.formOf(c).dex, hpFrac: c.frac, hpText: `${c.frac > 0 ? Math.max(1, Math.round(c.frac * this.hpText(c))) : 0}/${this.hpText(c)}`, fainted: c.fainted,
      });
    }
    this.hud.setCards(list);
    const tw = document.getElementById('teamWrap'), bp = document.getElementById('bossPanel');
    this.limBot = tw ? tw.getBoundingClientRect().top : window.innerHeight; this.limTop = bp ? bp.getBoundingClientRect().bottom : 0;
    document.documentElement.style.setProperty('--teamH', Math.max(0, window.innerHeight - this.limBot) + 'px');
  }
  private floater(world: THREE.Vector3, html: string, cls: string, color: string) {
    const v = world.clone().project(this.camera);
    if (v.z > 1) return;
    const el = document.createElement('div'); el.className = 'floater ' + cls; el.innerHTML = html; el.style.color = color;
    const x = (v.x * 0.5 + 0.5) * window.innerWidth; let y = (-v.y * 0.5 + 0.5) * window.innerHeight;
    // không chồng chữ: nếu đã có số/chữ khác vừa hiện gần đó (trong 1.2 s) thì đẩy cái mới lên trên
    const step = parseFloat(getComputedStyle(this.floaters).fontSize || '16') * 2.1, now = performance.now();
    for (let k = 0; k < 6; k++) {
      let hit = false;
      for (const o of Array.from(this.floaters.children) as HTMLElement[]) { const ox = Number(o.dataset.x), oy = Number(o.dataset.y), ot = Number(o.dataset.t); if (now - ot < 1200 && Math.abs(ox - x) < 130 && Math.abs(oy - y) < step * 0.9) { hit = true; break; } }
      if (!hit) break; y -= step;
    }
    el.dataset.x = String(x); el.dataset.y = String(y); el.dataset.t = String(now);
    el.style.left = x + 'px'; el.style.top = y + 'px';
    this.floaters.appendChild(el); setTimeout(() => el.remove(), 1500);
    while (this.floaters.children.length > 40) this.floaters.firstElementChild!.remove();
  }

  // test hooks
  /** Dữ liệu kiểm tra hướng nhìn: hàng sprite đang dùng của từng sinh vật và boss, vị trí đứng, ma trận camera. */
  debugRows() {
    this.camera.updateMatrixWorld();
    return { elev: this.elev, cam: [...this.camera.matrixWorld.elements], boss: { row: this.boss.actor.lastRow, x: this.boss.group.position.x, z: BOSS_Z },
      creatures: [...this.creatures.values()].map((c) => ({ id: c.id, scr: (() => { const v = c.group.position.clone().setY(1.4).project(this.camera); return [(v.x * 0.5 + 0.5) * window.innerWidth, (-v.y * 0.5 + 0.5) * window.innerHeight]; })(), lift: c.actor.lift, row: c.actor.lastRow, x: c.home.x, z: c.home.z, pending: c.pending, fainted: c.fainted, anim: c.actor.anim, shown: c.actor.mesh.visible })) };
  }
  debug() { return { creatures: [...this.creatures.values()].map((c) => ({ id: c.id, key: c.key, slot: c.slot, stage: c.stage })), boss: this.bossState, PX, xpL: XP.levelCap }; }
}
const easeOutBack = (x: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
