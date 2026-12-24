import * as THREE from 'three';
import { VIEW_W } from '../sim/world';

/** world units per simulation pixel: 20 px = 1 unit (~1 m) */
export const S = 1 / 20;
export const wx = (x: number) => (x - VIEW_W / 2) * S;
export const wz = (y: number) => y * S;

// ───────────────────────── primitives (cached) ─────────────────────────

const geos = new Map<string, THREE.BufferGeometry>();
function geo(key: string, mk: () => THREE.BufferGeometry) {
  let g = geos.get(key);
  if (!g) geos.set(key, (g = mk()));
  return g;
}
/** Box with bevelled edges: 24 vertices / 44 triangles, shading interpolates across the bevels so it looks rounded. */
function bevelBox(w: number, h: number, d: number, r: number) {
  const H = [w / 2, h / 2, d / 2], pos: number[] = [], nor: number[] = [], idx: number[] = [];
  // vertex id: corner (3 sign bits) * 3 + face axis
  for (let c = 0; c < 8; c++) for (let a = 0; a < 3; a++) for (let k = 0; k < 3; k++) {
    const s = (c >> k) & 1 ? 1 : -1;
    pos.push(s * (H[k] - (k === a ? 0 : r)));
    nor.push(k === a ? s : 0);
  }
  const tri = (a: number, b: number, c: number) => {
    const P = (i: number) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    const A = P(a), n = P(b).sub(A).cross(P(c).sub(A));
    if (n.dot(A.add(P(b)).add(P(c))) < 0) idx.push(a, c, b); else idx.push(a, b, c);
  };
  for (let a = 0; a < 3; a++) {
    const u = (a + 1) % 3, v = (a + 2) % 3;
    for (const s of [0, 1]) {
      const q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => ((s << a) | (i << u) | (j << v)) * 3 + a);
      tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]);
    }
    // edges parallel to axis a join faces u and v
    for (const i of [0, 1]) for (const j of [0, 1]) {
      const c0 = (i << u) | (j << v), c1 = c0 | (1 << a);
      tri(c0 * 3 + u, c0 * 3 + v, c1 * 3 + v); tri(c0 * 3 + u, c1 * 3 + v, c1 * 3 + u);
    }
  }
  for (let c = 0; c < 8; c++) tri(c * 3, c * 3 + 1, c * 3 + 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
export const box = (w: number, h: number, d: number, r = 0.05) =>
  geo(`b${w},${h},${d},${r}`, () => (r > 0 ? bevelBox(w, h, d, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d)));
export const sph = (r: number, seg = 12) => geo(`s${r},${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(5, Math.round(seg * 0.7))));
/** upper part of a sphere, t = fraction of the polar angle */
export const dome = (r: number, t = 0.5, seg = 12) => geo(`d${r},${t},${seg}`, () => new THREE.SphereGeometry(r, seg, 6, 0, Math.PI * 2, 0, Math.PI * t));
export const caps = (r: number, len: number, seg = 8) => geo(`c${r},${len},${seg}`, () => new THREE.CapsuleGeometry(r, len, 2, seg));
export const cyl = (rt: number, rb: number, h: number, seg = 12) => geo(`y${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
export const cone = (r: number, h: number, seg = 10) => geo(`n${r},${h},${seg}`, () => new THREE.ConeGeometry(r, h, seg));
export const torus = (r: number, t: number, seg = 16) => geo(`t${r},${t},${seg}`, () => new THREE.TorusGeometry(r, t, 6, seg));
/** gable roof prism: width along x, depth along z */
export const roof = (w: number, h: number, d: number) => geo(`r${w},${h},${d}`, () => {
  const a = w / 2, c = d / 2;
  const v = [
    [-a, 0, c], [a, 0, c], [0, h, c], [a, 0, -c], [-a, 0, -c], [0, h, -c],
  ];
  const f = [[0, 1, 2], [3, 4, 5], [1, 3, 5], [1, 5, 2], [4, 0, 2], [4, 2, 5], [0, 4, 3], [0, 3, 1]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(f.flatMap(t => t.flatMap(i => v[i])), 3));
  g.computeVertexNormals();
  return g;
});

// ───────────────────────── geometry builder ─────────────────────────

/** Animated part ids, interpreted by the vertex shader. */
export const enum Part { Body = 0, LegL = 1, LegR = 2, ArmL = 3, ArmR = 4, Head = 5, Sway = 6, Spin = 7 }

export interface AddOpts {
  p?: [number, number, number];
  r?: [number, number, number];
  s?: number | [number, number, number];
  part?: Part;
  piv?: [number, number, number];
  /** emissive strength: 0 = lit normally */
  em?: number;
  /** darkening toward the bottom of the piece (fake ambient occlusion) */
  ao?: number;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _c = new THREE.Color();
const _n3 = new THREE.Matrix3();

/** Merges coloured primitives into one geometry with the attributes used by the universal material. */
export class Builder {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private info: number[] = [];
  private piv: number[] = [];
  private idx: number[] = [];
  /** defaults applied to every following add() */
  def: AddOpts = {};

  add(g: THREE.BufferGeometry, color: string, o: AddOpts = {}): this {
    o = { ...this.def, ...o };
    const s = o.s ?? 1;
    _m.compose(
      _p.set(...(o.p ?? [0, 0, 0])),
      _q.setFromEuler(_e.set(...(o.r ?? [0, 0, 0]))),
      typeof s === 'number' ? _s.setScalar(s) : _s.set(...s),
    );
    _n3.getNormalMatrix(_m);
    const P = g.getAttribute('position'), N = g.getAttribute('normal'), I = g.index;
    const base = this.pos.length / 3;
    _c.set(color);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(_m);
      this.pos.push(_v.x, _v.y, _v.z);
      lo = Math.min(lo, _v.y); hi = Math.max(hi, _v.y);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n3).normalize();
      this.nor.push(_v.x, _v.y, _v.z);
    }
    const ao = o.em ? 0 : o.ao ?? 0.22;
    const pv = o.piv ?? [0, 0, 0];
    for (let i = 0; i < P.count; i++) {
      const k = 1 - ao * (1 - (this.pos[(base + i) * 3 + 1] - lo) / (hi - lo || 1));
      this.col.push(_c.r * k, _c.g * k, _c.b * k);
      this.info.push(o.part ?? 0, o.em ?? 0);
      this.piv.push(...pv);
    }
    if (I) for (let i = 0; i < I.count; i++) this.idx.push(base + I.getX(i));
    else for (let i = 0; i < P.count; i++) this.idx.push(base + i);
    return this;
  }

  /** capsule limb between two points */
  limb(a: [number, number, number], b: [number, number, number], r: number, color: string, o: AddOpts = {}, seg = 7) {
    const va = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(va);
    const len = d.length();
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
    va.addScaledVector(d, 0.5);
    return this.add(caps(r, Math.round(len * 100) / 100, seg), color, { ...o, p: [va.x, va.y, va.z], r: [e.x, e.y, e.z] });
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aInfo', new THREE.Float32BufferAttribute(this.info, 2));
    g.setAttribute('aPiv', new THREE.Float32BufferAttribute(this.piv, 3));
    g.setIndex(this.idx);
    return g;
  }
}

// ───────────────────────── universal material ─────────────────────────

/** shared by every material of the scene */
export const G = {
  uTime: { value: 0 },
  uRim: { value: new THREE.Color(0.3, 0.3, 0.35) },
  uEm: { value: 1 },
};

/** legs swing, arms swing, vertical bob, body roll */
export type Rig = [number, number, number, number];

const VERT_PARS = /* glsl */ `
attribute vec2 aInfo;
attribute vec3 aPiv;
attribute vec4 iA; // phase, flash, animation amount, alpha
attribute vec4 iT; // tint rgb, amount
uniform vec4 uRig;
uniform float uTime;
varying vec4 vTint;
varying vec3 vFx; // flash, alpha, emissive
mat3 rotX(float a) { float s = sin(a), c = cos(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
mat3 rotZ(float a) { float s = sin(a), c = cos(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
mat3 rotY(float a) { float s = sin(a), c = cos(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
mat3 partRot() {
  float p = aInfo.x, s = sin(iA.x) * iA.z;
  if (p < 0.5) return mat3(1.);
  if (p < 1.5) return rotX(-s * uRig.x);
  if (p < 2.5) return rotX(s * uRig.x);
  if (p < 3.5) return rotX(s * uRig.y);
  if (p < 4.5) return rotX(-s * uRig.y);
  if (p < 5.5) return rotZ(cos(iA.x) * iA.z * uRig.w * 1.6) * rotX(sin(iA.x * 2.) * iA.z * 0.05);
  if (p > 6.5) return rotY(iA.x);
  return mat3(1.);
}
vec3 rigged(vec3 v) {
  v = partRot() * (v - aPiv) + aPiv;
  if (aInfo.x < 0.5 || (aInfo.x > 2.5 && aInfo.x < 5.5)) {
    v = rotZ(sin(iA.x) * iA.z * uRig.w) * v;
    v.y += abs(cos(iA.x)) * iA.z * uRig.z;
  } else if (aInfo.x > 5.5 && aInfo.x < 6.5) {
    float w = sin(uTime * 1.6 + instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.4) + 0.4 * sin(uTime * 3.7 + instanceMatrix[3].z);
    v.x += w * 0.018 * v.y; v.z += w * 0.01 * v.y;
  }
  return v;
}`;

const FRAG_PARS = /* glsl */ `
varying vec4 vTint;
varying vec3 vFx;
uniform vec3 uRim;
uniform float uEm;
float bayer(vec2 p) {
  vec2 a = floor(mod(p, 2.)), b = floor(mod(p * .5, 2.));
  return (mod(3. * a.x + 2. * a.y, 4.) * 4. + mod(3. * b.x + 2. * b.y, 4.) + .5) / 16.;
}`;

function patchVertex(sh: { vertexShader: string; uniforms: Record<string, THREE.IUniform> }, rig: THREE.IUniform, normals: boolean) {
  sh.uniforms.uRig = rig;
  sh.uniforms.uTime = G.uTime;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\n' + VERT_PARS)
    .replace('#include <begin_vertex>', 'vec3 transformed = rigged(position);\nvTint = iT; vFx = vec3(iA.y, iA.w, aInfo.y);');
  if (normals) sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = partRot() * normal;');
}

function makeMaterials(rigV: Rig) {
  const rig = { value: new THREE.Vector4(...rigV) };
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = sh => {
    patchVertex(sh, rig, true);
    sh.uniforms.uRim = G.uRim;
    sh.uniforms.uEm = G.uEm;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_PARS)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vFx.y < 0.99 && vFx.y < bayer(gl_FragCoord.xy)) discard;
        diffuseColor.rgb = mix(diffuseColor.rgb, vTint.rgb, vTint.a);`)
      .replace('#include <opaque_fragment>', `
        float rim = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);
        outgoingLight += rim * uRim * (0.35 + diffuseColor.rgb) * (0.45 + 0.55 * normal.y);
        outgoingLight = mix(outgoingLight, diffuseColor.rgb * (0.6 + vFx.z * uEm), min(1., vFx.z));
        outgoingLight = mix(outgoingLight, vec3(1.25), vFx.x);
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'uni';
  const depth = new THREE.MeshDepthMaterial();
  depth.onBeforeCompile = sh => patchVertex(sh, rig, false);
  depth.customProgramCacheKey = () => 'uniDepth';
  return { mat, depth };
}

// ───────────────────────── instanced batch ─────────────────────────

export interface Inst {
  phase?: number; flash?: number; amp?: number; alpha?: number;
  /** linear rgb + amount */
  tint?: THREE.Color; tintA?: number;
}

const NONE: Inst = {};
const _o = new THREE.Object3D();
const DYN = THREE.DynamicDrawUsage;

/** Immediate-mode instanced mesh: begin() → put() × n → end() every frame. */
export class Batch {
  mesh: THREE.InstancedMesh;
  n = 0;
  private a: THREE.InstancedBufferAttribute;
  private t: THREE.InstancedBufferAttribute;

  constructor(g: THREE.BufferGeometry, public cap: number, rig: Rig = [0, 0, 0, 0], shadow = true) {
    const { mat, depth } = makeMaterials(rig);
    const geoCopy = g.clone();
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.t = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    geoCopy.setAttribute('iA', this.a);
    geoCopy.setAttribute('iT', this.t);
    this.mesh = new THREE.InstancedMesh(geoCopy, mat, cap);
    this.mesh.customDepthMaterial = depth;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = shadow;
    this.mesh.receiveShadow = true;
    for (const x of [this.a, this.t, this.mesh.instanceMatrix]) x.setUsage(DYN);
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  begin() { this.n = 0; }

  putM(m: THREE.Matrix4, o: Inst = NONE) {
    if (this.n >= this.cap) return;
    const i = this.n++;
    m.toArray(this.mesh.instanceMatrix.array, i * 16);
    const a = this.a.array as Float32Array, t = this.t.array as Float32Array, j = i * 4;
    a[j] = o.phase ?? 0; a[j + 1] = o.flash ?? 0; a[j + 2] = o.amp ?? 1; a[j + 3] = o.alpha ?? 1;
    if (o.tint) { t[j] = o.tint.r; t[j + 1] = o.tint.g; t[j + 2] = o.tint.b; t[j + 3] = o.tintA ?? 1; } else t[j + 3] = 0;
  }

  put(x: number, y: number, z: number, ry = 0, s: number | [number, number, number] = 1, o: Inst = NONE, rx = 0, rz = 0) {
    if (this.n >= this.cap) return;
    _o.position.set(x, y, z);
    _o.rotation.set(rx, ry, rz, 'YXZ');
    if (typeof s === 'number') _o.scale.setScalar(s); else _o.scale.set(s[0], s[1], s[2]);
    _o.updateMatrix();
    this.putM(_o.matrix, o);
  }

  end() {
    const n = this.n;
    this.mesh.visible = n > 0;
    this.mesh.count = n;
    if (!n) return;
    for (const x of [this.a, this.t, this.mesh.instanceMatrix]) {
      x.clearUpdateRanges();
      x.addUpdateRange(0, n * x.itemSize);
      x.needsUpdate = true;
    }
  }
}

const tints = new Map<string, THREE.Color>();
/** cached linear colour from a css hex / rgb(a) string */
export function lin(c: string): THREE.Color {
  let v = tints.get(c);
  if (!v) {
    const m = /^rgba?\(([^)]+)\)/.exec(c);
    v = new THREE.Color();
    if (m) { const [r, g, b] = m[1].split(',').map(Number); v.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace); } else v.set(c);
    tints.set(c, v);
  }
  return v;
}
/** multiplies an sRGB hex colour's brightness */
export function sh(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(Math.max(0, Math.min(255, k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return '#' + ((1 << 24) | (f((n >> 16) & 255) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).slice(1);
}
