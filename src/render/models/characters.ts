import { ALLIES, type AllyClassId } from '../../config/allies';
import type { ZombieLook } from '../../config/enemies';
import { Builder, Part, box, caps, cone, cyl, dome, sh, sph, torus, type Rig } from '../kit';

type V3 = [number, number, number];

// All characters stand on y = 0, face +z and are ~1.8 units tall.

export const SURVIVOR_RIG: Rig = [0.85, 0.7, 0.07, 0.035];

const PANTS: Record<AllyClassId, string> = {
  commander: '#2f3b4f', rifleman: '#39424e', gunner: '#3b3230', sniper: '#3f4a2c', medic: '#5b6677', demo: '#37323f',
};

export function survivorModel(cls: AllyClassId, gun = true) {
  const b = new Builder();
  const c = ALLIES[cls].colors;
  const pants = PANTS[cls];
  for (const s of [-1, 1]) {
    const part = s < 0 ? Part.LegL : Part.LegR, piv: V3 = [s * 0.17, 0.68, 0];
    b.limb([s * 0.17, 0.62, 0], [s * 0.18, 0.24, 0], 0.145, pants, { part, piv });
    b.add(box(0.26, 0.2, 0.4, 0.07), '#23211f', { p: [s * 0.18, 0.1, 0.05], part, piv });
    b.add(box(0.2, 0.12, 0.06, 0.02), sh(pants, 0.18), { p: [s * 0.18, 0.4, 0.13], part, piv }); // knee pad
  }
  // torso
  b.add(box(0.7, 0.62, 0.46, 0.14), c.body, { p: [0, 0.98, 0] });
  b.add(box(0.72, 0.1, 0.48, 0.04), '#2a2420', { p: [0, 0.7, 0] });
  b.add(box(0.14, 0.1, 0.05, 0.02), '#d9b45a', { p: [0, 0.7, 0.25] });
  // tactical vest and pouches
  if (cls !== 'medic') {
    const vest = sh(c.body, -0.42);
    b.add(box(0.6, 0.42, 0.52, 0.1), vest, { p: [0, 0.98, 0] });
    for (const x of [-0.18, 0, 0.18]) b.add(box(0.14, 0.16, 0.08, 0.03), sh(vest, 0.14), { p: [x, 0.88, 0.28] });
  } else {
    b.add(box(0.3, 0.1, 0.03, 0.01), c.accent, { p: [0, 1.02, 0.235] });
    b.add(box(0.1, 0.3, 0.03, 0.01), c.accent, { p: [0, 1.02, 0.235] });
  }
  for (const s of [-1, 1]) b.add(sph(0.17, 9), c.accent, { p: [s * 0.36, 1.18, 0], s: [1, 0.75, 1] });
  // backpack: what the player sees most of the time
  switch (cls) {
    case 'medic':
      b.add(box(0.56, 0.56, 0.26, 0.08), '#e63946', { p: [0, 1.0, -0.34] });
      b.add(box(0.34, 0.11, 0.04, 0.01), '#ffffff', { p: [0, 1.0, -0.48] });
      b.add(box(0.11, 0.34, 0.04, 0.01), '#ffffff', { p: [0, 1.0, -0.48] });
      break;
    case 'demo':
      b.add(box(0.56, 0.4, 0.28, 0.08), '#4b4454', { p: [0, 0.94, -0.34] });
      for (const x of [-0.18, 0, 0.18]) b.add(sph(0.11, 8), '#9bd36a', { p: [x, 1.18, -0.36] });
      break;
    case 'sniper':
      b.add(box(0.7, 0.75, 0.1, 0.05), '#4a5a2a', { p: [0, 0.86, -0.27], r: [0.12, 0, 0] });
      b.add(box(0.5, 0.3, 0.12, 0.05), '#5d7036', { p: [0.05, 0.6, -0.33], r: [0.2, 0, 0.1] });
      break;
    case 'commander':
      b.add(box(0.52, 0.52, 0.26, 0.09), sh(c.body, -0.3), { p: [0, 1.0, -0.33] });
      b.add(cyl(0.1, 0.1, 0.56, 8), '#ff9f1c', { p: [0, 1.31, -0.33], r: [0, 0, Math.PI / 2] });
      b.add(cyl(0.015, 0.015, 0.7, 4), '#222222', { p: [-0.22, 1.5, -0.4] });
      b.add(sph(0.035, 6), '#ff5a4a', { p: [-0.22, 1.86, -0.4], em: 2.5 });
      break;
    default:
      b.add(box(0.54, 0.5, 0.26, 0.09), sh(c.body, -0.34), { p: [0, 0.98, -0.33] });
      b.add(cyl(0.1, 0.1, 0.54, 8), c.accent, { p: [0, 1.28, -0.33], r: [0, 0, Math.PI / 2] });
  }
  // arms
  if (gun) {
    b.limb([-0.38, 1.12, 0.02], [-0.3, 0.86, 0.28], 0.105, c.body);
    b.limb([-0.3, 0.86, 0.28], [0.02, 1.0, 0.56], 0.09, sh(c.body, -0.12));
    b.limb([0.38, 1.12, 0.02], [0.42, 0.82, 0.14], 0.105, c.body);
    b.limb([0.42, 0.82, 0.14], [0.2, 0.96, 0.36], 0.09, sh(c.body, -0.12));
    b.add(sph(0.1, 8), c.head, { p: [0.03, 1.0, 0.6] });
    b.add(sph(0.1, 8), c.head, { p: [0.19, 0.96, 0.4] });
  } else {
    for (const s of [-1, 1]) {
      const o = { part: s < 0 ? Part.ArmL : Part.ArmR, piv: [s * 0.38, 1.12, 0] as V3 };
      b.limb([s * 0.38, 1.12, 0], [s * 0.56, 1.42, 0.12], 0.1, c.body, o);
      b.limb([s * 0.56, 1.42, 0.12], [s * 0.5, 1.78, 0.18], 0.085, c.body, o);
      b.add(sph(0.1, 8), c.head, { p: [s * 0.49, 1.88, 0.19], ...o });
    }
  }
  // head
  const H = { part: Part.Head, piv: [0, 1.28, 0] as V3 };
  b.add(sph(0.3, 14), c.head, { p: [0, 1.56, 0.02], s: [1, 1.02, 0.98], ...H });
  for (const s of [-1, 1]) b.add(sph(0.045, 5), '#1c1712', { p: [s * 0.11, 1.57, 0.295], ...H });
  b.add(sph(0.05, 5), sh(c.head, -0.12), { p: [0, 1.5, 0.32], ...H });
  switch (cls) {
    case 'commander':
      b.add(dome(0.335, 0.5), '#247a71', { p: [0, 1.6, 0], ...H });
      b.add(box(0.42, 0.05, 0.28, 0.02), '#1d625b', { p: [0, 1.62, 0.36], r: [0.12, 0, 0], ...H });
      b.add(torus(0.325, 0.04, 14), '#ff9f1c', { p: [0, 1.62, 0], r: [Math.PI / 2, 0, 0], ...H });
      b.add(box(0.12, 0.1, 0.03, 0.01), '#ffd166', { p: [0, 1.74, 0.29], r: [-0.4, 0, 0], ...H });
      break;
    case 'rifleman':
      b.add(dome(0.36, 0.52), '#51653f', { p: [0, 1.58, 0], ...H });
      b.add(torus(0.35, 0.035, 14), '#3d4d2f', { p: [0, 1.57, 0], r: [Math.PI / 2, 0, 0], ...H });
      b.add(box(0.36, 0.13, 0.1, 0.05), '#2a2f36', { p: [0, 1.74, 0.29], r: [-0.45, 0, 0], ...H });
      b.add(box(0.26, 0.07, 0.03, 0.02), '#7fd0ff', { p: [0, 1.75, 0.34], r: [-0.45, 0, 0], ...H });
      break;
    case 'gunner':
      b.add(dome(0.325, 0.48), c.hair, { p: [0, 1.58, -0.02], ...H });
      b.add(torus(0.315, 0.055, 14), '#d43a2f', { p: [0, 1.63, 0], r: [Math.PI / 2 + 0.08, 0, 0], ...H });
      b.add(box(0.08, 0.3, 0.03, 0.01), '#d43a2f', { p: [0.06, 1.46, -0.34], r: [0.25, 0, 0.2], ...H });
      b.add(box(0.08, 0.26, 0.03, 0.01), '#b52c22', { p: [-0.05, 1.48, -0.34], r: [0.2, 0, -0.25], ...H });
      b.add(sph(0.22, 9), '#2a1c14', { p: [0, 1.42, 0.13], s: [1, 0.6, 0.9], ...H }); // beard
      break;
    case 'sniper':
      b.add(dome(0.38, 0.62), '#4a5a2a', { p: [0, 1.56, -0.03], ...H });
      b.add(cone(0.4, 0.4, 10), '#5d7036', { p: [0, 1.28, -0.12], ...H });
      for (let i = 0; i < 7; i++) b.add(cone(0.05, 0.2, 4), i % 2 ? '#7a8f45' : '#3f4d22', { p: [Math.cos(i * 0.9) * 0.3, 1.75 + (i % 3) * 0.05, Math.sin(i * 0.9) * 0.28 - 0.04], r: [Math.sin(i) * 0.8, 0, Math.cos(i * 2) * 0.8], ...H });
      break;
    case 'medic':
      b.add(dome(0.33, 0.6), c.hair, { p: [0, 1.57, -0.04], ...H });
      b.add(sph(0.13, 8), c.hair, { p: [0, 1.62, -0.4], ...H }); // bun
      b.add(cyl(0.27, 0.3, 0.16, 12), '#f7f5ec', { p: [0, 1.82, -0.02], ...H });
      b.add(box(0.17, 0.05, 0.03, 0.005), '#e63946', { p: [0, 1.82, 0.27], ...H });
      b.add(box(0.05, 0.13, 0.03, 0.005), '#e63946', { p: [0, 1.82, 0.27], ...H });
      break;
    case 'demo':
      b.add(dome(0.36, 0.55), '#3d3a46', { p: [0, 1.57, 0], ...H });
      b.add(box(0.44, 0.14, 0.12, 0.05), '#26242c', { p: [0, 1.62, 0.27], ...H });
      b.add(box(0.36, 0.08, 0.04, 0.02), '#9bff6a', { p: [0, 1.62, 0.335], em: 0.8, ...H });
      for (const s of [-1, 1]) b.add(cyl(0.11, 0.11, 0.08, 10), '#26242c', { p: [s * 0.35, 1.53, 0], r: [0, 0, Math.PI / 2], ...H });
      break;
  }
  return b.build();
}

// ───────────────────────── zombies ─────────────────────────

export const ZOMBIE_RIG: Rig = [0.62, 0.16, 0.05, 0.08];
const BLOOD = '#7c1414';

function zombieHead(b: Builder, skin: string, eye: string, y: number, z: number, r: number, hair?: string) {
  const H = { part: Part.Head, piv: [0, y - r, z - 0.05] as V3 };
  b.add(sph(r, 13), skin, { p: [0, y, z], s: [1, 1.05, 0.98], r: [0, 0, 0.12], ...H });
  b.add(box(r * 1.15, r * 0.5, r * 0.8, r * 0.15), sh(skin, -0.18), { p: [0, y - r * 0.72, z + r * 0.35], r: [0.25, 0, 0], ...H }); // jaw
  b.add(box(r * 0.8, r * 0.26, r * 0.1, r * 0.04), '#2b0a0a', { p: [0, y - r * 0.42, z + r * 0.92], ...H });
  for (let i = -1; i <= 1; i++) b.add(box(r * 0.12, r * 0.14, r * 0.08, 0), '#e8e2c4', { p: [i * r * 0.24, y - r * 0.36, z + r * 0.98], ...H });
  for (const s of [-1, 1]) {
    b.add(sph(r * 0.27, 6), sh(skin, -0.55), { p: [s * r * 0.42, y + r * 0.1, z + r * 0.78], s: [1, 0.9, 0.5], ...H });
    b.add(sph(r * 0.17, 6), eye, { p: [s * r * 0.42, y + r * 0.1, z + r * 0.9], s: [1, 1, 0.6], em: 2.2, ...H });
  }
  b.add(sph(r * 0.4, 7), BLOOD, { p: [r * 0.55, y + r * 0.62, z + r * 0.15], s: [1, 0.6, 1], ...H });
  if (hair) {
    b.add(dome(r * 1.06, 0.38, 10), hair, { p: [-r * 0.06, y + r * 0.02, z - r * 0.08], r: [-0.25, 0, 0.12], ...H });
    for (let i = 0; i < 4; i++) b.add(cone(r * 0.16, r * 0.6, 4), hair, { p: [(-0.6 + i * 0.4) * r, y + r * 0.85, z - r * 0.35], r: [-0.9, 0, (i - 1.5) * -0.4], ...H });
  }
}

function zombieLegs(b: Builder, col: string, skin: string, w = 0.17, r = 0.135, hip = 0.66) {
  for (const s of [-1, 1]) {
    const o = { part: s < 0 ? Part.LegL : Part.LegR, piv: [s * w, hip, 0] as V3 };
    b.limb([s * w, hip - 0.06, 0], [s * w, hip * 0.42, 0], r, col, o);
    b.limb([s * w, hip * 0.42, 0], [s * w, 0.14, 0], r * 0.78, s < 0 ? skin : col, o);
    b.add(box(r * 1.7, 0.16, r * 2.6, 0.06), s < 0 ? sh(skin, -0.2) : '#2a2523', { p: [s * w, 0.08, 0.07], ...o });
  }
}

/** outstretched arms */
function zombieArms(b: Builder, sleeve: string, skin: string, x: number, y: number, len: number, r: number, drop = 0.12) {
  for (const s of [-1, 1]) {
    const o = { part: s < 0 ? Part.ArmL : Part.ArmR, piv: [s * x, y, 0] as V3 };
    const d = s < 0 ? drop : drop * 2.4;
    const e: V3 = [s * x * 1.06, y - d * 0.5, len * 0.45], h: V3 = [s * x * 0.86, y - d, len * 0.92];
    b.limb([s * x, y, 0], e, r, sleeve, o);
    b.limb(e, h, r * 0.8, skin, o);
    b.add(box(r * 1.9, r * 0.9, r * 1.9, r * 0.35), sh(skin, -0.12), { p: [h[0], h[1], h[2] + r * 0.9], ...o });
    for (const f of [-0.6, 0, 0.6]) b.add(box(r * 0.42, r * 0.42, r * 1.2, r * 0.15), sh(skin, -0.25), { p: [h[0] + f * r, h[1] - r * 0.15, h[2] + r * 2.1], r: [0.35, 0, 0], ...o });
  }
}

const HAIR = ['#2f2620', '#5a4634', '#3d3d42', '#6b5a3a'];

export function zombieModel(look: ZombieLook, variant = 0) {
  const b = new Builder();
  const { eye, build } = look;
  const skin = sh(look.skin, 0.14), cloth = sh(look.cloth, 0.1), cloth2 = sh(look.cloth2, 0.08);
  switch (build) {
    case 'normal':
    case 'lean': {
      const lean = build === 'lean';
      const w = lean ? 0.27 : 0.31;
      zombieLegs(b, cloth2, skin, lean ? 0.14 : 0.17, lean ? 0.115 : 0.14, lean ? 0.74 : 0.66);
      b.add(box(w * 2.1, 0.62, 0.42, 0.13), cloth, { p: [0, 1.0, lean ? 0.06 : 0.02], r: [lean ? 0.42 : 0.16, 0, 0] });
      b.add(box(w * 1.1, 0.22, 0.05, 0.02), skin, { p: [-0.05, 0.86, lean ? 0.24 : 0.235], r: [0.16, 0, 0.3] }); // torn shirt
      b.add(sph(0.12, 7), BLOOD, { p: [0.14, 1.06, 0.24], s: [1, 1.2, 0.4] });
      b.add(box(w * 2.12, 0.1, 0.44, 0.03), '#2a2420', { p: [0, 0.72, 0] });
      if (variant % 4 === 1) { // office tie
        b.add(box(0.1, 0.42, 0.04, 0.01), '#a31f2a', { p: [0.02, 1.02, 0.27], r: [0.16, 0, 0.15] });
      } else if (variant % 4 === 2) b.add(box(w * 2.2, 0.16, 0.46, 0.05), '#e07b1a', { p: [0, 1.06, 0.03], r: [0.16, 0, 0] }); // hi-vis stripe
      else if (variant % 4 === 3) b.add(box(0.46, 0.5, 0.2, 0.06), '#7a4a2a', { p: [0, 1.02, -0.27], r: [0.16, 0, 0] }); // backpack
      zombieArms(b, cloth, skin, w + 0.09, 1.2, lean ? 0.72 : 0.8, lean ? 0.085 : 0.1, lean ? 0.3 : 0.1);
      zombieHead(b, skin, eye, lean ? 1.56 : 1.58, lean ? 0.24 : 0.12, 0.3, HAIR[variant % 4]);
      break;
    }
    case 'huge': {
      zombieLegs(b, cloth2, cloth2, 0.24, 0.2, 0.62);
      b.add(box(0.86, 0.62, 0.62, 0.2), cloth, { p: [0, 0.9, 0.02] });
      b.add(box(1.16, 0.5, 0.7, 0.22), skin, { p: [0, 1.22, 0.04], r: [0.2, 0, 0] });
      for (const s of [-1, 1]) b.add(sph(0.3, 10), sh(skin, 0.06), { p: [s * 0.56, 1.32, 0], s: [1, 0.9, 1] });
      b.add(torus(0.34, 0.045, 14), '#8b8f96', { p: [0, 1.36, 0.12], r: [1.2, 0, 0] }); // chain
      b.add(torus(0.5, 0.05, 16), '#6b6f76', { p: [0, 1.0, 0.02], r: [Math.PI / 2 - 0.4, 0.35, 0], s: [1, 0.75, 1] });
      for (const s of [-1, 1]) {
        const o = { part: s < 0 ? Part.ArmL : Part.ArmR, piv: [s * 0.6, 1.28, 0] as V3 };
        b.limb([s * 0.62, 1.24, 0], [s * 0.76, 0.84, 0.24], 0.17, skin, o);
        b.limb([s * 0.76, 0.84, 0.24], [s * 0.64, 0.62, 0.62], 0.19, sh(skin, -0.08), o);
        b.add(box(0.36, 0.34, 0.36, 0.11), sh(skin, -0.2), { p: [s * 0.62, 0.56, 0.78], ...o });
        b.add(cyl(0.21, 0.21, 0.16, 10), '#4d5057', { p: [s * 0.68, 0.7, 0.5], r: [1.0, 0, 0], ...o });
      }
      b.add(sph(0.16, 8), BLOOD, { p: [-0.2, 1.24, 0.38], s: [1.3, 0.8, 0.3] });
      zombieHead(b, skin, eye, 1.6, 0.24, 0.24);
      break;
    }
    case 'fat': {
      zombieLegs(b, cloth2, cloth2, 0.24, 0.16, 0.5);
      b.add(sph(0.62, 16), skin, { p: [0, 0.94, 0.06], s: [1.06, 0.98, 1] });
      b.add(dome(0.64, 0.42, 16), cloth, { p: [0, 0.98, 0.02], s: [1.06, 0.95, 1.02] });
      b.add(torus(0.6, 0.07, 18), cloth2, { p: [0, 0.68, 0.04], r: [Math.PI / 2, 0, 0], s: [1, 0.96, 1] });
      for (const [x, y, z, r] of [[-0.3, 0.98, 0.54, 0.13], [0.26, 0.8, 0.58, 0.16], [0.48, 1.12, 0.3, 0.11], [0.02, 1.16, 0.58, 0.1], [-0.52, 0.8, 0.28, 0.12], [-0.3, 1.22, -0.44, 0.14], [0.32, 1.06, -0.5, 0.13]])
        b.add(sph(r, 8), '#d8f04a', { p: [x, y, z], em: 0.9 });
      zombieArms(b, skin, skin, 0.56, 1.12, 0.62, 0.12, 0.2);
      zombieHead(b, skin, eye, 1.62, 0.14, 0.26);
      break;
    }
    case 'hunch': {
      zombieLegs(b, cloth2, skin, 0.16, 0.125, 0.62);
      b.add(box(0.62, 0.64, 0.46, 0.16), cloth, { p: [0, 0.96, 0.04], r: [0.62, 0, 0] });
      b.add(sph(0.33, 10), skin, { p: [0, 1.2, -0.12], s: [1.1, 0.9, 1] });
      for (let i = 0; i < 4; i++) b.add(cone(0.07, 0.26, 5), '#d8e6a0', { p: [0, 1.42 - i * 0.12, -0.2 - i * 0.09], r: [-0.8 - i * 0.2, 0, 0] });
      zombieArms(b, cloth, skin, 0.38, 1.12, 0.66, 0.09, 0.45);
      b.add(sph(0.25, 11), '#c6ff3a', { p: [0, 1.04, 0.42], s: [1.1, 0.95, 1], em: 1.1 }); // acid sac
      zombieHead(b, skin, eye, 1.4, 0.38, 0.28);
      break;
    }
    case 'riot': {
      zombieLegs(b, cloth2, cloth2, 0.18, 0.16, 0.66);
      b.add(box(0.74, 0.66, 0.5, 0.13), cloth, { p: [0, 1.0, 0] });
      b.add(box(0.64, 0.46, 0.58, 0.1), '#1a2132', { p: [0, 1.02, 0] });
      for (const s of [-1, 1]) b.add(sph(0.2, 9), '#1a2132', { p: [s * 0.4, 1.22, 0], s: [1, 0.8, 1.1] });
      b.limb([-0.4, 1.14, 0], [-0.42, 0.92, 0.4], 0.1, cloth);
      b.limb([0.4, 1.14, 0], [0.46, 0.96, 0.34], 0.1, cloth, { part: Part.ArmR, piv: [0.4, 1.14, 0] });
      b.limb([0.46, 0.96, 0.34], [0.48, 1.42, 0.5], 0.045, '#17181c', { part: Part.ArmR, piv: [0.4, 1.14, 0] });
      // shield
      b.add(box(0.92, 1.24, 0.07, 0.05), '#5f7690', { p: [-0.12, 0.88, 0.56], r: [-0.08, 0, 0] });
      b.add(box(0.8, 0.34, 0.03, 0.02), '#a9d4f0', { p: [-0.12, 1.2, 0.575], r: [-0.08, 0, 0], em: 0.15 });
      b.add(box(0.74, 0.17, 0.03, 0.01), '#e8ecf2', { p: [-0.12, 0.8, 0.605], r: [-0.08, 0, 0] });
      b.add(sph(0.14, 7), BLOOD, { p: [0.12, 0.6, 0.61], s: [1.2, 1, 0.2] });
      zombieHead(b, skin, eye, 1.56, 0.06, 0.28);
      const H = { part: Part.Head, piv: [0, 1.28, 0] as V3 };
      b.add(dome(0.36, 0.56, 14), '#1d2840', { p: [0, 1.58, 0.02], ...H });
      b.add(box(0.52, 0.3, 0.05, 0.02), '#8fc6ea', { p: [0, 1.76, 0.33], r: [-0.75, 0, 0], ...H });
      break;
    }
    case 'screamer': {
      b.add(cone(0.42, 0.95, 12), cloth, { p: [0, 0.5, 0], part: Part.Sway });
      for (let i = 0; i < 9; i++) b.add(cone(0.09, 0.34, 4), cloth2, { p: [Math.cos(i * 0.7) * 0.34, 0.12, Math.sin(i * 0.7) * 0.34], r: [Math.PI, 0, 0], part: Part.Sway });
      b.add(box(0.5, 0.56, 0.36, 0.13), cloth, { p: [0, 1.02, 0] });
      zombieArms(b, skin, skin, 0.33, 1.2, 0.8, 0.065, -0.25);
      const H = { part: Part.Head, piv: [0, 1.3, 0] as V3 };
      b.add(sph(0.36, 12), '#241a2b', { p: [0, 1.62, -0.06], s: [1.05, 1.1, 1], ...H });
      b.add(box(0.62, 0.95, 0.2, 0.09), '#241a2b', { p: [0, 1.2, -0.22], r: [0.1, 0, 0], ...H });
      b.add(sph(0.29, 12), skin, { p: [0, 1.58, 0.1], ...H });
      b.add(sph(0.14, 9), '#3a0a30', { p: [0, 1.46, 0.33], s: [0.9, 1.4, 0.5], ...H });
      b.add(sph(0.08, 8), '#ff5cf0', { p: [0, 1.45, 0.38], s: [0.9, 1.4, 0.4], em: 1.6, ...H });
      for (const s of [-1, 1]) b.add(sph(0.055, 7), eye, { p: [s * 0.12, 1.65, 0.36], em: 2.6, ...H });
      break;
    }
    case 'crawler': {
      b.add(box(0.7, 0.4, 0.95, 0.16), cloth, { p: [0, 0.36, -0.15], r: [-0.12, 0, 0] });
      b.limb([-0.2, 0.24, -0.6], [-0.26, 0.12, -1.15], 0.13, cloth2);
      b.limb([0.2, 0.24, -0.6], [0.3, 0.12, -0.95], 0.13, skin);
      b.add(sph(0.12, 7), BLOOD, { p: [0.32, 0.12, -1.05] });
      for (const s of [-1, 1]) {
        const o = { part: s < 0 ? Part.LegL : Part.LegR, piv: [s * 0.4, 0.44, 0.22] as V3 };
        b.limb([s * 0.4, 0.44, 0.2], [s * 0.58, 0.4, 0.58], 0.11, skin, o);
        b.limb([s * 0.58, 0.4, 0.58], [s * 0.44, 0.08, 0.95], 0.1, skin, o);
        b.add(box(0.24, 0.1, 0.26, 0.04), sh(skin, -0.2), { p: [s * 0.44, 0.06, 1.02], ...o });
      }
      zombieHead(b, skin, eye, 0.66, 0.46, 0.32, HAIR[0]);
      break;
    }
  }
  return b.build();
}

// ───────────────────────── guns ─────────────────────────

/** Weapon models; origin = grip position in the holder's local space, barrel along +z. */
export function gunModel(id: string) {
  const b = new Builder();
  const D = '#2b2e36', M = '#4a4f5a', W = '#7a4f2c';
  b.def = { p: [0.12, 1.02, 0.4] };
  const at = (g: Parameters<Builder['add']>[0], col: string, x: number, y: number, z: number, r: V3 = [0, 0, 0], em = 0) => b.add(g, col, { p: [0.12 + x, 1.02 + y, 0.4 + z], r, em });
  const rod = (rad: number, len: number, col: string, x: number, y: number, z: number, em = 0) => at(cyl(rad, rad, len, 8), col, x, y, z, [Math.PI / 2, 0, 0], em);
  switch (id) {
    case 'pistol': case 'a_pistol':
      at(box(0.09, 0.13, 0.42, 0.02), D, 0, 0.04, 0.2); at(box(0.08, 0.2, 0.12, 0.02), '#1d1f24', 0, -0.08, 0.05, [0.2, 0, 0]);
      break;
    case 'smg':
      at(box(0.12, 0.17, 0.5, 0.03), D, 0, 0.03, 0.18); rod(0.04, 0.3, M, 0, 0.04, 0.55);
      at(box(0.08, 0.34, 0.11, 0.02), M, 0, -0.18, 0.24); at(box(0.05, 0.1, 0.3, 0.01), D, 0, 0.02, -0.2);
      break;
    case 'shotgun': case 'a_shotgun': {
      const k = id === 'shotgun' ? 1 : 0.75;
      for (const x of [-0.035, 0.035]) rod(0.04, 0.95 * k, M, x, 0.06, 0.48 * k);
      at(box(0.14, 0.11, 0.3, 0.03), W, 0, -0.02, 0.4 * k); at(box(0.1, 0.15, 0.42, 0.03), W, 0, -0.04, -0.14, [0.16, 0, 0]);
      break;
    }
    case 'rifle': case 'a_rifle':
      at(box(0.11, 0.16, 0.62, 0.03), id === 'rifle' ? '#565f49' : D, 0, 0.03, 0.18); rod(0.03, 0.5, D, 0, 0.05, 0.7);
      at(box(0.07, 0.26, 0.13, 0.02), M, 0, -0.16, 0.26, [-0.2, 0, 0]); at(box(0.08, 0.15, 0.3, 0.03), D, 0, -0.01, -0.24);
      rod(0.045, 0.2, '#16181c', 0, 0.17, 0.18);
      break;
    case 'a_sniper':
      at(box(0.11, 0.14, 0.7, 0.03), '#66503a', 0, 0.02, 0.12); rod(0.028, 1.0, D, 0, 0.05, 0.95); rod(0.045, 0.12, D, 0, 0.05, 1.45);
      rod(0.055, 0.36, '#16181c', 0, 0.18, 0.12); rod(0.045, 0.02, '#8fe8ff', 0, 0.18, 0.31, 1);
      break;
    case 'minigun':
      for (let i = 0; i < 6; i++) rod(0.035, 1.0, M, Math.cos(i * 1.047) * 0.09, Math.sin(i * 1.047) * 0.09, 0.62);
      rod(0.15, 0.12, D, 0, 0, 1.0); rod(0.15, 0.1, D, 0, 0, 0.55); at(box(0.3, 0.32, 0.46, 0.08), '#5f6672', 0, 0, 0.12); at(box(0.24, 0.24, 0.24, 0.04), '#c89a34', -0.24, -0.1, 0.14);
      break;
    case 'launcher':
      rod(0.13, 1.35, '#5d6b43', 0, 0.12, 0.22); rod(0.165, 0.16, D, 0, 0.12, 0.88); at(cone(0.13, 0.3, 10), '#d9542b', 0, 0.12, 1.06, [Math.PI / 2, 0, 0]);
      at(box(0.09, 0.22, 0.12, 0.02), D, 0, -0.08, 0.16); at(box(0.1, 0.14, 0.18, 0.02), D, -0.14, 0.22, 0.3);
      break;
    case 'a_grenade':
      rod(0.09, 0.5, D, 0, 0.05, 0.34); at(cyl(0.16, 0.16, 0.2, 10), '#5d6b43', 0, 0, 0.1, [Math.PI / 2, 0, 0]); at(box(0.08, 0.14, 0.3, 0.03), D, 0, -0.02, -0.18);
      break;
    case 'flamer':
      rod(0.06, 0.8, M, 0, 0.05, 0.5); at(box(0.16, 0.2, 0.42, 0.05), '#c4452a', 0, 0, 0.1); rod(0.09, 0.14, D, 0, 0.05, 0.9);
      at(cyl(0.11, 0.11, 0.42, 9), '#d8592f', -0.16, -0.12, 0.14, [Math.PI / 2, 0, 0]); at(sph(0.05, 6), '#ffb347', 0, 0.05, 1.0, [0, 0, 0], 2.5);
      break;
    case 'railgun':
      for (const y of [-0.05, 0.13]) at(box(0.1, 0.07, 1.2, 0.02), '#d6dde6', 0, y, 0.52);
      at(box(0.05, 0.09, 1.1, 0), '#7df9ff', 0, 0.04, 0.5, [0, 0, 0], 2.4); at(box(0.2, 0.3, 0.42, 0.05), '#39424f', 0, 0.02, 0);
      for (const z of [0.3, 0.6, 0.9]) at(box(0.17, 0.26, 0.07, 0.02), '#39424f', 0, 0.04, z);
      break;
  }
  void caps;
  return b.build();
}
