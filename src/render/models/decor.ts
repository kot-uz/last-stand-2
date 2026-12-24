import type { BufferGeometry } from 'three';
import { Builder, Part, box, cone, cyl, dome, roof, sh, sph, torus } from '../kit';
import { carModel } from './props';

const HALF = Math.PI / 2;
const SW = Part.Sway;

function tree(greens: string[], h: number, r: number) {
  const b = new Builder();
  b.add(cyl(0.2, 0.34, h, 7), '#6d4a2e', { p: [0, h / 2, 0] }).limb([0, h * 0.7, 0], [r * 0.5, h * 1.05, 0.1], 0.12, '#6d4a2e');
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, k = i === 0 ? 0 : 0.55;
    b.add(sph(r * (i === 0 ? 0.85 : 0.6), 9), greens[i % greens.length], { p: [Math.cos(a) * r * k, h + r * 0.5 + (i % 3) * r * 0.28 + (i === 0 ? r * 0.35 : 0), Math.sin(a) * r * k], s: [1, 0.86, 1], part: SW, ao: 0.45 });
  }
  return b.build();
}
function pine(c: string, h: number, snow = false) {
  const b = new Builder();
  b.add(cyl(0.16, 0.26, h * 0.3, 6), '#5a3f2a', { p: [0, h * 0.15, 0] });
  for (let i = 0; i < 4; i++) b.add(cone(1.5 - i * 0.3, h * 0.36, 9), sh(c, i * 0.06), { p: [0, h * (0.34 + i * 0.19), 0], part: SW, ao: 0.5 });
  if (snow) for (let i = 0; i < 4; i++) b.add(cone(1.04 - i * 0.2, h * 0.25, 9), '#f2f7fc', { p: [0, h * (0.41 + i * 0.19), 0], part: SW });
  return b.build();
}
function house(wall: string, roofC: string, v: number) {
  const b = new Builder();
  const w = 7 + v, d = 8, h = 3.6;
  b.add(box(w, h, d, 0.05), wall, { p: [0, h / 2, 0], ao: 0.12 }).add(box(w + 0.3, 0.4, d + 0.3, 0.05), '#8d8578', { p: [0, 0.2, 0] });
  b.add(roof(w + 1.2, 2.8, d + 1.2), roofC, { p: [0, h, 0], ao: 0.25 }).add(box(w + 1.2, 0.16, d + 1.2, 0.02), '#f0ebdf', { p: [0, h, 0] });
  b.add(box(0.9, 2.2, 0.9, 0.04), '#9c5442', { p: [w * 0.22, h + 2, -1.5] });
  const win = (x: number, y: number, z: number, ry: number, lit: boolean) => {
    b.add(box(1.5, 1.4, 0.12, 0.03), '#f6f1e6', { p: [x, y, z], r: [0, ry, 0] });
    b.add(box(1.2, 1.1, 0.16, 0.02), lit ? '#ffd98a' : '#5b7f96', { p: [x, y, z], r: [0, ry, 0], em: lit ? 0.6 : 0 });
    b.add(box(0.08, 1.1, 0.2, 0), '#f6f1e6', { p: [x, y, z], r: [0, ry, 0] });
  };
  for (const s of [-1, 1]) for (const z of [-2.3, 2.3]) win(s * (w / 2 + 0.02), 2, z, HALF, z * s > 0 && v === 1);
  for (const x of [-w * 0.3, w * 0.3]) win(x, 2, d / 2 + 0.02, 0, false);
  b.add(box(1.3, 2.4, 0.16, 0.04), sh(roofC, -0.2), { p: [0, 1.4, d / 2 + 0.05] });
  // porch on both road-facing sides so it reads from either direction
  for (const s of [-1, 1]) {
    b.add(box(2.2, 0.3, 3.2, 0.04), '#b9ad97', { p: [s * (w / 2 + 1), 0.2, 0] }).add(box(2.4, 0.18, 3.6, 0.04), roofC, { p: [s * (w / 2 + 1), 2.9, 0], r: [0, 0, -s * 0.18] });
    for (const z of [-1.5, 1.5]) b.add(box(0.18, 2.6, 0.18, 0.03), '#f6f1e6', { p: [s * (w / 2 + 1.9), 1.5, z] });
    b.add(box(0.16, 2.2, 1.2, 0.04), '#a3432f', { p: [s * (w / 2 + 0.03), 1.3, 0] });
  }
  if (v === 0) b.add(box(2.4, 0.3, 0.1, 0.01), '#8a5f35', { p: [-w * 0.3, 2.1, d / 2 + 0.16], r: [0, 0, 0.4] }).add(box(2.4, 0.3, 0.1, 0.01), '#9a6b3d', { p: [-w * 0.3, 2, d / 2 + 0.2], r: [0, 0, -0.3] });
  return b.build();
}
function tower(col: string, neon: string, floors: number, v: number) {
  const b = new Builder();
  const w = 8, h = floors * 2.4 + 2;
  b.add(box(w, h, w, 0.06), col, { p: [0, h / 2, 0], ao: 0.3 }).add(box(w + 0.4, 0.5, w + 0.4, 0.05), sh(col, 0.12), { p: [0, h, 0] });
  let k = v * 7;
  for (let f = 0; f < floors; f++) for (const [ry, dx, dz] of [[0, 0, 1], [HALF, 1, 0], [HALF, -1, 0]]) for (let i = 0; i < 4; i++) {
    k = (k * 31 + 17) % 97;
    const t = -2.9 + i * 1.93, y = 3.4 + f * 2.4;
    const lit = k % 5 < 2;
    b.add(box(1.15, 1.3, 0.1, 0), lit ? (k % 3 === 0 ? '#ffc76b' : k % 3 === 1 ? '#8fd3ff' : '#ffe2a8') : '#1c2030', { p: [dx * (w / 2 + 0.02) + (dz ? t : 0), y, dz * (w / 2 + 0.02) + (dz ? 0 : t)], r: [0, ry, 0], em: lit ? 0.75 : 0 });
  }
  // shop front with neon trims
  for (const s of [-1, 1]) {
    b.add(box(0.2, 1.7, 6.6, 0.03), '#0f1118', { p: [s * (w / 2 + 0.04), 1.1, 0] }).add(box(0.3, 0.14, 7.2, 0.03), neon, { p: [s * (w / 2 + 0.25), 2.25, 0], em: 2 });
    b.add(box(1.3, 0.12, 7.2, 0.03), sh(col, -0.2), { p: [s * (w / 2 + 0.6), 2.4, 0] });
    // blade sign
    b.add(box(1.5, 4.6, 0.4, 0.08), '#14131c', { p: [s * (w / 2 + 1), 6.2, 1] });
    for (const z of [0.78, 1.22]) {
      for (const [x, y, sw, shh] of [[0, 2.1, 1.3, 0.1], [0, -2.1, 1.3, 0.1], [-0.62, 0, 0.1, 4.3], [0.62, 0, 0.1, 4.3]]) b.add(box(sw, shh, 0.06, 0), neon, { p: [s * (w / 2 + 1) + x, 6.2 + y, z], em: 2.2 });
      for (let i = 0; i < 4; i++) b.add(box(0.6 - (i % 2) * 0.2, 0.5, 0.05, 0.02), i % 2 ? '#ffffff' : neon, { p: [s * (w / 2 + 1), 7.7 - i * 1, z], em: 1.8 });
    }
  }
  b.add(box(2, 1.2, 1.6, 0.05), sh(col, 0.2), { p: [1.5, h + 0.8, 1] }).add(cyl(0.05, 0.05, 3, 5), '#888888', { p: [-2, h + 1.6, 0] }).add(sph(0.16, 6), '#ff3030', { p: [-2, h + 3.1, 0], em: 2.5 });
  return b.build();
}

const mk: Record<string, () => BufferGeometry> = {
  tree0: () => tree(['#4f9a3a', '#5fae45', '#74c053'], 2.6, 1.7),
  tree1: () => tree(['#6b9a34', '#86b542', '#9cc552'], 2.2, 1.5),
  tree2: () => tree(['#d58a2e', '#e3a23c', '#c9702a'], 2.4, 1.6),
  dead: () => {
    const b = new Builder();
    b.limb([0, 0, 0], [0.2, 2.6, 0], 0.2, '#4a3d33').limb([0.2, 2.4, 0], [1.3, 4, 0.3], 0.1, '#4a3d33').limb([0.15, 1.9, 0], [-1, 3.6, -0.3], 0.11, '#4a3d33').limb([-0.6, 3, -0.15], [-0.4, 4.3, 0.3], 0.07, '#4a3d33').limb([0.8, 3.3, 0.2], [0.6, 4.6, 0], 0.07, '#4a3d33');
    return b.build();
  },
  pine0: () => pine('#3f6b45', 5.5),
  pine1: () => pine('#4b7350', 4),
  snowpine0: () => pine('#3a6250', 6, true),
  snowpine1: () => pine('#456f5a', 4.2, true),
  snowrock: () => new Builder().add(sph(0.8, 6), '#77808c', { p: [0, 0.3, 0], s: [1.2, 0.8, 1], r: [0.3, 0.4, 0] }).add(sph(0.72, 8), '#f4f8fc', { p: [0, 0.62, 0], s: [1.1, 0.5, 0.95] }).build(),
  drift: () => new Builder().add(sph(1.1, 10), '#f0f5fa', { p: [0, 0, 0], s: [1.4, 0.55, 1] }).add(sph(0.7, 9), '#e4edf5', { p: [1.1, 0, 0.4], s: [1.3, 0.5, 1] }).build(),
  cabin: () => house('#8a5a3c', '#f2f7fc', 0),
  snowhill: () => new Builder().add(sph(9, 14), '#dbe6f0', { p: [0, -4.6, 0], s: [1.5, 1.1, 1.4], ao: 0.3 }).build(),
  cactus0: () => cactus(3, '#4f8a4a'), cactus1: () => cactus(4.4, '#5d9450'),
  sandrock: () => new Builder().add(sph(0.8, 6), '#b5733f', { p: [0, 0.35, 0], s: [1.3, 0.85, 1], r: [0.3, 0.4, 0] }).add(sph(0.45, 6), '#a06236', { p: [0.95, 0.2, 0.3], r: [0.8, 0, 0.3] }).build(),
  bones: () => {
    const b = new Builder(), C = '#efe6cf';
    b.add(sph(0.36, 9), C, { p: [0, 0.32, 0.2], s: [1, 0.85, 1.2] }).add(box(0.36, 0.24, 0.5, 0.08), C, { p: [0, 0.18, 0.7] });
    for (const s of [-1, 1]) b.add(sph(0.09, 6), '#3a2f25', { p: [s * 0.17, 0.38, 0.56] }).limb([s * 0.3, 0.5, 0.1], [s * 0.9, 0.85, 0], 0.08, C).limb([s * 0.9, 0.85, 0], [s * 1.05, 1.25, 0.15], 0.05, C);
    return b.build();
  },
  ribs: () => {
    const b = new Builder(), C = '#eadfc4';
    b.limb([0, 0.3, -4], [0, 0.4, 4], 0.22, C);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const z = -3.2 + i * 1.25, k = 1 - Math.abs(i - 2.5) * 0.14; b.limb([s * 0.1, 0.3, z], [s * 1.9 * k, 1.5 * k, z], 0.15, C).limb([s * 1.9 * k, 1.5 * k, z], [s * 1.0 * k, 3.4 * k, z], 0.11, C); }
    return b.build();
  },
  dune: () => new Builder().add(sph(9, 16), '#e2bc7a', { p: [0, -5.8, 0], s: [1.5, 1, 1.1], ao: 0.2 }).build(),
  mesa: () => new Builder().add(cyl(4.6, 6.4, 6, 9), '#b8703e', { p: [0, 3, 0], ao: 0.3 }).add(cyl(4.7, 4.7, 0.9, 9), '#d08a50', { p: [0, 4.3, 0] }).add(cyl(3.6, 4.4, 2.6, 8), '#a8623a', { p: [0.3, 7.2, 0.2] }).add(cyl(3.7, 3.7, 0.4, 8), '#d89a5e', { p: [0.3, 8.6, 0.2] }).build(),
  palm0: () => palm(5.6, 0.9), palm1: () => palm(4.2, -0.6),
  jtree: () => {
    const b = new Builder(), T = '#5b4630';
    b.limb([0, 0, 0], [0.2, 5.4, 0], 0.42, T);
    for (let i = 0; i < 5; i++) { const a = i * 1.26; b.limb([0, 1.1, 0], [Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1], 0.18, T); }
    for (let i = 0; i < 7; i++) { const a = i * 1.05, k = i ? 1.7 : 0; b.add(sph(i ? 1.35 : 1.7, 9), ['#2f7a3a', '#3f8f42', '#54a34a'][i % 3], { p: [0.2 + Math.cos(a) * k, 5.7 + (i % 2) * 0.5, Math.sin(a) * k], s: [1, 0.6, 1], part: SW, ao: 0.45 }); }
    for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.4; b.add(cyl(0.05, 0.03, 2.8, 4), '#6fae4a', { p: [0.2 + Math.cos(a) * 1.9, 4.1, Math.sin(a) * 1.9], part: SW }); }
    return b.build();
  },
  fern: () => {
    const b = new Builder();
    for (let i = 0; i < 9; i++) { const a = i * 0.7; b.add(cone(0.22, 1.5, 4), i % 2 ? '#4fa046' : '#3b8a3c', { p: [Math.cos(a) * 0.55, 0.5, Math.sin(a) * 0.55], r: [Math.sin(a) * 1.0, 0, -Math.cos(a) * 1.0], s: [1, 1, 0.5], part: SW, ao: 0.4 }); }
    return b.build();
  },
  bigleaf: () => {
    const b = new Builder();
    for (let i = 0; i < 6; i++) { const a = i * 1.05, h = 0.9 + (i % 3) * 0.35; b.limb([0, 0, 0], [Math.cos(a) * 0.5, h, Math.sin(a) * 0.5], 0.05, '#4d8a3a', { part: SW }, 4).add(sph(0.55, 8), i % 2 ? '#5cb84e' : '#3f9a48', { p: [Math.cos(a) * 0.85, h, Math.sin(a) * 0.85], s: [1, 0.14, 1], r: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5], part: SW }); }
    return b.add(sph(0.2, 7), '#ff5f7a', { p: [0, 1.2, 0], part: SW }).build();
  },
  mossrock: () => new Builder().add(sph(0.8, 6), '#6d7468', { p: [0, 0.35, 0], s: [1.3, 0.85, 1], r: [0.3, 0.4, 0] }).add(sph(0.7, 7), '#5f9a45', { p: [0, 0.66, 0], s: [1.15, 0.45, 0.9] }).build(),
  ruin: () => {
    const b = new Builder(), C = '#8b8f7c';
    for (let i = 0; i < 4; i++) b.add(box(6.4 - i * 1.4, 1, 6.4 - i * 1.4, 0.08), sh(C, -0.06 * (i % 2)), { p: [0, 0.5 + i, 0], ao: 0.25 }).add(box(6.5 - i * 1.4, 0.14, 6.5 - i * 1.4, 0.04), '#5f9a45', { p: [0, 1.03 + i, 0] });
    for (const x of [-0.6, 0.6]) b.add(box(0.5, 1.6, 0.5, 0.05), C, { p: [x, 4.8, 0] });
    b.add(box(2.2, 0.5, 1.2, 0.06), sh(C, 0.1), { p: [0, 5.8, 0] });
    for (const s of [-1, 1]) b.add(box(0.12, 3.4, 1.6, 0.03), sh(C, 0.14), { p: [s * 2.7, 1.9, 0], r: [0, 0, s * 0.62] });
    return b.build();
  },
  bush: () => {
    const b = new Builder();
    for (const [x, z, r] of [[-0.6, 0, 0.6], [0.5, 0.2, 0.7], [0, -0.3, 0.75]]) b.add(sph(r, 9), x > 0 ? '#5c9c42' : '#4f8a39', { p: [x, r * 0.7, z], s: [1, 0.85, 1], part: SW, ao: 0.45 });
    for (let i = 0; i < 5; i++) b.add(sph(0.1, 5), i % 2 ? '#ffd1dc' : '#fff3b0', { p: [Math.cos(i * 1.3) * 0.7, 0.9, Math.sin(i * 1.3) * 0.5], part: SW });
    return b.build();
  },
  grass: () => {
    const b = new Builder();
    for (let i = 0; i < 6; i++) b.add(cone(0.07, 0.55 + (i % 3) * 0.14, 3), i % 2 ? '#86bb55' : '#6fa646', { p: [Math.cos(i * 1.1) * 0.2, 0.26, Math.sin(i * 1.1) * 0.2], r: [Math.sin(i) * 0.35, i, Math.cos(i) * 0.35], part: SW, ao: 0.5 });
    return b.build();
  },
  rock: () => new Builder().add(sph(0.7, 6), '#8c8a84', { p: [0, 0.3, 0], s: [1.2, 0.8, 1], r: [0.3, 0.4, 0] }).add(sph(0.4, 6), '#7a7872', { p: [0.8, 0.2, 0.3], r: [0.8, 0, 0.3] }).build(),
  house0: () => house('#e9dcc0', '#b5533c', 0),
  house1: () => house('#a9c7d6', '#51617a', 1),
  house2: () => house('#e6c37e', '#6f8a55', 0),
  picket: () => {
    const b = new Builder();
    for (const y of [0.4, 0.8]) b.add(box(0.08, 0.1, 4, 0.01), '#e6dfcf', { p: [0, y, 0] });
    for (let i = 0; i < 7; i++) b.add(box(0.1, 1.05, 0.28, 0.03), '#f7f2e6', { p: [0.06, 0.55, -1.72 + i * 0.57] });
    return b.build();
  },
  mailbox: () => new Builder().add(box(0.14, 1.1, 0.14, 0.02), '#7a5a3a', { p: [0, 0.55, 0] }).add(box(0.46, 0.44, 0.8, 0.14), '#3b8fe0', { p: [0, 1.25, 0] }).add(box(0.05, 0.36, 0.1, 0.01), '#e63946', { p: [0.26, 1.42, 0.1] }).build(),
  hydrant: () => new Builder().add(cyl(0.24, 0.28, 0.8, 10), '#e0362f', { p: [0, 0.4, 0] }).add(dome(0.26, 0.5), '#ff5a4a', { p: [0, 0.8, 0] }).add(cyl(0.1, 0.1, 0.72, 8), '#ffd166', { p: [0, 0.55, 0], r: [0, 0, HALF] }).build(),
  lamp: () => new Builder().add(cyl(0.08, 0.13, 5.4, 8), '#3b4048', { p: [0, 2.7, 0] }).add(cyl(0.24, 0.3, 0.4, 8), '#2f333a', { p: [0, 0.2, 0] }).limb([0, 5.3, 0], [1.5, 5.6, 0], 0.07, '#3b4048').add(box(0.9, 0.16, 0.4, 0.05), '#2f333a', { p: [1.6, 5.56, 0] }).add(box(0.74, 0.08, 0.3, 0.02), '#ffe9b0', { p: [1.6, 5.45, 0], em: 2 }).build(),
  car0: () => carModel(0), car1: () => carModel(1), car3: () => carModel(3),
  pole: () => {
    const b = new Builder();
    b.add(cyl(0.12, 0.18, 7.4, 7), '#6d5642', { p: [0, 3.7, 0] }).add(box(2.6, 0.16, 0.16, 0.02), '#6d5642', { p: [0, 6.8, 0] });
    for (const x of [-1.1, 0, 1.1]) { b.add(cyl(0.08, 0.08, 0.24, 6), '#9fb8c4', { p: [x, 7, 0] }); b.add(cyl(0.02, 0.02, 15, 3), '#22242a', { p: [x, 6.95, -7.5], r: [HALF, 0, 0] }); }
    return b.build();
  },
  sign: () => {
    const b = new Builder();
    for (const x of [-1.6, 1.6]) b.add(cyl(0.09, 0.09, 4, 6), '#8d939b', { p: [x, 2, 0] });
    b.add(box(4.6, 2, 0.14, 0.08), '#f3f6f3', { p: [0, 4, 0] }).add(box(4.4, 1.8, 0.16, 0.08), '#1f7a45', { p: [0, 4, 0.02] });
    b.add(box(2.6, 0.24, 0.04, 0), '#ffffff', { p: [-0.5, 4.4, 0.12] }).add(box(1.9, 0.24, 0.04, 0), '#ffffff', { p: [-0.85, 3.9, 0.12] }).add(box(3, 0.2, 0.04, 0), '#ffe066', { p: [-0.3, 3.45, 0.12] }).add(cone(0.4, 0.7, 3), '#ffffff', { p: [1.6, 4.2, 0.12], s: [1, 1, 0.1] });
    return b.build();
  },
  billboard: () => {
    const b = new Builder();
    for (const x of [-2.6, 2.6]) b.add(cyl(0.18, 0.2, 5, 7), '#5a5f66', { p: [x, 2.5, 0] });
    b.add(box(8, 4, 0.3, 0.06), '#3a3f46', { p: [0, 6.4, 0] }).add(box(7.6, 3.6, 0.34, 0.03), '#d9cba8', { p: [0, 6.4, 0.02] });
    b.add(sph(1.1, 12), '#e0563b', { p: [-2, 6.5, 0.2], s: [1, 1, 0.1] }).add(box(3.6, 0.6, 0.06, 0), '#37414a', { p: [1.4, 7.1, 0.22] }).add(box(3, 0.3, 0.06, 0), '#6d7780', { p: [1.1, 6.3, 0.22] }).add(box(2.4, 0.3, 0.06, 0), '#6d7780', { p: [0.8, 5.8, 0.22] });
    b.add(box(1.8, 1.2, 0.05, 0), '#b8a883', { p: [3, 5.2, 0.24], r: [0, 0, 0.3] });
    return b.build();
  },
  cone: () => new Builder().add(box(0.8, 0.08, 0.8, 0.02), '#2a2a2d', { p: [0, 0.04, 0] }).add(cone(0.3, 0.95, 10), '#ff7420', { p: [0, 0.54, 0] }).add(cyl(0.15, 0.2, 0.2, 10), '#ffffff', { p: [0, 0.58, 0] }).build(),
  tire: () => new Builder().add(torus(0.42, 0.18, 14), '#222226', { p: [0, 0.18, 0], r: [HALF, 0, 0] }).add(torus(0.42, 0.18, 14), '#2a2a2f', { p: [0.1, 0.52, 0.06], r: [HALF + 0.1, 0, 0] }).build(),
  truck: () => {
    const b = new Builder();
    b.add(box(3, 3.4, 8, 0.1), '#c7ccd2', { p: [0, 2.7, 1.5] }).add(box(3.04, 0.9, 7.6, 0.02), '#c4503a', { p: [0, 2.4, 1.5] }).add(box(2.8, 2.6, 2.6, 0.3), '#3f6fa0', { p: [0, 1.9, -4.2] }).add(box(2.4, 1, 0.1, 0.03), '#2a3d4a', { p: [0, 2.4, -5.5] });
    for (const x of [-1.3, 1.3]) for (const z of [-4.2, 1, 3.6, 4.8]) b.add(cyl(0.56, 0.56, 0.44, 12), '#1a1a1d', { p: [x, 0.56, z], r: [0, 0, HALF] });
    return b.build();
  },
  hill: () => new Builder().add(sph(9, 14), '#6c7860', { p: [0, -5.4, 0], s: [1.6, 1, 1.4], ao: 0.3 }).build(),
  tower0: () => tower('#3a3450', '#ff4fd8', 5, 1),
  tower1: () => tower('#2c3a52', '#38d6ff', 7, 2),
  tower2: () => tower('#4a3340', '#ffb627', 4, 3),
  tower3: () => tower('#2f3f45', '#6dff7a', 6, 4),
  bin: () => new Builder().add(box(1.5, 1.2, 1, 0.08), '#3f6a4a', { p: [0, 0.68, 0] }).add(box(1.6, 0.16, 1.1, 0.05), '#55835f', { p: [0, 1.36, 0], r: [0.12, 0, 0] }).add(sph(0.36, 7), '#23232b', { p: [1.2, 0.3, 0.2] }).add(sph(0.3, 7), '#2d2d38', { p: [1.5, 0.24, -0.3] }).build(),
  vending: () => new Builder().add(box(1.2, 2.3, 1, 0.08), '#c3303f', { p: [0, 1.15, 0] }).add(box(0.9, 1.3, 0.06, 0.02), '#d8f4ff', { p: [0, 1.4, 0.5], em: 1.3 }).add(box(0.06, 1.3, 0.8, 0.02), '#d8f4ff', { p: [0.6, 1.4, 0], em: 1.3 }).add(box(0.06, 1.3, 0.8, 0.02), '#d8f4ff', { p: [-0.6, 1.4, 0], em: 1.3 }).build(),
  sandbag: () => {
    const b = new Builder();
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) b.add(box(1.0, 0.36, 0.6, 0.16), (i + r) % 2 ? '#c2ab7a' : '#b39b6b', { p: [(i - (3 - r) / 2) * 0.96, 0.18 + r * 0.32, 0] });
    return b.build();
  },
  wire: () => {
    const b = new Builder();
    for (let i = 0; i < 7; i++) b.add(torus(0.5, 0.03, 12), '#a4abb3', { p: [0, 0.5, -1.8 + i * 0.6], r: [0, (i % 2) * 0.5 - 0.25, 0] });
    for (const z of [-2, 2]) b.limb([-0.4, 0, z], [0.4, 1.2, z], 0.06, '#5d4c33').limb([0.4, 0, z], [-0.4, 1.2, z], 0.06, '#5d4c33');
    return b.build();
  },
  flood: () => {
    const b = new Builder();
    for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) b.limb([x, 0, z], [x * 0.7, 6, z * 0.7], 0.1, '#6b6a5c', {}, 5);
    b.add(box(2.2, 0.2, 2.2, 0.03), '#6d5b3e', { p: [0, 6, 0] });
    for (const z of [-1, 1]) b.add(box(2.2, 0.8, 0.12, 0.02), '#8a7a58', { p: [0, 6.5, z] }).add(box(0.12, 0.8, 2.2, 0.02), '#8a7a58', { p: [z, 6.5, 0] });
    b.add(roof(2.8, 1, 2.8), '#5f6a48', { p: [0, 7.9, 0] });
    for (const x of [-0.9, 0.9]) b.add(box(0.1, 1.2, 0.1, 0), '#6b6a5c', { p: [x, 7.4, 0] });
    b.add(box(0.8, 0.5, 0.4, 0.06), '#fff0b8', { p: [0, 7, 1.2], r: [0.4, 0, 0], em: 2 });
    return b.build();
  },
  crates: () => new Builder().add(box(1.3, 1.1, 1.3, 0.05), '#6f7f48', { p: [-0.6, 0.55, 0] }).add(box(1.1, 0.9, 1.1, 0.05), '#83945a', { p: [0.75, 0.45, 0.2], r: [0, 0.3, 0] }).add(box(1, 0.8, 1, 0.05), '#7a8a50', { p: [-0.4, 1.5, 0], r: [0, 0.5, 0] }).build(),
  stack0: () => stack(['#c2503c', '#2f7f8c', '#d8a23c']), stack1: () => stack(['#3f6fa0', '#d9d4c7', '#b0503a']),
  bollard: () => new Builder().add(cyl(0.34, 0.42, 0.7, 10), '#33383f', { p: [0, 0.35, 0] }).add(cyl(0.52, 0.52, 0.2, 10), '#f2c14e', { p: [0, 0.78, 0] }).add(torus(0.62, 0.1, 14), '#b89a68', { p: [0, 0.12, 0], r: [HALF, 0, 0] }).build(),
  boat: () => {
    const b = new Builder();
    b.add(box(2.8, 1.5, 7, 0.5), '#e9e6dc', { p: [0, 1.5, 0] }).add(box(2.84, 0.4, 7.04, 0.2), '#c8452f', { p: [0, 0.95, 0] }).add(cone(1.4, 2.4, 8), '#e9e6dc', { p: [0, 1.6, 4.3], r: [HALF, 0, 0], s: [1, 1, 0.55] });
    b.add(box(2, 1.7, 2.4, 0.15), '#ffffff', { p: [0, 3, -1.2] }).add(box(2.06, 0.7, 2, 0.05), '#35566a', { p: [0, 3.2, -1.1] }).add(cyl(0.07, 0.07, 3, 6), '#6d7278', { p: [0, 5, -1.6] });
    for (const z of [-2, 2]) b.add(box(3.2, 0.5, 0.4, 0.05), '#6b5138', { p: [0, 0.3, z] });
    return b.build();
  },
  crane: () => {
    const b = new Builder(), Y = '#e8a72e';
    for (const x of [-3, 3]) for (const z of [-2.6, 2.6]) b.add(box(0.5, 11, 0.5, 0.05), Y, { p: [x, 5.5, z] }).add(box(0.9, 0.6, 1.4, 0.1), '#33383f', { p: [x, 0.3, z] });
    for (const x of [-3, 3]) b.limb([x, 1, -2.6], [x, 9, 2.6], 0.13, sh(Y, -0.15), {}, 5).add(box(0.4, 0.5, 5.6, 0.04), Y, { p: [x, 6, 0] });
    for (const z of [-1, 1]) b.add(box(15, 0.6, 0.4, 0.04), Y, { p: [1.5, 11.2, z] });
    b.add(box(2.2, 1.7, 2, 0.1), '#d9e2e6', { p: [-1.5, 12.3, 0] }).add(box(2.26, 0.7, 1.6, 0.03), '#35566a', { p: [-1.5, 12.5, 0] });
    b.add(cyl(0.05, 0.05, 4, 5), '#2b2e33', { p: [6, 9.2, 0] }).add(box(2.4, 0.3, 1.2, 0.05), '#c2503c', { p: [6, 7.2, 0] }).add(sph(0.2, 6), '#ff3030', { p: [8.8, 11.8, 0], em: 2.5 });
    return b.build();
  },
  container0: () => container('#b0503a'), container1: () => container('#4c7486'),
  wall: () => {
    const b = new Builder();
    b.add(box(1, 4, 7.4, 0.08), '#a79f8f', { p: [0, 2, 0] }).add(box(1.4, 0.4, 7.4, 0.05), '#8f8778', { p: [0, 4.1, 0] }).add(box(1.6, 0.6, 7.4, 0.08), '#8f8778', { p: [0, 0.3, 0] });
    for (let i = 0; i < 6; i++) b.add(torus(0.4, 0.03, 10), '#b9bfc6', { p: [0, 4.7, -3 + i * 1.2], r: [0, 0.4, 0] });
    return b.build();
  },
  tent: () => new Builder().add(roof(4.4, 2.6, 5.4), '#7a8552', { ao: 0.2 }).add(box(1.3, 1.7, 0.06, 0), '#3c4329', { p: [0, 0.8, 2.72] }).build(),
  firebarrel: () => new Builder().add(cyl(0.5, 0.5, 1.3, 12), '#5c4536', { p: [0, 0.65, 0] }).add(cyl(0.42, 0.42, 0.06, 12), '#ff8a2a', { p: [0, 1.3, 0], em: 2.4 }).build(),
  // road edges, 4 units along z, origin at the road border, extends outwards (+x)
  edge_suburbs: () => new Builder().add(box(0.36, 0.3, 4, 0.04), '#a9a498', { p: [0.18, 0.1, 0] }).add(box(2, 0.22, 3.92, 0.04), '#d6cfbe', { p: [1.36, 0.1, 0] }).build(),
  edge_highway: () => new Builder().add(box(1.3, 0.12, 4, 0), '#82858a', { p: [0.65, 0.03, 0] }).add(box(0.12, 0.42, 4, 0.03), '#d0d5db', { p: [0.9, 0.86, 0] }).add(box(0.08, 0.1, 4, 0.01), '#9299a1', { p: [0.82, 0.86, 0] }).add(box(0.16, 1, 0.16, 0.02), '#777d85', { p: [1.02, 0.5, 0] }).build(),
  edge_neon: () => neonEdge('#ff4fd8'), edge_neon2: () => neonEdge('#38d6ff'),
  edge_fort: () => {
    const b = new Builder();
    b.add(box(0.7, 0.34, 4, 0.05), '#a39a89', { p: [0.35, 0.12, 0] });
    for (let i = 0; i < 4; i++) b.add(box(0.72, 0.36, 0.5, 0.04), i % 2 ? '#2a2724' : '#ffb627', { p: [0.35, 0.12, -1.5 + i] });
    return b.build();
  },
  edge_snow: () => new Builder().add(sph(1, 9), '#f0f5fa', { p: [0.9, -0.1, -1], s: [1.1, 0.5, 1.5] }).add(sph(1, 9), '#e6eef6', { p: [1, -0.1, 1.1], s: [1.2, 0.42, 1.4] }).add(cyl(0.07, 0.07, 1.5, 6), '#d9482f', { p: [0.5, 0.7, 0] }).add(cyl(0.075, 0.075, 0.3, 6), '#ffffff', { p: [0.5, 1.1, 0] }).build(),
  edge_port: () => new Builder().add(box(0.8, 0.4, 4, 0.05), '#b5b2a8', { p: [0.4, 0.14, 0] }).add(box(0.82, 0.42, 0.9, 0.04), '#3ba99a', { p: [0.4, 0.14, -1.4] }).add(box(0.82, 0.42, 0.9, 0.04), '#3ba99a', { p: [0.4, 0.14, 0.6] }).build(),
  edge_desert: () => new Builder().add(sph(1, 9), '#e4be7c', { p: [0.9, -0.15, -1], s: [1.2, 0.42, 1.6] }).add(sph(1, 9), '#d9b06c', { p: [1.1, -0.15, 1.1], s: [1.3, 0.36, 1.4] }).add(box(0.18, 0.9, 0.18, 0.03), '#8a5f3a', { p: [0.55, 0.45, 0], r: [0.08, 0, 0.1] }).build(),
  edge_jungle: () => {
    const b = new Builder().add(sph(1, 8), '#4a7d36', { p: [1, -0.15, 0], s: [1.1, 0.4, 2.2] });
    for (let i = 0; i < 7; i++) b.add(cone(0.16, 0.8 + (i % 3) * 0.2, 4), i % 2 ? '#5fa648' : '#468a3a', { p: [0.4 + (i % 3) * 0.35, 0.38, -1.75 + i * 0.57], r: [(i % 2) * 0.3 - 0.15, i, 0.25], part: SW });
    return b.build();
  },
  rail: () => new Builder().add(box(0.12, 0.12, 1, 0), '#ffffff', { p: [0, 1.05, 0] }).add(box(0.08, 0.08, 1, 0), '#d0d0d0', { p: [0, 0.6, 0] }).add(box(0.16, 1.1, 0.16, 0.02), '#e8e8e8', { p: [0, 0.55, 0] }).add(box(0.5, 1.1, 1.02, 0), '#8b867c', { p: [0.05, -0.45, 0] }).build(),
  pillar: () => new Builder().add(box(9, 6, 1.6, 0.1), '#7c776d', { p: [0, -3.8, 0] }).build(),
  // rotors of the evacuation helicopter are a spinning part
  heli: () => {
    const b = new Builder(), G = '#4f5d42';
    b.add(sph(1.3, 14), G, { p: [0, 1.8, 0], s: [1, 1, 1.7] }).add(sph(1, 12), '#9fd3ea', { p: [0, 1.9, 1.35], s: [1, 0.85, 1] }).limb([0, 2.1, -1.6], [0, 2.5, -5.6], 0.3, G).add(box(0.16, 1.5, 0.9, 0.03), G, { p: [0, 3, -5.7] });
    for (const s of [-1, 1]) b.limb([s, 0.3, 1.6], [s, 0.3, -1.6], 0.08, '#2a2a2a').limb([s, 0.3, 0.8], [s * 0.6, 1, 0.8], 0.06, '#2a2a2a').limb([s, 0.3, -0.8], [s * 0.6, 1, -0.8], 0.06, '#2a2a2a');
    b.add(cyl(0.12, 0.12, 0.7, 8), '#2a2a2a', { p: [0, 3.2, 0] });
    for (const r of [0, HALF]) b.add(box(9.5, 0.05, 0.36, 0), '#23252a', { p: [0, 3.55, 0], r: [0, r, 0], part: Part.Spin });
    b.add(sph(0.12, 6), '#ff3030', { p: [0, 3.8, -5.7], em: 2.5 });
    return b.build();
  },
};
const neonEdge = (c: string) => new Builder().add(box(0.3, 0.32, 4, 0.03), '#4a4658', { p: [0.15, 0.12, 0] }).add(box(0.12, 0.1, 4, 0), c, { p: [0.2, 0.32, 0], em: 1.6 }).add(box(3.6, 0.26, 3.94, 0.03), '#3d394c', { p: [2.1, 0.12, 0] }).build();
function container(c: string) {
  const b = new Builder();
  b.add(box(3, 3, 7, 0.05), c, { p: [0, 1.5, 0] });
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) b.add(box(0.1, 2.6, 0.34, 0), sh(c, -0.18), { p: [s * 1.52, 1.5, -3 + i * 0.75] });
  b.add(box(0.1, 2.6, 0.1, 0), '#dddddd', { p: [0.3, 1.5, 3.54] }).add(box(0.1, 2.6, 0.1, 0), '#dddddd', { p: [-0.3, 1.5, 3.54] });
  return b.build();
}
function palm(h: number, lean: number) {
  const b = new Builder();
  const at = (k: number): [number, number, number] => [lean * k * k, h * k, 0];
  for (let i = 0; i < 5; i++) b.limb(at(i / 5), at((i + 1) / 5), 0.26 - i * 0.025, i % 2 ? '#8a6a44' : '#7a5c3a');
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785, c = i % 2 ? '#4aa548' : '#378f40', x = Math.cos(a), z = Math.sin(a);
    b.add(sph(1, 8), c, { p: [lean + x * 0.95, h + 0.25, z * 0.95], s: [1.05, 0.08, 0.34], r: [0, -a, 0.15], part: SW }).add(sph(1, 8), sh(c, -0.1), { p: [lean + x * 2.2, h - 0.25, z * 2.2], s: [0.85, 0.07, 0.26], r: [0, -a, -0.65], part: SW });
  }
  for (let i = 0; i < 3; i++) b.add(sph(0.2, 7), '#6b4a2a', { p: [lean + Math.cos(i * 2.1) * 0.28, h - 0.12, Math.sin(i * 2.1) * 0.28] });
  return b.build();
}
function cactus(h: number, c: string) {
  const b = new Builder().limb([0, 0, 0], [0, h, 0], 0.34, c, {}, 9);
  for (const [s, y, l] of [[-1, 0.42, 0.34], [1, 0.58, 0.28]]) b.limb([0, h * y, 0], [s * 0.95, h * y + 0.1, 0], 0.22, sh(c, -0.06), {}, 8).limb([s * 0.95, h * y + 0.1, 0], [s * 0.95, h * (y + l), 0], 0.22, sh(c, 0.05), {}, 8);
  return b.add(sph(0.16, 7), '#ff6f91', { p: [0, h + 0.36, 0] }).build();
}
/** two containers below, one across the top */
function stack(cols: string[]) {
  const b = new Builder();
  const one = (x: number, y: number, c: string) => {
    b.add(box(3, 3, 7, 0.05), c, { p: [x, y + 1.5, 0], ao: 0.15 });
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) b.add(box(0.1, 2.6, 0.34, 0), sh(c, -0.18), { p: [x + s * 1.52, y + 1.5, -3 + i * 0.75] });
  };
  one(0, 0, cols[0]); one(3.2, 0, cols[1]); one(1.4, 3.05, cols[2]);
  return b.build();
}
export const decorModel = (id: string) => mk[id]();
