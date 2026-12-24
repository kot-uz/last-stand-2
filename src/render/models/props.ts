import { Builder, Part, box, caps, cone, cyl, dome, roof, sh, sph, torus } from '../kit';

type V3 = [number, number, number];
const HALF = Math.PI / 2;

// Sizes follow PROPS (px / 20). Origin on the ground, "front" is +z (towards the camera).

const CAR_COLORS = ['#cf3f33', '#2f86d8', '#e3b02f', '#403a37'];

export function carModel(v: number) {
  const b = new Builder();
  const burnt = v === 3, col = CAR_COLORS[v % 4], glass = burnt ? '#1b1918' : '#8fc4df';
  b.add(box(2.6, 0.62, 4.4, 0.24), col, { p: [0, 0.72, 0] });
  b.add(box(2.66, 0.16, 4.3, 0.06), sh(col, -0.45), { p: [0, 0.46, 0] });
  // cabin
  b.add(box(2.2, 0.66, 2.3, 0.24), burnt ? '#2c2826' : sh(col, -0.06), { p: [0, 1.3, 0.15] });
  b.add(box(1.86, 0.44, 0.06, 0.02), glass, { p: [0, 1.28, 1.3], r: [-0.18, 0, 0] });
  b.add(box(1.86, 0.44, 0.06, 0.02), glass, { p: [0, 1.28, -1.0], r: [0.18, 0, 0] });
  for (const s of [-1, 1]) for (const z of [-0.4, 0.65]) b.add(box(0.05, 0.4, 0.86, 0.02), glass, { p: [s * 1.09, 1.32, z] });
  for (const x of [-1.16, 1.16]) for (const z of [-1.4, 1.4]) {
    b.add(cyl(0.44, 0.44, 0.34, 14), '#1a1a1d', { p: [x, 0.44, z], r: [0, 0, HALF] });
    b.add(cyl(0.2, 0.2, 0.36, 8), burnt ? '#4a3f38' : '#b9bec6', { p: [x, 0.44, z], r: [0, 0, HALF] });
  }
  for (const s of [-1, 1]) {
    b.add(box(0.46, 0.2, 0.08, 0.03), burnt ? '#222222' : '#ff3c30', { p: [s * 0.9, 0.82, 2.2], em: burnt ? 0 : 0.7 });
    b.add(box(0.46, 0.2, 0.08, 0.03), burnt ? '#222222' : '#fff3c8', { p: [s * 0.9, 0.82, -2.2], em: burnt ? 0 : 0.8 });
  }
  b.add(box(2.3, 0.18, 0.14, 0.05), '#2a2b30', { p: [0, 0.5, 2.22] }).add(box(2.3, 0.18, 0.14, 0.05), '#2a2b30', { p: [0, 0.5, -2.22] });
  if (burnt) for (const [x, y, z, r] of [[-0.6, 1.02, -1.5, 0.3], [0.5, 1.6, 0.4, 0.34], [0.6, 1.0, 1.7, 0.22]]) b.add(sph(r, 7), '#ff6a1e', { p: [x, y, z], s: [1, 0.3, 1], em: 0.7 });
  else if (v === 0) { b.add(box(1.9, 0.07, 0.1, 0.02), '#2a2b30', { p: [0, 1.7, -0.4] }); b.add(box(0.9, 0.36, 0.6, 0.08), '#7a5a3a', { p: [-0.3, 1.86, 0.2], r: [0, 0.2, 0] }); b.add(box(0.7, 0.3, 0.7, 0.08), '#4f6d8c', { p: [0.55, 1.83, 0.3], r: [0, -0.3, 0] }); }
  else if (v === 2) { b.add(box(0.7, 0.2, 0.3, 0.05), '#fff6d8', { p: [0, 1.74, 0.1], em: 0.7 }); b.add(box(2.64, 0.1, 4.0, 0), '#1f1f22', { p: [0, 0.76, 0] }); }
  return b.build();
}

export function busModel() {
  const b = new Builder(), Y = '#f5b62e';
  b.add(box(6.0, 2.1, 3.0, 0.3), Y, { p: [0, 1.65, 0] });
  b.add(box(6.06, 0.14, 3.06, 0.03), '#23211c', { p: [0, 1.25, 0] }).add(box(6.06, 0.1, 3.06, 0.03), '#23211c', { p: [0, 0.95, 0] });
  b.add(box(5.4, 0.18, 2.5, 0.08), '#fff3d0', { p: [0, 2.76, 0] });
  for (const z of [-1.5, 1.5]) for (let i = 0; i < 6; i++) b.add(box(0.72, 0.68, 0.06, 0.05), '#4f7390', { p: [-2.35 + i * 0.94, 1.98, z] });
  for (const x of [-2.1, 2.0]) for (const z of [-1.4, 1.4]) { b.add(cyl(0.5, 0.5, 0.36, 14), '#1a1a1d', { p: [x, 0.5, z], r: [HALF, 0, 0] }); b.add(cyl(0.22, 0.22, 0.38, 8), '#c9ccd2', { p: [x, 0.5, z], r: [HALF, 0, 0] }); }
  b.add(box(0.1, 0.9, 2.2, 0.03), '#4f7390', { p: [-3.0, 1.95, 0] });
  for (const z of [-1, 1]) { b.add(sph(0.18, 8), '#fff3c8', { p: [-3.02, 1.0, z], em: 0.9 }); b.add(sph(0.14, 8), '#ff3c30', { p: [-2.6, 2.86, z], em: 1.5 }); }
  b.add(box(2.6, 0.4, 0.05, 0.02), '#ffffff', { p: [0.2, 1.1, 1.53] });
  for (let i = 0; i < 8; i++) b.add(box(0.18, 0.22, 0.03, 0), '#23211c', { p: [-0.9 + i * 0.31, 1.1, 1.56] });
  // planks on windows
  b.add(box(1.5, 0.16, 0.05, 0.01), '#8a5f35', { p: [-1.4, 1.98, 1.56], r: [0, 0, 0.3] }).add(box(1.5, 0.16, 0.05, 0.01), '#9a6b3d', { p: [1.0, 1.95, 1.56], r: [0, 0, -0.25] });
  return b.build();
}

export function crateModel() {
  const b = new Builder(), W = '#b57c42', D = '#7d5129';
  b.add(box(2.0, 1.6, 1.8, 0.04), D, { p: [0, 0.82, 0] });
  for (let i = 0; i < 4; i++) {
    for (const z of [-0.92, 0.92]) b.add(box(1.94, 0.34, 0.08, 0.03), i % 2 ? W : sh(W, 0.08), { p: [0, 0.24 + i * 0.39, z] });
    for (const x of [-1.02, 1.02]) b.add(box(0.08, 0.34, 1.76, 0.03), i % 2 ? sh(W, 0.05) : W, { p: [x, 0.24 + i * 0.39, 0] });
    b.add(box(0.46, 0.08, 1.84, 0.03), i % 2 ? sh(W, 0.16) : sh(W, 0.08), { p: [-0.75 + i * 0.5, 1.64, 0] });
  }
  for (const x of [-0.98, 0.98]) for (const z of [-0.9, 0.9]) b.add(box(0.24, 1.7, 0.24, 0.04), '#5f666f', { p: [x, 0.84, z] });
  b.add(box(2.3, 0.2, 0.1, 0.03), D, { p: [0, 0.84, 0.99], r: [0, 0, 0.62] });
  b.add(box(2.06, 0.05, 0.3, 0.01), '#ffb627', { p: [0, 1.69, 0], em: 0.25 });
  return b.build();
}

export function ammoModel() {
  const b = new Builder(), G = '#6d8c3e';
  b.add(box(1.7, 0.8, 1.2, 0.08), G, { p: [0, 0.42, 0] }).add(box(1.78, 0.22, 1.28, 0.07), sh(G, -0.3), { p: [0, 0.88, 0] });
  b.add(box(0.9, 0.3, 0.05, 0.02), '#f0d060', { p: [0, 0.42, 0.61] });
  for (const x of [-0.6, 0.6]) b.add(box(0.14, 0.26, 0.08, 0.02), '#c9ccd2', { p: [x, 0.76, 0.64] });
  for (let i = 0; i < 5; i++) { b.add(cyl(0.1, 0.1, 0.5, 8), '#f0c55a', { p: [-0.5 + i * 0.25, 1.15, 0] }); b.add(cone(0.1, 0.22, 8), '#c9743a', { p: [-0.5 + i * 0.25, 1.5, 0] }); }
  return b.build();
}

export function mysteryModel() {
  const b = new Builder(), P = '#7a55e0';
  b.add(box(1.8, 1.8, 1.8, 0.2), P, { p: [0, 0.95, 0] });
  for (const x of [-0.84, 0.84]) for (const y of [0.12, 1.78]) for (const z of [-0.84, 0.84]) b.add(sph(0.2, 7), '#ffd84f', { p: [x, y, z] });
  // question marks made of blocks on the front face and lid
  const q: [number, number][] = [[-1, 3], [0, 4], [1, 3], [1, 2], [0, 1], [0, -1]];
  for (const [x, y] of q) {
    b.add(box(0.24, 0.24, 0.1, 0.04), '#ffe066', { p: [x * 0.24, 0.62 + y * 0.22, 0.92], em: 1 });
    b.add(box(0.24, 0.1, 0.24, 0.04), '#ffe066', { p: [x * 0.24, 1.87, 0.34 - y * 0.22], em: 1 });
  }
  return b.build();
}

export function barrelModel() {
  const b = new Builder(), R = '#dc2f2a';
  b.add(cyl(0.58, 0.58, 1.5, 16), R, { p: [0, 0.76, 0] });
  for (const y of [0.08, 0.52, 1.0, 1.46]) b.add(torus(0.58, 0.055, 16), sh(R, y > 1.4 ? 0.2 : -0.25), { p: [0, y, 0], r: [HALF, 0, 0] });
  b.add(cyl(0.52, 0.52, 0.04, 16), sh(R, -0.3), { p: [0, 1.5, 0] });
  b.add(cyl(0.6, 0.6, 0.36, 16), '#ffd23f', { p: [0, 0.76, 0] });
  b.add(cone(0.18, 0.3, 3), '#1c1c1c', { p: [0, 0.76, 0.6], r: [0.1, 0, 0], s: [1, 1, 0.3] });
  b.add(cyl(0.1, 0.1, 0.08, 8), '#c9ccd2', { p: [0.24, 1.55, 0.1] });
  return b.build();
}

export function mineModel() {
  const b = new Builder();
  b.add(cyl(0.44, 0.52, 0.2, 14), '#4d5343', { p: [0, 0.12, 0] }).add(cyl(0.26, 0.3, 0.12, 12), '#6b725d', { p: [0, 0.27, 0] });
  for (let i = 0; i < 6; i++) b.add(box(0.1, 0.12, 0.1, 0.02), '#2f332a', { p: [Math.cos(i * 1.047) * 0.44, 0.22, Math.sin(i * 1.047) * 0.44] });
  b.add(sph(0.1, 8), '#ff2a2a', { p: [0, 0.36, 0], em: 1.2 });
  return b.build();
}

export function barrierModel() {
  const b = new Builder(), C = '#cfc9bd';
  b.add(box(4.5, 0.4, 1.2, 0.08), sh(C, -0.12), { p: [0, 0.2, 0] }).add(box(4.44, 1.0, 0.56, 0.12), C, { p: [0, 0.8, 0] });
  for (const z of [-0.29, 0.29]) for (let i = 0; i < 6; i++) b.add(box(0.36, 0.44, 0.03, 0.01), i % 2 ? '#f4f0e6' : '#e63946', { p: [-1.85 + i * 0.74, 0.92, z], r: [0, 0, 0.45] });
  for (const x of [-1.7, 1.7]) { b.add(cyl(0.05, 0.05, 0.3, 6), '#333333', { p: [x, 1.4, 0] }); b.add(sph(0.16, 8), '#ffae2b', { p: [x, 1.6, 0], em: 1.8 }); }
  return b.build();
}

/** 4 units long median segment along z */
export function medianModel() {
  const b = new Builder();
  b.add(box(1.4, 0.3, 4, 0.05), '#8f8a80', { p: [0, 0.15, 0] }).add(box(1.0, 0.5, 4, 0.08), '#bdb7ab', { p: [0, 0.45, 0] });
  b.add(box(0.74, 0.12, 3.8, 0.04), '#4e7a37', { p: [0, 0.72, 0] });
  for (let i = 0; i < 4; i++) b.add(sph(0.36, 7), i % 2 ? '#5b9140' : '#6aa54a', { p: [(i % 2 - 0.5) * 0.14, 0.92, -1.5 + i], s: [1, 0.85, 1.1], part: Part.Sway });
  b.add(box(1.04, 0.2, 0.3, 0.02), '#ffb627', { p: [0, 0.5, 1.7] }).add(box(1.04, 0.2, 0.3, 0.02), '#2a2a2a', { p: [0, 0.5, 1.3] });
  return b.build();
}

export function fenceModel() {
  const b = new Builder();
  for (const y of [0.45, 0.95]) b.add(box(5, 0.14, 0.1, 0.02), '#cbb892', { p: [0, y, -0.06] });
  for (let i = 0; i < 9; i++) {
    const h = 1.2 + (i % 3) * 0.06;
    b.add(box(0.38, h, 0.1, 0.03), '#f3ead4', { p: [-2.24 + i * 0.56, h / 2, 0.04], r: [0, 0, (i % 4 - 1.5) * 0.02] });
    b.add(cone(0.27, 0.24, 4), '#f3ead4', { p: [-2.24 + i * 0.56, h + 0.1, 0.04], r: [0, Math.PI / 4, 0], s: [1, 1, 0.3] });
  }
  return b.build();
}

export function spikesModel() {
  const b = new Builder();
  b.add(box(4.5, 0.12, 1.2, 0.04), '#3a3d44', { p: [0, 0.07, 0] });
  for (let i = 0; i < 11; i++) for (const z of [-0.32, 0.32]) b.add(cone(0.13, 0.62, 5), '#d6dae0', { p: [-2.05 + i * 0.41, 0.4, z], r: [z * 0.8, 0, 0] });
  for (let i = 0; i < 6; i++) b.add(box(0.4, 0.02, 0.2, 0), i % 2 ? '#1d1d1d' : '#ffb627', { p: [-2 + i * 0.8, 0.135, 0] });
  return b.build();
}

export function cageModel() {
  const b = new Builder(), M = '#aeb6bf', D = '#5d656e';
  b.add(box(2.4, 0.16, 2.4, 0.04), D, { p: [0, 0.08, 0] });
  for (const y of [2.46]) for (const s of [-1, 1]) { b.add(box(2.4, 0.16, 0.16, 0.03), D, { p: [0, y, s * 1.12] }); b.add(box(0.16, 0.16, 2.4, 0.03), D, { p: [s * 1.12, y, 0] }); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const t = -1.12 + i * 0.448;
    b.add(cyl(0.045, 0.045, 2.4, 6), M, { p: [t, 1.28, s * 1.12] });
    b.add(cyl(0.045, 0.045, 2.4, 6), M, { p: [s * 1.12, 1.28, t] });
  }
  for (const x of [-0.56, 0, 0.56]) b.add(cyl(0.04, 0.04, 2.3, 6), M, { p: [x, 2.46, 0], r: [HALF, 0, 0] });
  b.add(box(0.44, 0.46, 0.16, 0.05), '#ffb627', { p: [0.2, 1.2, 1.22], em: 0.3 }).add(torus(0.14, 0.04, 10), '#c9ccd2', { p: [0.2, 1.48, 1.22] });
  return b.build();
}

export function airdropModel() {
  const b = new Builder(), G = '#64774a';
  b.add(box(2.4, 1.9, 2.4, 0.12), G, { p: [0, 0.98, 0] });
  for (const s of [-1, 1]) { b.add(box(0.26, 1.96, 2.46, 0.03), '#ffb627', { p: [s * 0.6, 0.98, 0] }); b.add(box(2.46, 0.2, 2.46, 0.04), sh(G, -0.4), { p: [0, 0.98 + s * 0.86, 0] }); }
  b.add(box(0.8, 0.8, 0.06, 0.02), '#f4f1de', { p: [0, 0.98, 1.22] });
  b.add(cyl(0.1, 0.1, 0.2, 8), '#333333', { p: [0, 2.05, 0] }).add(sph(0.15, 8), '#7df9ff', { p: [0, 2.2, 0], em: 2.4 });
  return b.build();
}

export function chuteModel() {
  const b = new Builder();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    b.add(sph(0.95, 8), i % 2 ? '#e63946' : '#f4eee0', { p: [Math.cos(a) * 1.35, 5.3, Math.sin(a) * 1.35], s: [1, 0.72, 1] });
    b.limb([Math.cos(a) * 2, 5, Math.sin(a) * 2], [Math.cos(a) * 0.9, 1.9, Math.sin(a) * 0.9], 0.02, '#ddd6c6', {}, 4);
  }
  b.add(sph(1.3, 10), '#f4eee0', { p: [0, 5.75, 0], s: [1, 0.6, 1] });
  return b.build();
}

export function medkitModel() {
  const b = new Builder();
  b.add(box(1.3, 0.95, 0.5, 0.12), '#f7f4ea', { p: [0, 0, 0] }).add(box(0.5, 0.16, 0.16, 0.05), '#b52c33', { p: [0, 0.55, 0] });
  for (const z of [-0.26, 0.26]) { b.add(box(0.66, 0.22, 0.04, 0.02), '#e63946', { p: [0, 0, z], em: 0.6 }); b.add(box(0.22, 0.66, 0.04, 0.02), '#e63946', { p: [0, 0, z], em: 0.6 }); }
  return b.build();
}
export function ammoPickModel() {
  const b = new Builder();
  for (let i = -1; i <= 1; i++) { b.add(cyl(0.18, 0.18, 0.85, 10), '#f0c55a', { p: [i * 0.42, -0.1, 0] }); b.add(cone(0.18, 0.4, 10), '#d07a3c', { p: [i * 0.42, 0.52, 0] }); b.add(cyl(0.2, 0.2, 0.08, 10), '#a8812c', { p: [i * 0.42, -0.5, 0] }); }
  b.add(box(1.36, 0.2, 0.46, 0.05), '#55702f', { p: [0, -0.15, 0] });
  return b.build();
}
/** white crystal capsule, tinted per power */
export function powerModel() {
  const b = new Builder();
  b.add(cone(0.55, 0.7, 6), '#ffffff', { p: [0, 0.42, 0], em: 0.9 }).add(cone(0.55, 0.7, 6), '#d8d8d8', { p: [0, -0.28, 0], r: [Math.PI, 0, 0], em: 0.7 });
  b.add(torus(0.78, 0.05, 20), '#ffffff', { p: [0, 0.07, 0], r: [HALF - 0.35, 0, 0], em: 1.4 });
  return b.build();
}
export function coinModel() {
  const b = new Builder();
  b.add(cyl(0.3, 0.3, 0.09, 14), '#ffc52e', { r: [HALF, 0, 0], em: 0.35 }).add(cyl(0.2, 0.2, 0.12, 12), '#ffe58a', { r: [HALF, 0, 0], em: 0.5 });
  return b.build();
}
export const chunkModel = () => new Builder().add(box(1, 1, 1, 0), '#ffffff').build();
export const ballModel = () => new Builder().add(sph(1, 9), '#ffffff', { em: 0.9 }).build();
export function rocketModel() {
  const b = new Builder();
  b.add(cyl(0.14, 0.14, 0.9, 9), '#5d6b43', { r: [HALF, 0, 0] }).add(cone(0.14, 0.34, 9), '#d9542b', { p: [0, 0, 0.6], r: [HALF, 0, 0] });
  for (let i = 0; i < 4; i++) b.add(box(0.03, 0.34, 0.26, 0), '#33372c', { p: [Math.cos(i * HALF) * 0.16, Math.sin(i * HALF) * 0.16, -0.4], r: [0, 0, i * HALF + HALF] });
  return b.build();
}
export function campfireModel() {
  const b = new Builder();
  for (let i = 0; i < 9; i++) { const a = i * 0.7; b.add(box(1.4, 0.2, 0.24, 0.05), i % 2 ? '#3a2a20' : '#241a15', { p: [Math.cos(a) * 1.0, 0.1 + (i % 3) * 0.08, Math.sin(a) * 0.65], r: [0, a * 1.7, 0.1] }); }
  for (let i = 0; i < 6; i++) b.add(sph(0.16, 6), '#ff7a22', { p: [Math.cos(i * 1.1) * 0.8, 0.12, Math.sin(i * 1.1) * 0.5], s: [1, 0.5, 1], em: 1.4 });
  return b.build();
}

/** one thorny arch of the sundew's vine, 2 units along z */
export function vineModel() {
  const b = new Builder(), C = '#3f8a3a';
  b.limb([0, -0.2, -1.1], [0.15, 1.15, -0.4], 0.27, C).limb([0.15, 1.15, -0.4], [-0.1, 1.2, 0.35], 0.25, sh(C, 0.08)).limb([-0.1, 1.2, 0.35], [0, -0.2, 1.1], 0.22, C);
  for (const [x, y, z, r] of [[0.15, 1.55, -0.4, 0], [-0.3, 1.45, 0.3, 0.7], [0.4, 0.75, -0.65, -1.1], [-0.35, 0.6, 0.8, 1.1]]) b.add(cone(0.13, 0.6, 5), '#d94f6a', { p: [x, y, z], r: [0, 0, r] });
  return b.build();
}
/** end-of-level shelter gate */
export function finishModel() {
  const b = new Builder();
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = s * (15.2 + i * 2.35);
      b.add(box(2.3, 2.2, 0.9, 0.08), i % 2 ? '#8a7a58' : '#9c8a62', { p: [x, 1.1, 0] });
      b.add(box(2.6, 0.24, 0.12, 0.03), '#5d4c33', { p: [x, 1.1, 0.5], r: [0, 0, i % 2 ? 0.7 : -0.7] });
      b.add(torus(0.34, 0.03, 10), '#8d939b', { p: [x - 0.5, 2.5, 0], r: [0, 0.7, 0] }).add(torus(0.34, 0.03, 10), '#8d939b', { p: [x + 0.5, 2.5, 0], r: [0, 0.7, 0] });
    }
    // towers
    for (const dx of [-0.7, 0.7]) for (const dz of [-0.7, 0.7]) b.limb([s * 13.2 + dx, 0, dz], [s * 13.2 + dx * 0.8, 4.4, dz * 0.8], 0.12, '#59605a', {}, 6);
    b.add(box(2.2, 0.2, 2.2, 0.04), '#6d5b3e', { p: [s * 13.2, 4.4, 0] });
    for (const z of [-1, 1]) b.add(box(2.2, 0.7, 0.12, 0.03), '#9c8a62', { p: [s * 13.2, 4.85, z] });
    b.add(roof(2.8, 0.9, 2.8), '#2ec4b6', { p: [s * 13.2, 6.0, 0], ao: 0 });
    for (const x of [-0.9, 0.9]) b.add(box(0.12, 1.2, 0.12, 0), '#59605a', { p: [s * 13.2 + x, 5.4, 0] });
    b.add(box(0.5, 0.4, 0.4, 0.08), '#fff3c4', { p: [s * 12.2, 5.0, 1.1], r: [0.5, 0, 0], em: 1.8 });
    // camp behind the wall
    b.add(roof(4.2, 2.4, 4.6), '#7d8c52', { p: [s * 16, 0, -7], ao: 0.1 }).add(roof(3.6, 2.1, 4), '#8d7a4e', { p: [s * 17, 0, -13], ao: 0.1 });
  }
  b.add(box(24.4, 0.3, 0.3, 0.05), '#59605a', { p: [0, 6.1, 0] });
  for (let i = 0; i < 13; i++) b.add(cone(0.62, 1.1, 3), ['#2ec4b6', '#ffb627', '#f4eee0'][i % 3], { p: [-10.8 + i * 1.8, 5.4, 0], r: [Math.PI, 0, 0], s: [1, 1, 0.12], em: 0.25 });
  for (let i = 0; i < 24; i++) b.add(box(0.98, 0.02, 0.9, 0), i % 2 ? '#f4f1de' : '#2ec4b6', { p: [-11.5 + i, 0.04, 0], em: 0.3 }).add(box(0.98, 0.02, 0.9, 0), i % 2 ? '#2ec4b6' : '#f4f1de', { p: [-11.5 + i, 0.04, -0.9], em: 0.3 });
  return b.build();
}
void caps; void dome;
export type { V3 };
