// Boss: sprite PMD SpriteCollab (huyền thoại/thần thoại) dạng billboard. Luôn một hướng cố định (về phía đội), không quay theo mục tiêu; dùng Idle/Attack/Charge/Shoot/Hurt.
import * as THREE from 'three';
import { BOSS_CYCLE, BOSS_VIEW, type BossDef } from '../shared/config';
import { PX, SpriteActor, SpriteLib } from './sprites';

export const BOSS_Z = -2.5;
export const bossDef = (n: number): BossDef => BOSS_CYCLE[(n - 1) % BOSS_CYCLE.length];
export const bossLoop = (n: number) => Math.floor((n - 1) / BOSS_CYCLE.length) + 1;
export const bossName = (n: number) => bossDef(n).name;

/** Hàng sprite (0..7) theo hướng nhìn và yaw camera: 0 = hướng về người xem, ngược chiều kim đồng hồ trên màn hình. */
export function rowFor(fx: number, fz: number, yaw: number): number {
  const vx = Math.sin(yaw), vz = Math.cos(yaw);
  const a = Math.atan2(fx * vz + fz * -vx, fx * vx + fz * vz);
  return ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
}

export class BossActor {
  readonly group = new THREE.Group();
  readonly actor: SpriteActor;
  n = 0; elite = false; loop = 1; def: BossDef = BOSS_CYCLE[0];
  /** Hướng cố định trong thế giới: về phía mặt trước của đội (+z). Không đổi theo mục tiêu. */
  readonly facing = new THREE.Vector3(0, 0, 1);
  height = 10; kScale = 1; ready = false;
  private state: 'idle' | 'spawn' | 'dead' | 'gone' = 'gone';
  private st = 0; private lock = 0; private lockAnim = 'Idle'; private flash = 0; private shake = 0; private t = 0;
  onDeathDone: (() => void) | null = null; onSpawned: (() => void) | null = null;

  constructor(private lib: SpriteLib) {
    this.actor = new SpriteActor(lib); this.group.add(this.actor.mesh); this.group.position.set(0, 0, BOSS_Z); this.group.visible = false;
  }
  build(n: number, elite: boolean) {
    this.n = n; this.elite = elite; this.loop = bossLoop(n); this.def = bossDef(n); this.ready = false;
    this.actor.dex = this.def.dex; this.lib.preload(this.def.dex, ['Idle', 'Attack', 'Charge', 'Shoot', 'Hurt']);
    this.state = 'spawn'; this.st = 0; this.lock = 0; this.flash = 0; this.group.visible = true; this.actor.setDissolve(1);
    this.actor.play('Idle', true); this.actor.phase = Math.random() * 10;
  }
  get alive() { return this.state === 'idle' || this.state === 'spawn'; }
  play(anim: string, dur: number) { this.lockAnim = anim; this.lock = dur; this.actor.play(anim, false); this.actor.t = 0; }
  hit(strength = 1) { if (this.flash < 0.3) this.flash = 0.8; // không nạp lại khi đang loé: đòn dồn dập không giữ boss trắng liên tục
     this.shake = Math.min(1.5, 0.5 + strength * 0.5); if (this.lock <= 0.12) this.play('Hurt', 0.35); }
  hitTime(anim: string) { return this.actor.hitTime(anim); }
  die(cb: () => void) { if (this.state === 'dead') return; this.state = 'dead'; this.st = 0; this.onDeathDone = cb; this.play('Hurt', 5); }
  center(out: THREE.Vector3) { return out.set(this.group.position.x, this.height * 0.55, this.group.position.z); }

  update(dt: number, yaw: number, elev: number) {
    if (this.n === 0) return; // chưa có boss
    this.t += dt; this.st += dt; this.lock = Math.max(0, this.lock - dt);
    this.flash = Math.max(0, this.flash - dt * 3); this.shake = Math.max(0, this.shake - dt * 2.5);
    const sh = this.lib.get(this.def.dex, 'Idle');
    if (sh && !this.ready) {
      const vis = Math.max(16, sh.ground - sh.top); const target = this.elite ? BOSS_VIEW.eliteTargetPx : BOSS_VIEW.targetPx;
      this.kScale = Math.max(1, Math.min(BOSS_VIEW.maxScale, Math.round(target / vis)));
      this.height = vis * PX * this.kScale / 1; this.ready = true;
    }
    this.actor.baseScale = this.kScale; this.actor.yFix = 1 / Math.cos(elev);
    const a = this.actor;
    // hoạt ảnh
    if (this.lock > 0) a.play(this.lockAnim, false); else a.play('Idle', true);
    // trạng thái
    let dissolve = 0, yOff = 0;
    if (this.state === 'spawn') {
      const k = Math.min(1, this.st / 1.2); dissolve = Math.round((1 - k) * 8) / 8; yOff = -Math.round((1 - k) * 6) * 0.5;
      if (k >= 1 && this.ready) { this.state = 'idle'; this.onSpawned?.(); }
    } else if (this.state === 'dead') {
      const k = Math.max(0, (this.st - 0.7) / 1.3); dissolve = Math.round(Math.min(1, k) * 8) / 8;
      a.setTint(Math.floor(this.st * 12) % 2 ? 0xffffff : 0xff5050, this.st < 0.7 ? 0.7 : 0.3);
      if (this.st > 2.0) { this.state = 'gone'; this.group.visible = false; const cb = this.onDeathDone; this.onDeathDone = null; cb?.(); }
    }
    if (this.state !== 'dead') a.setTint(0xffffff, this.flash > 0 ? Math.min(0.55, this.flash) : 0);
    a.setDissolve(dissolve);
    const sx = this.shake > 0.05 ? (Math.floor(this.t * 40) % 2 ? 1 : -1) * Math.round(this.shake * 2) * PX : 0;
    // Idle ít khung: nhún pixel theo bước (không đứng yên), pha riêng
    a.lift = a.frames > 0 && a.frames < 6 && this.state === 'idle' && this.lock <= 0 ? Math.round(1 + Math.sin(this.t * 2.1 + a.phase)) : 0;
    this.group.position.set(sx, Math.max(-6, yOff), BOSS_Z); this.group.rotation.y = yaw;
    a.update(dt, rowFor(this.facing.x, this.facing.z, yaw));
  }
}
