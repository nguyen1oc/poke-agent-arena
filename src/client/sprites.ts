// Sprite PMD dạng billboard: sheet nhiều hàng (hướng) x nhiều cột (khung). Lọc nearest + alpha test.
import * as THREE from 'three';

export interface AnimDef { file: string; fw: number; fh: number; cols: number; rows: number; durations: number[]; hitFrame: number | null }
interface FormData { anims: Record<string, AnimDef>; shadow: number }
export interface SheetInfo { tex: THREE.Texture; def: AnimDef; ground: number; top: number; hitTime: number; total: number; frameStart: number[] }

export const PX = 0.11; // đơn vị thế giới trên mỗi pixel sprite

const vert = /* glsl */ `
varying vec2 vUv; varying vec2 vLocal;
uniform vec4 uRect; // x,y,w,h trong UV
void main() {
  vUv = uRect.xy + uv * uRect.zw; vLocal = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const frag = /* glsl */ `
uniform sampler2D uMap; uniform vec3 uTint; uniform float uTintAmt; uniform float uAlpha; uniform vec4 uRect; uniform vec2 uTexel;
uniform vec3 uRim; uniform float uRimAmt; uniform float uDissolve;
varying vec2 vUv; varying vec2 vLocal;
float bayer4(vec2 p){ vec2 q=floor(mod(p,4.0)); float i=q.y*4.0+q.x; float r=0.5; if(i<1.)r=0.;else if(i<2.)r=8.;else if(i<3.)r=2.;else if(i<4.)r=10.;else if(i<5.)r=12.;else if(i<6.)r=4.;else if(i<7.)r=14.;else if(i<8.)r=6.;else if(i<9.)r=3.;else if(i<10.)r=11.;else if(i<11.)r=1.;else if(i<12.)r=9.;else if(i<13.)r=15.;else if(i<14.)r=7.;else if(i<15.)r=13.;else r=5.; return (r+0.5)/16.; }
float aAt(vec2 uv){ if(uv.x<uRect.x||uv.y<uRect.y||uv.x>uRect.x+uRect.z||uv.y>uRect.y+uRect.w) return 0.0; return texture2D(uMap,uv).a; }
void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.5) discard;
  if (uDissolve > 0.0 && (bayer4(gl_FragCoord.xy) + (1.0 - vLocal.y) * 0.5) < uDissolve * 1.5) discard;
  vec3 rgb = c.rgb;
  if (uRimAmt > 0.0) { float e = (aAt(vUv + vec2(-uTexel.x,0.0)) < 0.5 || aAt(vUv + vec2(0.0,uTexel.y)) < 0.5) ? 1.0 : 0.0; rgb = mix(rgb, uRim, e * uRimAmt); }
  rgb = mix(rgb, uTint, uTintAmt);
  gl_FragColor = vec4(rgb, uAlpha);
}`;

export class SpriteLib {
  private forms = new Map<number, Promise<FormData>>();
  private sheets = new Map<string, Promise<SheetInfo>>();
  private ready = new Map<string, SheetInfo>();
  private loader = new THREE.TextureLoader();

  form(dex: number): Promise<FormData> {
    let p = this.forms.get(dex);
    if (!p) {
      const id = String(dex).padStart(4, '0');
      p = fetch(`/sprites/${id}/anim.json`).then((r) => r.json());
      this.forms.set(dex, p);
    }
    return p;
  }
  /** Lấy sheet đã tải xong (hoặc null nếu chưa); đồng thời kích hoạt tải nếu chưa có. */
  get(dex: number, anim: string): SheetInfo | null {
    const k = dex + ':' + anim;
    const r = this.ready.get(k);
    if (r) return r;
    if (!this.sheets.has(k)) {
      const p = this.load(dex, anim);
      this.sheets.set(k, p);
      p.then((s) => this.ready.set(k, s)).catch(() => {});
    }
    return null;
  }
  preload(dex: number, anims: string[]) { for (const a of anims) this.get(dex, a); }

  private async load(dex: number, anim: string): Promise<SheetInfo> {
    const f = await this.form(dex);
    const def = f.anims[anim];
    const id = String(dex).padStart(4, '0');
    const tex = await this.loader.loadAsync(`/sprites/${id}/${def.file}`);
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
    tex.colorSpace = THREE.NoColorSpace;
    const { ground, top } = this.measureGround(tex.image as HTMLImageElement, def);
    const frameStart: number[] = []; let acc = 0;
    for (const d of def.durations) { frameStart.push(acc / 60); acc += d; }
    const hitTime = def.hitFrame !== null && def.hitFrame < frameStart.length ? frameStart[def.hitFrame] : acc / 60 * 0.5;
    return { tex, def, ground, top, hitTime, total: acc / 60, frameStart };
  }

  /** Đường chân (pixel, tính từ đỉnh khung) = trung vị đáy bbox của các khung -> mọi anim căn cùng một mặt đất. */
  private measureGround(img: HTMLImageElement, def: AnimDef): { ground: number; top: number } {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0);
    const data = g.getImageData(0, 0, c.width, c.height).data;
    const bottoms: number[] = []; const tops: number[] = [];
    for (let r = 0; r < Math.min(def.rows, 8); r++) {
      for (let col = 0; col < def.cols; col++) {
        let bot = -1, top = -1;
        for (let y = def.fh - 1; y >= 0 && bot < 0; y--) {
          for (let x = 0; x < def.fw; x++) {
            if (data[(((r * def.fh + y) * c.width) + col * def.fw + x) * 4 + 3] > 40) { bot = y + 1; break; }
          }
        }
        for (let y = 0; y < def.fh && top < 0; y++) {
          for (let x = 0; x < def.fw; x++) {
            if (data[(((r * def.fh + y) * c.width) + col * def.fw + x) * 4 + 3] > 40) { top = y; break; }
          }
        }
        if (bot > 0) { bottoms.push(bot); tops.push(top); }
      }
    }
    bottoms.sort((a, b) => a - b); tops.sort((a, b) => a - b);
    return { ground: bottoms.length ? bottoms[bottoms.length >> 1] : def.fh * 0.7, top: tops.length ? tops[tops.length >> 1] : 0 };
  }
}

/** Một sprite billboard (yaw-only). Gốc tại chân. */
export class SpriteActor {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  dex = 0; anim = 'Idle'; t = 0; loop = true; done = false; speed = 1;
  baseScale = 1; yFix = 1; /** bù co dọc do camera nghiêng: 1/cos(elev) */
  /** lệch pha (giây) cho anim lặp: mỗi sinh vật một pha riêng nên không đồng bộ; nhấc lên (pixel sprite) cho nhún/nhảy; hàng hướng vừa dùng (để kiểm tra). */
  phase = 0; lift = 0; lastRow = 0; frames = 0;

  constructor(private lib: SpriteLib) {
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.translate(0, 0.5, 0);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, transparent: false, side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: null }, uRect: { value: new THREE.Vector4(0, 0, 1, 1) },
        uTint: { value: new THREE.Color(1, 1, 1) }, uTintAmt: { value: 0 }, uAlpha: { value: 1 },
        uTexel: { value: new THREE.Vector2(0.01, 0.01) }, uRim: { value: new THREE.Color(0.8, 0.9, 1) }, uRimAmt: { value: 0.4 }, uDissolve: { value: 0 },
      },
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
  }
  play(anim: string, loop: boolean, speed = 1) {
    if (this.anim === anim && this.loop === loop && !this.done) return;
    this.anim = anim; this.loop = loop; this.t = 0; this.done = false; this.speed = speed;
  }
  /** Thời điểm (giây) đòn đánh trúng của anim hiện tại. */
  hitTime(anim: string): number { return this.lib.get(this.dex, anim)?.hitTime ?? 0.25; }
  setRim(c: THREE.Color, amt: number) { this.mat.uniforms.uRim.value.copy(c); this.mat.uniforms.uRimAmt.value = amt; }
  setDissolve(d: number) { this.mat.uniforms.uDissolve.value = d; }
  setTint(c: number | string, amt: number) { this.mat.uniforms.uTint.value.set(c); this.mat.uniforms.uTintAmt.value = amt; }

  /** facingRow: 0..7 (0 = nhìn về phía người xem, theo chiều ngược kim đồng hồ trên màn hình). */
  update(dt: number, row: number) {
    const sh = this.lib.get(this.dex, this.anim);
    if (!sh) { return; }
    this.t += dt * this.speed;
    let t = this.t;
    if (this.loop) t = sh.total > 0 ? (t + this.phase) % sh.total : 0;
    else if (t >= sh.total) { t = Math.max(0, sh.total - 1e-4); this.done = true; }
    let fi = 0;
    for (let i = 0; i < sh.frameStart.length; i++) if (sh.frameStart[i] <= t) fi = i;
    const { def } = sh;
    const W = def.cols * def.fw, H = def.rows * def.fh;
    const r = def.rows >= 8 ? row : 0; this.lastRow = r; this.frames = def.cols;
    this.mat.uniforms.uMap.value = sh.tex;
    (this.mat.uniforms.uRect.value as THREE.Vector4).set((fi * def.fw) / W, 1 - ((r + 1) * def.fh) / H, def.fw / W, def.fh / H);
    this.mat.uniforms.uTexel.value.set(1 / W, 1 / H);
    this.mesh.scale.set(def.fw * PX * this.baseScale, def.fh * PX * this.baseScale * this.yFix, 1);
    this.mesh.position.y = (-(def.fh - sh.ground) + this.lift) * PX * this.baseScale * this.yFix;
    this.mesh.visible = true;
  }
}
