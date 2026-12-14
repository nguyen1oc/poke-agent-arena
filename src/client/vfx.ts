// Hiệu ứng kỹ năng: hệ hạt dùng chung (1 draw call) + vài mesh vòng. Bộ chung: projectile, beam, cone, nova, chain, dash.
import * as THREE from 'three';
import { ELEMENT_COLORS, type Element, type VfxKind } from '../shared/config';

const CAP = 2400;
const pv = /* glsl */ `
attribute float size; attribute float alpha; attribute vec3 color; varying float vA; varying vec3 vC; uniform float uPPU;
void main() { vA = alpha; vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = max(2.0, floor(size * uPPU + 0.5)); }`;
const pf = /* glsl */ `
varying float vA; varying vec3 vC;
float bayer4(vec2 p){ vec2 q=floor(mod(p,4.0)); float i=q.y*4.0+q.x; float r=0.5; if(i<1.)r=0.;else if(i<2.)r=8.;else if(i<3.)r=2.;else if(i<4.)r=10.;else if(i<5.)r=12.;else if(i<6.)r=4.;else if(i<7.)r=14.;else if(i<8.)r=6.;else if(i<9.)r=3.;else if(i<10.)r=11.;else if(i<11.)r=1.;else if(i<12.)r=9.;else if(i<13.)r=15.;else if(i<14.)r=7.;else if(i<15.)r=13.;else r=5.; return (r+0.5)/16.; }
void main() {
  if (vA < bayer4(gl_FragCoord.xy) * 0.9 + 0.02) discard;           // mờ dần theo từng pixel (dither), không mượt
  vec2 p = gl_PointCoord; vec3 c = vC;
  if (p.x < 0.34 || p.y < 0.34) c = mix(c, vec3(1.0), 0.6);          // pixel sáng góc trên-trái
  else if (p.x > 0.7 || p.y > 0.7) c *= 0.72;                         // pixel tối góc dưới-phải
  gl_FragColor = vec4(c * 1.1, 1.0);
}`;

export interface CastOpts {
  kind: VfxKind; from: THREE.Vector3; to: THREE.Vector3; color: THREE.Color; rich: number; big: number;
  onImpact: () => void; impactAt?: number; el?: Element; shake?: (amp: number) => void;
  /** Nhãn để huỷ hiệu ứng đang bay (cancelTag). */
  tag?: string;
}
interface Effect { update(dt: number): boolean; tag?: string }

export class Vfx {
  readonly points: THREE.Points;
  private pos = new Float32Array(CAP * 3); private col = new Float32Array(CAP * 3);
  private size = new Float32Array(CAP); private alpha = new Float32Array(CAP);
  private vel = new Float32Array(CAP * 3); private life = new Float32Array(CAP); private max = new Float32Array(CAP);
  private s0 = new Float32Array(CAP); private s1 = new Float32Array(CAP); private grav = new Float32Array(CAP);
  private head = 0; private clock = 0; private alive = 0; private imps: number[] = []; private lastGlare = -9;
  private effects: Effect[] = [];
  private rings: { m: THREE.Mesh; t: number; dur: number; r1: number }[] = [];
  readonly group = new THREE.Group();
  private uniforms = { uPPU: { value: 9 } };
  private ringGeo = new THREE.RingGeometry(0.85, 1, 48);

  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      vertexShader: pv, fragmentShader: pf, uniforms: this.uniforms, transparent: false, depthWrite: false,
    }));
    this.points.layers.set(1);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    this.group.add(this.points);
  }
  /** pixel nội bộ trên mỗi đơn vị thế giới. */
  setPPU(ppu: number) { this.uniforms.uPPU.value = ppu; }
  maxScale = 1; // giảm số hạt (chất lượng/giảm chuyển động)

  /** Số hạt đang sống (0..CAP): dùng để giảm bloom khi nhiều hiệu ứng chồng nhau. */
  get density() { return this.alive; }
  emit(p: THREE.Vector3, v: THREE.Vector3, c: THREE.Color, size0: number, size1: number, life: number, grav = 0) {
    if (this.alive > 650) return; // trần hạt cùng lúc: đòn dồn dập không biến thành một khối sáng che hết boss
    const i = this.head; this.head = (this.head + 1) % CAP;
    this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
    this.vel[i * 3] = v.x; this.vel[i * 3 + 1] = v.y; this.vel[i * 3 + 2] = v.z;
    this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b;
    this.s0[i] = size0; this.s1[i] = size1; this.life[i] = life; this.max[i] = life; this.grav[i] = grav; this.alpha[i] = 1;
  }
  private c2 = new THREE.Color();
  private tint(o: CastOpts) { if (!o.el || Math.random() > 0.4) return o.color; return this.c2.set(STYLE[o.el].c2); }
  private rnd = (a: number) => (Math.random() - 0.5) * 2 * a;
  private tmp = new THREE.Vector3(); private tmp2 = new THREE.Vector3();
  burst(p: THREE.Vector3, c: THREE.Color, n: number, speed: number, size = 0.7, life = 0.6, grav = 3) {
    n = Math.max(1, Math.round(n * this.maxScale));
    for (let k = 0; k < n; k++) {
      this.tmp.set(this.rnd(1), this.rnd(1) * 0.8 + 0.4, this.rnd(1)).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8));
      this.emit(p, this.tmp, c, size, 0, life * (0.6 + Math.random() * 0.6), grav);
    }
  }
  ring(p: THREE.Vector3, c: THREE.Color, r1: number, dur: number, flat = true) {
    if (this.rings.length >= 6) return; // trần số vòng sóng cùng lúc
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide })); m.layers.set(1);
    m.position.copy(p); if (flat) m.rotation.x = -Math.PI / 2; m.scale.setScalar(0.1); m.renderOrder = 9;
    this.group.add(m); this.rings.push({ m, t: 0, dur, r1 });
  }

  update(dt: number) {
    this.clock += dt; let alive = 0;
    for (let i = 0; i < CAP; i++) {
      if (this.life[i] <= 0) { this.alpha[i] = 0; continue; }
      alive++;
      this.life[i] -= dt;
      const k = 1 - Math.max(0, this.life[i]) / this.max[i];
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * k;
      this.alpha[i] = this.life[i] <= 0 ? 0 : Math.min(1, (1 - k) * 1.6);
    }
    this.alive = alive;
    const g = this.points.geometry;
    for (const n of ['position', 'color', 'size', 'alpha']) (g.getAttribute(n) as THREE.BufferAttribute).needsUpdate = true;
    this.effects = this.effects.filter((e) => e.update(dt));
    this.rings = this.rings.filter((r) => {
      r.t += dt; const k = r.t / r.dur;
      if (k >= 1) { this.group.remove(r.m); (r.m.material as THREE.Material).dispose(); return false; }
      r.m.scale.setScalar(Math.round((0.1 + r.r1 * (1 - Math.pow(1 - k, 2))) * 6) / 6);
      (r.m.material as THREE.MeshBasicMaterial).opacity = Math.round((1 - k) * 4) / 4;
      return true;
    });
  }

  // ---------------- Các kiểu kỹ năng ----------------
  cast(o: CastOpts) {
    o = { ...o, rich: o.rich * this.maxScale };
    if (this.effects.length >= 10) { this.light(o, 0); return; } // quá nhiều đòn đang bay cùng lúc: bỏ phần bay, chỉ giữ va chạm nhẹ (số liệu vẫn áp đúng)
    const { kind } = o; const n0 = this.effects.length;
    this[kind](o);
    if (o.tag) for (let i = n0; i < this.effects.length; i++) this.effects[i].tag = o.tag;
  }
  /** Huỷ mọi hiệu ứng đang bay mang nhãn này (đạn của boss chết / con vừa gục): không còn va chạm. */
  cancelTag(tag: string) { this.effects = this.effects.filter((e) => e.tag !== tag); }
  private line(o: CastOpts) { return this.tmp2.copy(o.to).sub(o.from); }

  private projectile(o: CastOpts) {
    const dur = 0.5; let t = 0, hit = false; const p = new THREE.Vector3(); const v = new THREE.Vector3();
    this.effects.push({
      update: (dt) => {
        t += dt; const k = Math.min(1, t / dur);
        p.lerpVectors(o.from, o.to, k); p.y += Math.sin(k * Math.PI) * 1.2;
        this.emit(p, v.set(0, 0, 0), this.tint(o), 1.5 * o.big, 1.2 * o.big, 0.12);
        for (let i = 0; i < 3 * o.rich; i++) this.emit(p, v.set(this.rnd(1.5), this.rnd(1.5), this.rnd(1.5)), this.tint(o), 0.6 * o.big, 0, 0.4);
        if (k >= 1 && !hit) { hit = true; this.impact(o, 1); }
        return t < dur + 0.05;
      },
    });
  }
  private beam(o: CastOpts) {
    const dur = 0.7; let t = 0, hit = false; const p = new THREE.Vector3(); const d = this.line(o).clone(); const len = d.length();
    const v = new THREE.Vector3();
    this.effects.push({
      update: (dt) => {
        t += dt; const w = Math.sin(Math.min(1, t / dur) * Math.PI);
        const steps = Math.ceil(len / 0.45);
        for (let i = 0; i <= steps; i++) {
          p.copy(o.from).addScaledVector(d, i / steps);
          p.x += this.rnd(0.12 * o.big); p.y += this.rnd(0.12 * o.big);
          this.emit(p, v.set(this.rnd(0.5), this.rnd(0.5), this.rnd(0.5)), this.tint(o), (0.9 + 0.7 * w) * o.big, 0.2, 0.16);
        }
        for (let i = 0; i < 4 * o.rich; i++) this.emit(o.to, v.set(this.rnd(5), Math.random() * 5, this.rnd(5)), this.tint(o), 0.5 * o.big, 0, 0.45, 6);
        if (t > 0.18 && !hit) { hit = true; this.impact(o, 0.7); }
        return t < dur;
      },
    });
  }
  private cone(o: CastOpts) {
    const dur = 0.6; let t = 0, hit = false; const dir = this.line(o).clone().normalize(); const len = o.to.distanceTo(o.from);
    const v = new THREE.Vector3(); const side = new THREE.Vector3(-dir.z, 0, dir.x);
    this.effects.push({
      update: (dt) => {
        t += dt;
        if (t < dur * 0.8) for (let i = 0; i < 14 * o.rich; i++) {
          v.copy(dir).multiplyScalar(len * 1.6).addScaledVector(side, this.rnd(len * 0.55)); v.y += this.rnd(len * 0.4);
          this.emit(o.from, v, this.tint(o), 0.9 * o.big, 0.2, 0.5);
        }
        if (t > 0.3 && !hit) { hit = true; this.impact(o, 0.8); }
        return t < dur + 0.2;
      },
    });
  }
  private nova(o: CastOpts) {
    let t = 0, hit = false; const v = new THREE.Vector3(); const p = new THREE.Vector3();
    this.ring(new THREE.Vector3(o.from.x, 0.1, o.from.z), o.color, 2.2 * o.big, 0.5);
    this.effects.push({
      update: (dt) => {
        t += dt;
        if (t < 0.3) for (let i = 0; i < 6 * o.rich; i++) { // hạt tụ về
          p.set(o.from.x + this.rnd(2), o.from.y + this.rnd(1.5), o.from.z + this.rnd(2));
          v.copy(o.from).sub(p).multiplyScalar(4); this.emit(p, v, this.tint(o), 0.7, 0.1, 0.25);
        }
        if (t >= 0.3 && !hit) {
          hit = true;
          const c = new THREE.Vector3(o.to.x, 0.1, o.to.z);
          this.ring(c, o.color, 5.5 * o.big, 0.6); this.ring(c, new THREE.Color(1, 1, 1), 3.5 * o.big, 0.45);
          this.burst(o.to, this.tint(o), 40 * o.rich, 9 * o.big, 0.9, 0.7, 2);
          this.impact(o, 1.3);
        }
        return t < 0.8;
      },
    });
  }
  private chain(o: CastOpts) {
    const dur = 0.55; let t = 0, h1 = false, h2 = false; const d = this.line(o).clone(); const len = d.length();
    const v = new THREE.Vector3(); const p = new THREE.Vector3(); const side = new THREE.Vector3(-d.z, 0, d.x).normalize();
    this.effects.push({
      update: (dt) => {
        t += dt;
        const reach = Math.min(1, t / 0.18);
        const pts: THREE.Vector3[] = [o.from.clone()];
        const mids = 3;
        for (let i = 1; i <= mids; i++) {
          const q = o.from.clone().addScaledVector(d, (i / (mids + 1)) * reach);
          q.addScaledVector(side, this.rnd(len * 0.16)); q.y += this.rnd(len * 0.14); pts.push(q);
        }
        pts.push(o.from.clone().addScaledVector(d, reach));
        for (let s = 0; s < pts.length - 1; s++) {
          const a = pts[s], b = pts[s + 1], n = Math.max(2, Math.ceil(a.distanceTo(b) / 0.4));
          for (let i = 0; i < n; i++) { p.lerpVectors(a, b, i / n); this.emit(p, v.set(this.rnd(1), this.rnd(1), this.rnd(1)), this.tint(o), 0.85 * o.big, 0.2, 0.12); }
        }
        if (t > 0.16 && !h1) { h1 = true; this.impact(o, 0.6); }
        if (t > 0.34 && !h2) { h2 = true; this.burst(o.to, this.tint(o), 14 * o.rich, 6, 0.8, 0.4); }
        return t < dur;
      },
    });
  }
  private dash(o: CastOpts) { // creature tự lao tới; VFX = vệt chém ở boss tại thời điểm trúng
    const hitAt = o.impactAt ?? 0.25; let t = 0, hit = false; const dir = this.line(o).clone().normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x); const p = new THREE.Vector3(); const v = new THREE.Vector3();
    this.effects.push({
      update: (dt) => {
        t += dt;
        if (!hit && t >= hitAt) {
          hit = true;
          for (let i = 0; i < 22 * o.rich; i++) { // vệt chém cong
            const a = (i / (22 * o.rich)) * Math.PI - Math.PI / 2;
            p.copy(o.to).addScaledVector(side, Math.sin(a) * 2.2 * o.big); p.y += Math.cos(a) * 1.8 * o.big - 0.4;
            this.emit(p, v.copy(dir).multiplyScalar(-1).addScaledVector(side, Math.sin(a) * 2), this.tint(o), 1.1 * o.big, 0.1, 0.35);
          }
          this.impact(o, 1);
        }
        return t < hitAt + 0.1;
      },
    });
  }

  /** Va chạm nhẹ: vài hạt, không loé trắng, không vòng sóng; dùng khi đòn dồn dập. */
  private light(o: CastOpts, shake = 0.15) {
    this.burst(o.to, o.color, Math.max(2, Math.round(4 * o.rich)), 5 * o.big, 0.55, 0.3, 5);
    if (shake) o.shake?.(shake);
    o.onImpact();
  }
  private impact(o: CastOpts, k: number) {
    const now = this.clock; this.imps = this.imps.filter((t) => t > now - 0.45); // tối đa 2 va chạm đầy đủ trong 0.45 s; còn lại gộp thành va chạm nhẹ
    if (this.imps.length >= 2) { this.light(o); return; }
    this.imps.push(now);
    const el = o.el ?? 'normal'; const st = STYLE[el]; const big = o.big, rich = o.rich;
    this.burst(o.to, o.color, Math.round(14 * rich * k), 6 * big, 0.8, 0.55, 5);
    if (now - this.lastGlare > 0.2) { this.lastGlare = now; this.emit(o.to, new THREE.Vector3(), new THREE.Color(1, 1, 1), Math.min(5, 7 * big * k), 3 * big, 0.12); } // loé sáng khi trúng đòn (không chồng nhau)
    const g = new THREE.Vector3(o.to.x, 0.1, o.to.z); const c = new THREE.Color(st.c2);
    const v = new THREE.Vector3(), p = new THREE.Vector3();
    switch (st.fx) {
      case 'embers': this.burst(o.to, c, Math.round(16 * rich), 5, 0.8, 1.1, -3); this.ring(g, o.color, 3 * big, 0.5); break;
      case 'splash': this.ring(g, o.color, 4.5 * big, 0.7); this.burst(o.to, c, Math.round(14 * rich), 7, 0.8, 0.8, 12); break;
      case 'leaves': for (let i = 0; i < 14 * rich; i++) { const a = (i / (14 * rich)) * 6.28; v.set(Math.cos(a) * 4, 3 + Math.random() * 2, Math.sin(a) * 4); this.emit(o.to, v, i % 2 ? c : o.color, 0.9, 0.3, 0.9, 5); } break;
      case 'wisps': this.burst(o.to, c, Math.round(12 * rich), 2.5, 1.0, 1.4, -1.5); this.ring(g, o.color, 3.5 * big, 0.8); break;
      case 'debris': this.burst(o.to, c, Math.round(12 * rich), 8, 1.3, 0.9, 16); this.ring(g, c, 5 * big, 0.5); break;
      case 'shards': for (let i = 0; i < 12 * rich; i++) { const a = Math.random() * 6.28; v.set(Math.cos(a) * 9, 2 + Math.random() * 5, Math.sin(a) * 9); this.emit(o.to, v, i % 3 ? c : new THREE.Color(1, 1, 1), 0.7, 0.2, 0.5, 9); } this.ring(g, o.color, 4 * big, 0.6); break;
      case 'bolts': for (let b = 0; b < 4; b++) { const a = (b / 4) * 6.28 + Math.random(); const dir = new THREE.Vector3(Math.cos(a), 0.4 - Math.random() * 0.8, Math.sin(a)); p.copy(o.to); for (let s2 = 0; s2 < 9; s2++) { p.addScaledVector(dir, 0.7).add(v.set(this.rnd(0.4), this.rnd(0.4), this.rnd(0.4))); this.emit(p, v.set(0, 0, 0), s2 % 2 ? c : o.color, 0.8, 0.3, 0.25); } } break;
      case 'psy': this.ring(o.to, o.color, 4 * big, 0.7, false); this.ring(o.to, c, 2.5 * big, 0.5, false); this.burst(o.to, c, Math.round(10 * rich), 4, 0.8, 0.9, -1); break;
      default: this.burst(o.to, c, Math.round(8 * rich), 9, 0.6, 0.35, 6); this.ring(g, o.color, 3 * big, 0.45);
    }
    o.shake?.(Math.min(1.2, 0.35 * big * k + (rich > 2 ? 0.25 : 0)));
    o.onImpact();
  }
}

type FxKind = 'embers' | 'splash' | 'leaves' | 'wisps' | 'debris' | 'shards' | 'bolts' | 'psy' | 'sparks';
/** Phong cách VFX theo hệ: màu phụ + hiệu ứng khi trúng đòn. */
const STYLE: Record<Element, { c2: string; fx: FxKind }> = {
  fire: { c2: '#ffe070', fx: 'embers' }, water: { c2: '#bfeaff', fx: 'splash' }, grass: { c2: '#b8f070', fx: 'leaves' },
  ghost: { c2: '#d8a8ff', fx: 'wisps' }, dark: { c2: '#8a6ac0', fx: 'wisps' }, ground: { c2: '#a07838', fx: 'debris' }, rock: { c2: '#c8b890', fx: 'debris' },
  ice: { c2: '#e8ffff', fx: 'shards' }, electric: { c2: '#ffffff', fx: 'bolts' }, psychic: { c2: '#ffc0f0', fx: 'psy' },
  dragon: { c2: '#c0a8ff', fx: 'sparks' }, fighting: { c2: '#ffc080', fx: 'sparks' }, steel: { c2: '#ffffff', fx: 'sparks' },
  flying: { c2: '#ffffff', fx: 'sparks' }, poison: { c2: '#e8a0ff', fx: 'wisps' }, normal: { c2: '#ffffff', fx: 'sparks' },
  bug: { c2: '#e0f088', fx: 'leaves' },
};
void ELEMENT_COLORS;
