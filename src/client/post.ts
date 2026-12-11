// Dựng hình ở độ phân giải thấp (1 pixel nội bộ = 1 pixel sprite), phóng to nearest bằng CSS. Bloom nhẹ CHỈ cho lớp VFX (layer 1).
import * as THREE from 'three';

const FS_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const BLUR = `uniform sampler2D uTex; uniform vec2 uDir; varying vec2 vUv;
  void main(){ vec4 c = texture2D(uTex,vUv)*0.294 + (texture2D(uTex,vUv+uDir)+texture2D(uTex,vUv-uDir))*0.235 + (texture2D(uTex,vUv+uDir*2.0)+texture2D(uTex,vUv-uDir*2.0))*0.118; gl_FragColor = c; }`;
const COMP = `uniform sampler2D uMain; uniform sampler2D uBloom; uniform float uAmt; varying vec2 vUv;
  void main(){ vec4 m = texture2D(uMain,vUv); vec3 b = texture2D(uBloom,vUv).rgb; gl_FragColor = vec4(m.rgb + b*uAmt, 1.0); }`;

export class Post {
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private rtMain!: THREE.WebGLRenderTarget; private rtV!: THREE.WebGLRenderTarget; private rtA!: THREE.WebGLRenderTarget; private rtB!: THREE.WebGLRenderTarget;
  private blur = new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: BLUR, uniforms: { uTex: { value: null }, uDir: { value: new THREE.Vector2() } }, depthTest: false });
  private comp = new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: COMP, uniforms: { uMain: { value: null }, uBloom: { value: null }, uAmt: { value: 0.55 } }, depthTest: false });
  bloom = true;
  set amt(v: number) { this.comp.uniforms.uAmt.value = v; }

  constructor(private r: THREE.WebGLRenderer) { this.scene.add(this.quad); }
  setSize(w: number, h: number) {
    for (const t of [this.rtMain, this.rtV, this.rtA, this.rtB]) t?.dispose();
    const opt = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.HalfFloatType, depthBuffer: true };
    this.rtMain = new THREE.WebGLRenderTarget(w, h, opt);
    const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1); const lin = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: THREE.HalfFloatType, depthBuffer: true };
    this.rtV = new THREE.WebGLRenderTarget(hw, hh, lin);
    this.rtA = new THREE.WebGLRenderTarget(hw, hh, { ...lin, depthBuffer: false }); this.rtB = new THREE.WebGLRenderTarget(hw, hh, { ...lin, depthBuffer: false });
  }
  private pass(mat: THREE.Material, target: THREE.WebGLRenderTarget | null) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene: THREE.Scene, camera: THREE.Camera) {
    const r = this.r;
    camera.layers.enableAll();
    if (!this.bloom) { r.setRenderTarget(null); r.render(scene, camera); return; }
    r.setRenderTarget(this.rtMain); r.clear(); r.render(scene, camera);
    // lớp VFX riêng -> làm mờ -> cộng nhẹ lên ảnh chính
    camera.layers.set(1); r.setRenderTarget(this.rtV); r.setClearColor(0x000000, 1); r.clear(); r.render(scene, camera); camera.layers.enableAll();
    this.blur.uniforms.uTex.value = this.rtV.texture; this.blur.uniforms.uDir.value.set(1 / this.rtV.width, 0); this.pass(this.blur, this.rtA);
    this.blur.uniforms.uTex.value = this.rtA.texture; this.blur.uniforms.uDir.value.set(0, 1 / this.rtV.height); this.pass(this.blur, this.rtB);
    this.blur.uniforms.uTex.value = this.rtB.texture; this.blur.uniforms.uDir.value.set(1.5 / this.rtV.width, 0); this.pass(this.blur, this.rtA);
    this.comp.uniforms.uMain.value = this.rtMain.texture; this.comp.uniforms.uBloom.value = this.rtA.texture;
    this.pass(this.comp, null);
  }
}
