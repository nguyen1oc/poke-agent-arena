// Môi trường pixel-art: bầu trời, sàn, vách đá, hào (nước/dung nham/mây), đạo cụ billboard, hạt môi trường, chuyển chủ đề.
import * as THREE from 'three';
import { PIXEL, QUALITY, THEMES, type QualityId, type ThemeId } from '../shared/config';
import { seededRng } from '../shared/rules';
import { AMBIENT_SIZE, FLOOR_PX, FLOOR_R, MOAT_PX, Px, paintCliff, paintFloor, paintMoat, paintProp, paintShadow, paintSky, type PropArt } from './pixel';

const TEXEL = 0.15;                       // 1 texel sàn = 0,15 đơn vị thế giới (sprite: 0,11)
export const FLOOR_WORLD = FLOOR_PX * TEXEL, ARENA_R = FLOOR_R * TEXEL;
const SKY_W = 1024, SKY_H = 270;
const PXW = PIXEL.spriteWorldPx;

const BAYER_GLSL = `float bayer(vec2 p){ vec2 q=floor(mod(p,4.0)); float i=q.y*4.0+q.x; float b[16]; b[0]=0.;b[1]=8.;b[2]=2.;b[3]=10.;b[4]=12.;b[5]=4.;b[6]=14.;b[7]=6.;b[8]=3.;b[9]=11.;b[10]=1.;b[11]=9.;b[12]=15.;b[13]=7.;b[14]=13.;b[15]=5.; for(int k=0;k<16;k++){ if(float(k)==i) return (b[k]+0.5)/16.; } return 0.5; }`;

/** Chất liệu hoà trộn hai chủ đề bằng dither pixel (chuyển cảnh theo từng ô, không mịn). */
function dissolveMat(frames: number, repeat: THREE.Vector2) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uA: { value: null }, uB: { value: null }, uMix: { value: 0 }, uFrame: { value: 0 }, uRep: { value: repeat } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D uA; uniform sampler2D uB; uniform float uMix; uniform float uFrame; uniform vec2 uRep; varying vec2 vUv; ${BAYER_GLSL}
      void main(){ vec2 u = vUv*uRep; ${frames > 1 ? 'u.x = fract(u.x)*0.5 + uFrame*0.5; u.y = fract(u.y);' : 'u = fract(u);'}
        vec4 a = texture2D(uA,u); vec4 b = texture2D(uB,u); vec4 c = (uMix > bayer(gl_FragCoord.xy)) ? b : a; if (c.a < 0.5) discard; gl_FragColor = vec4(c.rgb,1.0); }`,
  });
}

interface ThemeTex { floor: THREE.Texture; moat: THREE.Texture; cliff: THREE.Texture; sky: THREE.Texture; props: Map<string, { art: PropArt; tex: THREE.Texture }> }
interface PropInst { mesh: THREE.Mesh; shadow: THREE.Mesh; ang: number; r: number; art: PropArt; vis: number; frames: number; mat: THREE.ShaderMaterial; base: number }

export class Environment {
  readonly group = new THREE.Group();
  readonly sky: THREE.Mesh;
  private floorMat = dissolveMat(2, new THREE.Vector2(1, 1));
  private moatMat = dissolveMat(2, new THREE.Vector2(6, 6));
  private cliffMat = dissolveMat(1, new THREE.Vector2(10, 1));
  private skyMat: THREE.ShaderMaterial;
  private cache = new Map<ThemeId, ThemeTex>();
  private cur: ThemeId = 'psychic'; private next: ThemeId | null = null; private mixT = 0; private swapped = false;
  private props: PropInst[] = [];
  private ambient!: THREE.Points; private ambPos!: Float32Array; private ambVel!: Float32Array; private ambCount = 0;
  private ambMat!: THREE.ShaderMaterial;
  private shadowTex = paintShadow(32, 16).texture();
  private time = 0; private quality: QualityId = 'medium';

  constructor(private rtH: () => number) {
    const g = this.group;
    // bầu trời (quad toàn màn hình vẽ đầu tiên)
    this.skyMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { uA: { value: null }, uB: { value: null }, uMix: { value: 0 }, uOff: { value: 0 }, uRtH: { value: 270 } },
      vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.9999, 1.0); }',
      fragmentShader: `uniform sampler2D uA; uniform sampler2D uB; uniform float uMix; uniform float uOff; uniform float uRtH; ${BAYER_GLSL}
        void main(){ vec2 p = vec2(fract((gl_FragCoord.x + uOff)/${SKY_W}.0), max(1.0 - (uRtH - gl_FragCoord.y + 0.5)/${SKY_H}.0, 0.5/${SKY_H}.0)); // kẹp mép dưới: màn cao hơn bầu trời thì kéo dài hàng chân trời, không lặp lại (tránh đường nối)
          vec4 a = texture2D(uA,p); vec4 b = texture2D(uB,p); gl_FragColor = vec4(((uMix > bayer(gl_FragCoord.xy)) ? b : a).rgb, 1.0); }`,
    });
    this.sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.skyMat); this.sky.frustumCulled = false; this.sky.renderOrder = -1000;
    // sàn, vách đá, hào
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_WORLD, FLOOR_WORLD), this.floorMat); floor.rotation.x = -Math.PI / 2; floor.position.y = 0;
    const cliff = new THREE.Mesh(new THREE.CylinderGeometry(ARENA_R, ARENA_R * 0.82, 5.2, 40, 1, true), this.cliffMat); cliff.position.y = -2.6;
    const moat = new THREE.Mesh(new THREE.CircleGeometry(34, 48), this.moatMat); moat.rotation.x = -Math.PI / 2; moat.position.y = -5.2;
    // vòng viền sàn: ép sàn nằm trên một đĩa che mép (tránh lộ khe do hình vuông)
    g.add(moat, cliff, floor);
    this.buildAmbient();
  }

  // ---------- chất liệu từng chủ đề ----------
  private tex(id: ThemeId): ThemeTex {
    let t = this.cache.get(id);
    if (!t) {
      const th = THEMES[id], seed = [...id].reduce((s, c) => s + c.charCodeAt(0), 0);
      t = { floor: paintFloor(th, seed).texture(), moat: paintMoat(th, seed).texture(true), cliff: paintCliff(th, seed).texture(true), sky: paintSky(th, SKY_W, SKY_H, seed).texture(true), props: new Map() };
      for (const k of new Set(th.props)) { const art = paintProp(k, th, seed + k.length); t.props.set(k, { art, tex: art.px.texture() }); }
      this.cache.set(id, t);
    }
    return t;
  }
  private bind(a: ThemeId, b: ThemeId) {
    const A = this.tex(a), B = this.tex(b);
    this.floorMat.uniforms.uA.value = A.floor; this.floorMat.uniforms.uB.value = B.floor;
    this.moatMat.uniforms.uA.value = A.moat; this.moatMat.uniforms.uB.value = B.moat;
    this.cliffMat.uniforms.uA.value = A.cliff; this.cliffMat.uniforms.uB.value = B.cliff;
    this.skyMat.uniforms.uA.value = A.sky; this.skyMat.uniforms.uB.value = B.sky;
  }
  get theme(): ThemeId { return this.next ?? this.cur; }
  setQuality(q: QualityId) { this.quality = q; this.buildAmbient(); this.buildProps(this.cur); }
  setTheme(id: ThemeId, instant = false) {
    if (id === this.theme && !instant) return;
    if (instant) { this.cur = id; this.next = null; this.mixT = 0; this.bind(id, id); this.setMix(0); this.buildProps(id); this.buildAmbient(); return; }
    if (this.next) this.cur = this.mixT > 0.5 ? this.next : this.cur;
    this.next = id; this.mixT = 0; this.swapped = false; this.bind(this.cur, id);
  }
  private setMix(m: number) { for (const u of [this.floorMat, this.moatMat, this.cliffMat, this.skyMat]) u.uniforms.uMix.value = m; }

  // ---------- đạo cụ ----------
  private clearProps() { for (const p of this.props) { this.group.remove(p.mesh, p.shadow); p.mat.dispose(); } this.props = []; }
  private buildProps(id: ThemeId) {
    this.clearProps();
    const th = THEMES[id], T = this.tex(id), R = seededRng(id.length * 31 + 7);
    const count = Math.round(14 * QUALITY[this.quality].props);
    for (let i = 0; i < count; i++) {
      const kind = th.props[i % th.props.length]; const pa = T.props.get(kind)!;
      const ang = (i / count) * Math.PI * 2 + R() * 0.2, r = ARENA_R - 0.5 + R() * 1.4 - (kind === 'rock' ? 2 : 0);
      const frames = pa.art.frames;
      const mat = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { uMap: { value: pa.tex }, uF: { value: 0 }, uN: { value: frames }, uAlpha: { value: 1 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: 'uniform sampler2D uMap; uniform float uF; uniform float uN; varying vec2 vUv; void main(){ vec4 c=texture2D(uMap, vec2((vUv.x+uF)/uN, vUv.y)); if(c.a<0.5) discard; gl_FragColor=vec4(c.rgb,1.0); }',
      });
      const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, 0.5, 0);
      const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5), new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, opacity: 0.5, alphaTest: 0.5, depthWrite: false }));
      sh.rotation.x = -Math.PI / 2; sh.renderOrder = 1;
      mesh.position.set(Math.cos(ang) * r, 0, Math.sin(ang) * r); sh.position.set(mesh.position.x, 0.03, mesh.position.z);
      this.group.add(mesh, sh);
      this.props.push({ mesh, shadow: sh, ang, r, art: pa.art, vis: 1, frames, mat, base: 1 + R() * 0.25 });
    }
  }

  // ---------- hạt môi trường ----------
  private buildAmbient() {
    if (this.ambient) { this.group.remove(this.ambient); this.ambient.geometry.dispose(); }
    const th = THEMES[this.next ?? this.cur]; const n = Math.round(160 * QUALITY[this.quality].ambient); this.ambCount = n;
    this.ambPos = new Float32Array(n * 3); this.ambVel = new Float32Array(n * 3); const R = Math.random;
    for (let i = 0; i < n; i++) { this.ambPos[i * 3] = (R() - 0.5) * 44; this.ambPos[i * 3 + 1] = R() * 16; this.ambPos[i * 3 + 2] = (R() - 0.5) * 44; this.ambVel[i * 3] = R(); this.ambVel[i * 3 + 1] = R(); this.ambVel[i * 3 + 2] = R(); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.ambPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.ambMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uSize: { value: AMBIENT_SIZE[th.ambient] }, uColor: { value: new THREE.Color(th.ambientColor) } },
      vertexShader: 'uniform float uSize; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_PointSize=uSize; }',
      fragmentShader: 'uniform vec3 uColor; void main(){ gl_FragColor=vec4(uColor,1.0); }',
    });
    this.ambient = new THREE.Points(geo, this.ambMat); this.ambient.frustumCulled = false; this.group.add(this.ambient);
  }
  private stepAmbient(dt: number, kind: string) {
    const p = this.ambPos, v = this.ambVel, t = this.time;
    for (let i = 0; i < this.ambCount; i++) {
      const k = i * 3; const s = 0.6 + v[k + 1] * 0.8;
      switch (kind) {
        case 'snow': p[k + 1] -= dt * 2.2 * s; p[k] += Math.sin(t * 0.8 + v[k] * 6) * dt * 0.8; break;
        case 'ember': p[k + 1] += dt * 2.6 * s; p[k] += Math.sin(t * 1.5 + v[k] * 6) * dt * 0.9; break;
        case 'bubble': p[k + 1] += dt * 1.4 * s; p[k] += Math.sin(t * 2 + v[k] * 9) * dt * 0.7; break;
        case 'star': p[k + 1] += Math.sin(t * 0.6 + v[k] * 9) * dt * 0.3; break;
        case 'feather': p[k + 1] -= dt * 0.9 * s; p[k] += Math.sin(t * 1.1 + v[k] * 6) * dt * 1.6; break;
        default: p[k + 1] += dt * 0.8 * s; p[k + 2] += Math.sin(t + v[k] * 6) * dt * 0.7;
      }
      if (p[k + 1] > 16) p[k + 1] = 0; if (p[k + 1] < 0) p[k + 1] = 16;
    }
    (this.ambient.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }

  // ---------- cập nhật ----------
  update(dt: number, yaw: number, elev: number, rtH: number) {
    this.time += dt;
    this.skyMat.uniforms.uRtH.value = rtH; this.skyMat.uniforms.uOff.value = yaw * 160;
    if (this.next) {
      this.mixT += dt / 1.8; const m = Math.min(1, this.mixT);
      this.setMix(m);
      if (m >= 0.5 && !this.swapped) { this.swapped = true; this.buildProps(this.next); const th = THEMES[this.next]; this.ambMat.uniforms.uColor.value.set(th.ambientColor); this.ambMat.uniforms.uSize.value = AMBIENT_SIZE[th.ambient]; }
      if (m >= 1) { this.cur = this.next; this.next = null; this.mixT = 0; this.bind(this.cur, this.cur); this.setMix(0); }
    }
    // water/lava: đổi khung 2 lần/giây (bước rời rạc)
    const fr = QUALITY[this.quality].waterAnim ? Math.floor(this.time * 2) & 1 : 0;
    this.floorMat.uniforms.uFrame.value = fr; this.moatMat.uniforms.uFrame.value = fr;
    this.stepAmbient(dt, THEMES[this.next && this.swapped ? this.next : this.cur].ambient);
    // đạo cụ: billboard theo yaw, bù co dọc theo độ nghiêng, ẩn phía gần camera (không đè HUD)
    const sq = 1 / Math.cos(elev); const cx = Math.sin(yaw), cz = Math.cos(yaw);
    const trans = this.next ? (this.swapped ? (this.mixT - 0.5) * 2 : 1 - this.mixT * 2) : 1; const tq = Math.max(0, Math.min(1, Math.round(trans * 4) / 4));
    for (const p of this.props) {
      const dot = Math.cos(p.ang) * cx + Math.sin(p.ang) * cz;
      const want = (dot > 0.35 ? 0 : 1) * tq; p.vis += Math.sign(want - p.vis) * Math.min(Math.abs(want - p.vis), dt * 3);
      const v = Math.round(p.vis * 4) / 4; const s = PXW * p.base * 1.1;
      p.mesh.rotation.y = yaw; p.mesh.visible = v > 0; p.shadow.visible = v > 0;
      p.mesh.scale.set(p.art.w * s, p.art.h * s * sq * v, 1); p.shadow.scale.set(p.art.w * s * 1.2, p.art.w * s * 0.7, 1);
      p.mat.uniforms.uF.value = p.frames > 1 ? Math.floor(this.time * 8 + p.ang * 3) % p.frames : 0;
    }
  }
}
