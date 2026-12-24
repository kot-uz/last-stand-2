import * as THREE from 'three';

export const enum Shape { Glow = 0, Dot = 1, Smoke = 2, Ring = 3, Star = 4, Splat = 5, Scorch = 6, Streak = 7, Target = 8, Chevron = 9, Box = 10 }
export const enum Mode { Billboard = 0, Ground = 1, Streak = 2, GroundStreak = 3 }

const STRIDE = 16;

/** shared by all quad batches */
export const Q = {
  uFog: { value: new THREE.Color() },
  uFogR: { value: new THREE.Vector2(60, 120) },
  /** brightness of non-additive quads (scene light level) */
  uDim: { value: new THREE.Color(1, 1, 1) },
  uTime: { value: 0 },
};

const VERT = /* glsl */ `
attribute vec3 iP; attribute vec3 iX; attribute vec4 iD; attribute vec4 iC; attribute vec2 iM;
varying vec2 vUv; varying vec4 vC; varying float vAdd; varying float vShape; varying float vSeed; varying float vDepth;
void main() {
  vUv = position.xy * 2.; vC = iC; vAdd = iM.y; vShape = iD.w; vSeed = iD.z;
  vec3 w = iP;
  float s = sin(iD.z), c = cos(iD.z);
  vec2 q = position.xy * iD.xy;
  vec2 rq = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
  vec4 mv;
  if (iM.x < .5) { mv = viewMatrix * vec4(w, 1.); mv.xy += rq; }
  else if (iM.x < 1.5) { w += vec3(rq.x, 0., -rq.y); mv = viewMatrix * vec4(w, 1.); }
  else {
    vec3 dir = normalize(iX), toCam = iM.x < 2.5 ? normalize(cameraPosition - w) : vec3(0., 1., 0.);
    vec3 side = normalize(cross(dir, toCam));
    w += side * position.x * iD.x + iX * position.y;
    mv = viewMatrix * vec4(w, 1.);
  }
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
varying vec2 vUv; varying vec4 vC; varying float vAdd; varying float vShape; varying float vSeed; varying float vDepth;
uniform vec3 uFog; uniform vec2 uFogR; uniform vec3 uDim; uniform float uTime;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
void main() {
  float r = length(vUv), a = 1.;
  vec3 col = vC.rgb;
  if (vShape < .5) { a = max(0., 1. - r); a = a * a * (1. + a); }
  else if (vShape < 1.5) a = smoothstep(1., .8, r);
  else if (vShape < 2.5) { float k = n(vUv * 2.2 + vSeed * 7.) * .6 + n(vUv * 5. - vSeed * 3.) * .4; a = smoothstep(1., .25, r + (k - .5) * .9) * .85; col *= .75 + k * .5; }
  else if (vShape < 3.5) a = smoothstep(1., .93, r) * smoothstep(.72, .93, r);
  else if (vShape < 4.5) { vec2 q = abs(vUv); a = smoothstep(.16, .0, q.x * q.y * 4. + r * r * .12) * smoothstep(1., .7, r); }
  else if (vShape < 5.5) { float an = atan(vUv.y, vUv.x); float k = n(vec2(cos(an), sin(an)) * 3.2 + vSeed * 11.); float k2 = n(vUv * 7. + vSeed * 5.);
    a = smoothstep(.06, -.04, r - .28 - k * .55) + smoothstep(.74, .78, k2) * smoothstep(1., .8, r); a = min(1., a); col *= .7 + .5 * n(vUv * 4. + vSeed); }
  else if (vShape < 6.5) { float k = n(vUv * 4. + vSeed * 9.); a = smoothstep(1., .1, r + (k - .5) * .5); }
  else if (vShape < 7.5) { float x = 1. - abs(vUv.x); float y = (vUv.y + 1.) * .5; a = x * x * smoothstep(0., .6, y) * smoothstep(1., .92, y); }
  else if (vShape < 8.5) a = max(smoothstep(.06, .02, abs(r - .93)), (1. - step(1., r)) * (.22 + .1 * sin(uTime * 14.)));
  else if (vShape < 9.5) { float d = abs(vUv.y - .35 + abs(vUv.x) * .9); a = smoothstep(.28, .22, d) * step(abs(vUv.x), .85); }
  a *= vC.a;
  if (a < .004) discard;
  float f = smoothstep(uFogR.x, uFogR.y, vDepth);
  col = vAdd > .5 ? col * (1. - f) : mix(col * uDim, uFog, f);
  gl_FragColor = vec4(col * a, vAdd > .5 ? 0. : a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** One draw call for any number of glows, puffs, rings, tracers and ground decals (premultiplied blending). */
export class Quads {
  mesh: THREE.Mesh;
  n = 0;
  private d: Float32Array;
  private ib: THREE.InstancedInterleavedBuffer;
  private geo: THREE.InstancedBufferGeometry;

  constructor(private cap: number, order: number, ground = false) {
    this.d = new Float32Array(cap * STRIDE);
    this.ib = new THREE.InstancedInterleavedBuffer(this.d, STRIDE);
    this.ib.setUsage(THREE.DynamicDrawUsage);
    const g = (this.geo = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (name: string, size: number, off: number) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(this.ib, size, off));
    at('iP', 3, 0); at('iX', 3, 3); at('iD', 4, 6); at('iC', 4, 10); at('iM', 2, 14);
    const m = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, uniforms: Q, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      polygonOffset: ground, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
  }
  begin() { this.n = 0; }
  put(shape: Shape, mode: Mode, x: number, y: number, z: number, w: number, h: number, rot: number, c: THREE.Color, a: number, add = false, boost = 1, ax = 0, ay = 0, az = 0) {
    if (this.n >= this.cap) return;
    const d = this.d, i = this.n++ * STRIDE;
    d[i] = x; d[i + 1] = y; d[i + 2] = z; d[i + 3] = ax; d[i + 4] = ay; d[i + 5] = az;
    d[i + 6] = w; d[i + 7] = h; d[i + 8] = rot; d[i + 9] = shape;
    d[i + 10] = c.r * boost; d[i + 11] = c.g * boost; d[i + 12] = c.b * boost; d[i + 13] = a;
    d[i + 14] = mode; d[i + 15] = add ? 1 : 0;
  }
  end() {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    this.ib.clearUpdateRanges();
    this.ib.addUpdateRange(0, this.n * STRIDE);
    this.ib.needsUpdate = true;
  }
}
