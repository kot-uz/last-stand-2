import * as THREE from 'three';
import type { BossKind } from '../../config/enemies';
import type { Boss } from '../../sim/world';
import { Batch, Builder, S, box, cone, cyl, dome, sh, sph, torus, wx, wz, type Inst } from '../kit';

type V3 = [number, number, number];
const HALF = Math.PI / 2;

/** Hierarchical puppet: each joint is an Object3D that draws one batch instance. */
export class Puppet {
  root = new THREE.Object3D();
  j: Record<string, THREE.Object3D> = {};
  batches: Batch[] = [];
  private draws: { o: THREE.Object3D; b: Batch }[] = [];
  constructor(public kind: BossKind) {}
  joint(name: string, b: Builder, pos: V3, parent = 'root') {
    const batch = new Batch(b.build(), 1);
    const o = new THREE.Object3D();
    o.position.set(...pos);
    (parent === 'root' ? this.root : this.j[parent]).add(o);
    this.j[name] = o;
    this.batches.push(batch);
    this.draws.push({ o, b: batch });
    return this;
  }
  draw(opt: Inst) {
    this.root.updateMatrixWorld(true);
    for (const { o, b } of this.draws) { b.begin(); b.putM(o.matrixWorld, opt); b.end(); }
  }
  hide() { for (const b of this.batches) { b.begin(); b.end(); } }
}

export function bossPuppet(kind: BossKind): Puppet {
  const P = new Puppet(kind);
  switch (kind) {
    case 'butcher': {
      const skin = '#a8bf86', dark = '#4a3a33';
      const body = new Builder();
      body.add(sph(1.45, 18), skin, { p: [0, 0, 0], s: [1.1, 1, 0.98] }).add(box(2.2, 1.9, 0.5, 0.2), '#efe7d6', { p: [0, -0.1, 1.24], r: [-0.05, 0, 0] });
      body.add(box(2.0, 0.9, 0.3, 0.1), '#e2d8c4', { p: [0, -1.2, 1.2] }).add(torus(1.42, 0.1, 20), '#5d3f28', { p: [0, -0.75, 0], r: [HALF, 0, 0], s: [1.1, 1, 1] });
      for (const [x, y, r] of [[-0.5, 0.2, 0.34], [0.4, -0.4, 0.42], [-0.1, -0.9, 0.3], [0.65, 0.4, 0.2]]) body.add(sph(r, 9), '#8e1616', { p: [x, y, 1.47], s: [1, 1.2, 0.12] });
      for (const s of [-1, 1]) { body.add(sph(0.72, 12), sh(skin, 0.05), { p: [s * 1.45, 0.85, -0.05], s: [1, 0.85, 1] }); body.add(box(0.26, 1.7, 0.1, 0.03), '#5d3f28', { p: [s * 0.65, 0.7, 1.12], r: [-0.5, 0, 0] }); }
      for (let i = 0; i < 5; i++) body.add(cone(0.12, 0.5, 5), '#d8d2bc', { p: [0, 1 - i * 0.4, -1.3 - Math.sin(i) * 0.1], r: [-1.2, 0, 0] });
      P.joint('body', body, [0, 2.5, 0]);
      const head = new Builder();
      head.add(sph(0.72, 14), sh(skin, 0.1), { p: [0, 0.3, 0.1] }).add(cyl(0.3, 0.34, 0.34, 12), '#e3a79c', { p: [0, 0.18, 0.85], r: [HALF, 0, 0] });
      for (const s of [-1, 1]) {
        head.add(sph(0.08, 6), '#4a1f1f', { p: [s * 0.13, 0.2, 1.02] }).add(cone(0.24, 0.5, 5), skin, { p: [s * 0.55, 0.85, 0], r: [0, 0, -s * 0.6] });
        head.add(sph(0.12, 8), '#ff3b1f', { p: [s * 0.3, 0.46, 0.68], em: 2.8 }).add(cone(0.09, 0.42, 6), '#fff6dc', { p: [s * 0.32, -0.06, 0.8], r: [0.3, 0, 0] });
      }
      head.add(box(0.8, 0.12, 0.14, 0.03), '#5c6b42', { p: [0, 0.64, 0.66], r: [0.2, 0, 0] });
      P.joint('head', head, [0, 1.1, 0.5], 'body');
      for (const s of [-1, 1]) {
        const n = s < 0 ? 'L' : 'R';
        P.joint('leg' + n, new Builder().limb([0, 0, 0], [0, -0.75, 0], 0.46, dark).add(box(0.85, 0.42, 1.2, 0.14), '#26211e', { p: [0, -1.05, 0.15] }), [s * 0.7, 1.25, 0]);
        const arm = new Builder().limb([0, 0, 0], [s * 0.35, -1.0, 0.2], 0.4, skin).limb([s * 0.35, -1.0, 0.2], [s * 0.2, -1.7, 0.9], 0.36, sh(skin, -0.06)).add(sph(0.42, 10), sh(skin, -0.15), { p: [s * 0.2, -1.8, 1.05] });
        arm.add(cyl(0.42, 0.42, 0.3, 12), '#5d3f28', { p: [s * 0.24, -1.55, 0.72], r: [0.9, 0, 0] });
        if (s > 0) arm.add(cyl(0.1, 0.1, 1.2, 8), '#5a3d28', { p: [0.2, -1.6, 1.4], r: [HALF, 0, 0] }).add(box(0.12, 1.15, 1.7, 0.04), '#d8dee6', { p: [0.2, -1.35, 2.5] }).add(box(0.05, 0.3, 1.72, 0), '#ffffff', { p: [0.2, -1.95, 2.5] }).add(box(0.14, 0.5, 0.8, 0.04), '#8e1616', { p: [0.2, -1.75, 2.9] });
        else arm.add(torus(0.34, 0.08, 12), '#c2c8d0', { p: [-0.2, -2.3, 1.3], r: [0, HALF, 0] }).add(cone(0.1, 0.4, 6), '#c2c8d0', { p: [-0.2, -2.4, 1.72] });
        P.joint('arm' + n, arm, [s * 1.6, 0.85, 0], 'body');
      }
      break;
    }
    case 'brood': {
      const V = '#8a45b0', D = '#57307a';
      const ab = new Builder();
      ab.add(sph(2.3, 20), V, { p: [0, 0.6, -1.8], s: [1, 0.86, 1.15] });
      const eggs: [number, number, number, number][] = [[-1, 2.0, -1.3, 0.5], [0.8, 2.2, -1.8, 0.6], [0, 2.3, -0.7, 0.45], [1.5, 1.5, -0.9, 0.5], [-1.6, 1.4, -2.2, 0.55], [-0.4, 2.3, -2.6, 0.55], [1.2, 1.7, -3.0, 0.5], [-1.9, 0.8, -1.1, 0.42], [2.0, 0.7, -2.2, 0.45]];
      for (const [x, y, z, r] of eggs) ab.add(sph(r, 10), '#e9b8ff', { p: [x, y, z], em: 0.8 }).add(sph(r * 0.45, 7), '#b6ff5a', { p: [x * 1.05, y * 1.05, z + r * 0.6], em: 1.6 });
      for (let i = 0; i < 4; i++) ab.add(torus(2.0 - Math.abs(i - 1.5) * 0.25, 0.1, 20), D, { p: [0, 0.6, -0.5 - i * 0.9], s: [1.08, 0.92, 1] });
      P.joint('abdomen', ab, [0, 1.7, 0]);
      const th = new Builder();
      th.add(sph(1.25, 14), D, { p: [0, 0, 0.6], s: [1.1, 0.85, 1] }).add(sph(0.95, 14), sh(D, 0.08), { p: [0, 0.15, 1.75], s: [1.1, 0.9, 1] });
      for (const [x, y, r] of [[-0.42, 0.42, 0.2], [0.42, 0.42, 0.2], [-0.18, 0.6, 0.14], [0.18, 0.6, 0.14], [-0.66, 0.2, 0.14], [0.66, 0.2, 0.14], [-0.2, 0.28, 0.11], [0.2, 0.28, 0.11]]) th.add(sph(r, 8), '#d6ff3a', { p: [x, y, 2.55 - Math.abs(x) * 0.35], em: 2.2 });
      for (const s of [-1, 1]) th.limb([s * 0.35, -0.2, 2.4], [s * 0.5, -0.7, 2.9], 0.15, '#3a1e52').add(cone(0.15, 0.6, 6), '#f2e8d0', { p: [s * 0.4, -0.98, 2.95], r: [Math.PI - 0.2, 0, s * 0.35] });
      P.joint('thorax', th, [0, 1.7, 0.6]);
      for (let i = 0; i < 8; i++) {
        const s = i < 4 ? -1 : 1;
        P.joint('u' + i, new Builder().limb([0, 0, 0], [s * 2.0, 1.4, 0], 0.22, D).add(sph(0.3, 8), V, { p: [s * 2.0, 1.4, 0] }), [s * 0.8, 1.7, 0.9 - (i % 4) * 0.55]);
        P.joint('l' + i, new Builder().limb([0, 0, 0], [s * 1.2, -2.9, 0], 0.15, sh(D, -0.2)).add(cone(0.16, 0.7, 6), '#22122f', { p: [s * 1.28, -3.2, 0], r: [Math.PI, 0, 0] }), [s * 2.0, 1.4, 0], 'u' + i);
      }
      break;
    }
    case 'siren': {
      const pale = '#ebe6da', gown = '#7d4690';
      const body = new Builder();
      body.add(cone(1.15, 2.7, 16), gown, { p: [0, -1.3, 0], s: [1, 1, 0.85] }).add(sph(0.6, 12), gown, { p: [0, 0.15, 0], s: [1, 1.05, 0.75] });
      for (let i = 0; i < 12; i++) body.add(cone(0.24, 1.1, 4), i % 2 ? sh(gown, -0.35) : sh(gown, 0.15), { p: [Math.cos(i * 0.52) * 0.95, -2.75, Math.sin(i * 0.52) * 0.8], r: [Math.PI, 0, 0] });
      body.add(torus(0.62, 0.07, 18), '#ff5cf0', { p: [0, -0.28, 0], r: [HALF, 0, 0], s: [1, 0.78, 1], em: 2 }).add(sph(0.2, 9), '#ff5cf0', { p: [0, 0.3, 0.46], em: 2.6 });
      P.joint('body', body, [0, 3.7, 0]);
      const head = new Builder();
      head.add(sph(0.56, 16), pale, { p: [0, 0.4, 0] }).add(sph(0.66, 14), '#1f1726', { p: [0, 0.5, -0.18], s: [1.05, 1.05, 1] });
      head.add(sph(0.21, 10), '#3a0a30', { p: [0, 0.16, 0.46], s: [0.85, 1.5, 0.5] }).add(sph(0.12, 8), '#ff5cf0', { p: [0, 0.16, 0.54], s: [0.9, 1.6, 0.4], em: 2.2 });
      for (const s of [-1, 1]) head.add(sph(0.1, 8), '#ff5cf0', { p: [s * 0.21, 0.5, 0.5], em: 3 }).add(cone(0.12, 1.0, 6), '#b9a6c8', { p: [s * 0.5, 1.1, -0.1], r: [0, 0, -s * 0.5] });
      P.joint('head', head, [0, 0.8, 0.05], 'body');
      for (let i = 0; i < 5; i++) P.joint('hair' + i, new Builder().add(box(0.42, 2.6, 0.18, 0.09), i % 2 ? '#2a1f33' : '#1f1726', { p: [0, -1.2, 0] }).add(cone(0.2, 0.8, 4), '#1f1726', { p: [0, -2.8, 0], r: [Math.PI, 0, 0] }), [(i - 2) * 0.27, 0.65, -0.55 + Math.abs(i - 2) * 0.14], 'head');
      for (const s of [-1, 1]) {
        const a = new Builder().limb([0, 0, 0], [s * 1.0, 0.1, 0.15], 0.15, pale).limb([s * 1.0, 0.1, 0.15], [s * 1.75, 0.65, 0.5], 0.12, pale).add(sph(0.18, 8), pale, { p: [s * 1.8, 0.72, 0.55] });
        for (let f = 0; f < 4; f++) a.limb([s * 1.8, 0.75, 0.55], [s * (1.95 + f * 0.06), 1.25 - f * 0.14, 0.4 + f * 0.16], 0.04, sh(pale, -0.15), {}, 5);
        P.joint(s < 0 ? 'armL' : 'armR', a, [s * 0.5, 0.45, 0], 'body');
      }
      break;
    }
    case 'colossus': {
      const skin = '#87995f', stone = '#6a6e77', hot = '#ff8a2a';
      const body = new Builder();
      body.add(box(4.2, 2.6, 2.6, 0.7), skin, { p: [0, 0.6, 0] }).add(sph(1.6, 14), sh(skin, -0.1), { p: [0, -0.7, 0.1], s: [1.05, 0.85, 0.9] });
      body.add(box(1.8, 1.4, 0.5, 0.12), stone, { p: [-0.95, 0.9, 1.3], r: [0, 0, 0.12] }).add(box(1.6, 1.2, 0.5, 0.12), sh(stone, 0.12), { p: [1.05, 0.8, 1.32], r: [0, 0, -0.16] }).add(box(3.6, 0.5, 2.8, 0.12), '#3f424a', { p: [0, -0.9, 0] });
      for (const s of [-1, 1]) { body.add(sph(1.15, 12), sh(stone, -0.05), { p: [s * 2.2, 1.6, 0], s: [1, 0.8, 1] }); for (let i = 0; i < 3; i++) body.add(cone(0.22, 1.1, 5), '#b9bdc6', { p: [s * (1.8 + i * 0.45), 2.6 - i * 0.18, -0.2 + i * 0.2], r: [0, 0, -s * (0.2 + i * 0.3)] }); }
      const crack: [V3, V3][] = [[[-1.7, -0.1, 1.4], [-0.8, 0.0, 1.62]], [[-0.8, 0.0, 1.62], [-0.1, 0.5, 1.5]], [[-0.1, 0.5, 1.5], [0.1, 1.5, 1.42]], [[-0.1, 0.5, 1.5], [0.7, -0.1, 1.6]], [[0.7, -0.1, 1.6], [1.7, 0.0, 1.38]], [[0.1, 1.5, 1.42], [0.6, 1.8, 1.3]], [[-0.8, 0, 1.62], [-0.9, -0.8, 1.55]], [[0.7, -0.1, 1.6], [0.6, -0.9, 1.52]]];
      for (const [a, c] of crack) body.limb(a, c, 0.09, hot, { em: 2.6 }, 5);
      body.add(cyl(0.2, 0.2, 3, 7), '#8d5a3a', { p: [-1.2, 2.6, -1.0], r: [0.4, 0, 0.3] }).add(cyl(0.12, 0.12, 2.4, 6), '#8d5a3a', { p: [0.8, 2.5, -1.1], r: [0.5, 0, -0.2] });
      P.joint('body', body, [0, 4.0, 0]);
      const head = new Builder();
      head.add(box(1.4, 1.2, 1.3, 0.4), sh(skin, 0.08), { p: [0, 0.3, 0.2] }).add(box(1.3, 0.5, 0.7, 0.16), sh(skin, -0.12), { p: [0, -0.2, 0.62] }).add(box(1.5, 0.42, 0.6, 0.12), stone, { p: [0, 0.76, 0.6], r: [0.2, 0, 0] }).add(box(0.9, 0.16, 0.1, 0), hot, { p: [0, -0.1, 0.98], em: 2 });
      for (const s of [-1, 1]) head.add(box(0.3, 0.16, 0.1, 0.03), '#ffb03a', { p: [s * 0.32, 0.42, 0.9], r: [0, 0, s * 0.25], em: 3 }).add(cone(0.12, 0.5, 5), '#efe6cc', { p: [s * 0.45, 0.06, 0.95] });
      P.joint('head', head, [0, 1.9, 0.7], 'body');
      for (const s of [-1, 1]) {
        const n = s < 0 ? 'L' : 'R';
        P.joint('leg' + n, new Builder().limb([0, 0, 0], [0, -1.6, 0], 0.72, '#54463c').add(box(1.6, 0.8, 2.0, 0.24), stone, { p: [0, -2.4, 0.2] }).add(box(1.1, 0.8, 0.4, 0.1), stone, { p: [0, -1.1, 0.7] }), [s * 1.2, 2.8, 0]);
        const a = new Builder().limb([0, 0, 0], [s * 0.6, -1.7, 0.3], 0.6, skin).limb([s * 0.6, -1.7, 0.3], [s * 0.3, -2.9, 1.1], 0.62, sh(skin, -0.08)).add(box(1.7, 1.5, 1.6, 0.35), stone, { p: [s * 0.3, -3.2, 1.4] });
        for (let i = 0; i < 3; i++) a.add(box(0.42, 0.44, 0.4, 0.1), sh(stone, 0.2), { p: [s * 0.3 - 0.5 + i * 0.5, -3.1, 2.25] });
        a.limb([s * 0.5, -1.9, 0.95], [s * 0.4, -2.6, 1.65], 0.08, hot, { em: 2.6 }, 5).add(torus(0.74, 0.13, 14), '#3f424a', { p: [s * 0.45, -2.35, 0.75], r: [0.9, 0, 0] });
        P.joint('arm' + n, a, [s * 2.4, 1.2, 0], 'body');
      }
      break;
    }
    case 'wendigo': {
      const fur = '#dfe7ee', hide = '#8296a8', claw = '#2b3440', ice = '#7fe0ff';
      const body = new Builder();
      body.add(sph(1.15, 14), fur, { p: [0, 0.7, 0], s: [1.3, 1, 0.9] }).add(sph(0.75, 12), hide, { p: [0, -0.5, 0.05], s: [0.95, 1.15, 0.8] });
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) body.limb([s * 0.1, 0.1 - i * 0.3, 0.78 - i * 0.05], [s * 0.72, 0.26 - i * 0.3, 0.45], 0.07, '#f4f1e6', {}, 5);
      for (let i = 0; i < 16; i++) { const a = i * 0.393; body.add(cone(0.34, 1.2, 5), i % 2 ? fur : sh(fur, -0.12), { p: [Math.cos(a) * 1.25, 0.65, Math.sin(a) * 0.8], r: [Math.PI - Math.sin(a) * 0.35, 0, Math.cos(a) * 0.35] }); }
      for (let i = 0; i < 5; i++) body.add(cone(0.16, 1 - i * 0.12, 5), ice, { p: [0, 1.5 - i * 0.42, -0.95], r: [-1.0, 0, 0], em: 0.7 });
      P.joint('body', body, [0, 3.7, 0]);
      const head = new Builder(), bone = '#efe9d8';
      head.add(sph(0.6, 12), bone, { p: [0, 0.3, 0.1] }).add(box(0.62, 0.5, 1.25, 0.16), bone, { p: [0, 0.08, 0.85], r: [0.15, 0, 0] }).add(box(0.5, 0.16, 1.0, 0.06), sh(bone, -0.2), { p: [0, -0.34, 0.7], r: [0.3, 0, 0] });
      for (const s of [-1, 1]) {
        head.add(sph(0.17, 8), '#131a24', { p: [s * 0.33, 0.42, 0.55] }).add(sph(0.11, 8), ice, { p: [s * 0.35, 0.43, 0.67], em: 3.2 });
        for (let i = 0; i < 3; i++) head.add(cone(0.05, 0.24, 4), '#ffffff', { p: [s * 0.24, -0.2, 0.75 + i * 0.24], r: [Math.PI, 0, 0] });
        const A: [V3, V3, number][] = [[[s * 0.35, 0.75, -0.05], [s * 1.0, 1.4, -0.25], 0.13], [[s * 1.0, 1.4, -0.25], [s * 1.5, 2.4, -0.1], 0.1], [[s * 1.0, 1.4, -0.25], [s * 0.85, 2.3, 0.15], 0.08], [[s * 1.25, 1.9, -0.18], [s * 2.0, 2.1, 0.15], 0.07]];
        for (const [a, c, r] of A) head.limb(a, c, r, '#6d5a48', {}, 6);
      }
      P.joint('head', head, [0, 1.45, 0.6], 'body');
      for (const s of [-1, 1]) {
        const n = s < 0 ? 'L' : 'R';
        P.joint('leg' + n, new Builder().limb([0, 0, 0], [0, -1.3, 0.5], 0.38, fur).limb([0, -1.3, 0.5], [0, -2.4, -0.1], 0.22, hide).add(box(0.6, 0.3, 1.0, 0.1), claw, { p: [0, -2.6, 0.2] }), [s * 0.65, 2.75, 0]);
        const arm = new Builder().limb([0, 0, 0], [s * 0.6, -1.5, 0.1], 0.33, fur).limb([s * 0.6, -1.5, 0.1], [s * 0.5, -2.8, 0.9], 0.22, hide).add(sph(0.34, 9), hide, { p: [s * 0.5, -2.9, 1.0] });
        for (let i = 0; i < 4; i++) arm.add(cone(0.09, 1.0, 5), claw, { p: [s * 0.5 + (i - 1.5) * 0.2, -3.2, 1.4], r: [2.3, 0, 0] });
        P.joint('arm' + n, arm, [s * 1.35, 1.05, 0], 'body');
      }
      break;
    }
    case 'leviathan': {
      const skin = '#1f7f80', belly = '#9fd9c4', dark = '#14545c', glow = '#5affd8';
      const body = new Builder();
      body.add(sph(2.2, 20), skin, { p: [0, 1.4, -0.6], s: [1.1, 1.25, 1] }).add(sph(1.7, 16), belly, { p: [0, 0.4, 0.55], s: [1, 0.9, 0.8] });
      for (const [x, y, z, r] of [[-1.5, 2.9, 0.2, 0.34], [1.2, 3.4, 0, 0.42], [0.1, 3.9, 0.3, 0.3], [1.9, 2.0, 0.5, 0.3], [-2.0, 1.7, 0.4, 0.38], [-0.7, 3.5, 0.7, 0.24]]) body.add(sph(r, 8), glow, { p: [x, y, z], em: 1.1 });
      for (let i = 0; i < 5; i++) body.add(cone(0.3, 1.5 - Math.abs(i - 2) * 0.25, 4), dark, { p: [(i - 2) * 0.75, 4.1 - Math.abs(i - 2) * 0.35, -0.7], r: [-0.3, 0, -(i - 2) * 0.3] });
      for (const s of [-1, 1]) body.add(sph(0.46, 12), '#0d2b30', { p: [s * 1.05, 2.2, 1.35] }).add(sph(0.3, 10), '#ffe45a', { p: [s * 1.08, 2.24, 1.62], em: 2.6 }).add(box(1.1, 0.22, 0.4, 0.06), dark, { p: [s * 1.05, 2.72, 1.4], r: [0.2, 0, s * 0.35] });
      P.joint('body', body, [0, 1.6, 0]);
      const jaw = new Builder();
      jaw.add(sph(1.0, 14), '#4a1230', { p: [0, 0, 0], s: [1.15, 0.75, 0.6] }).add(torus(1.0, 0.2, 18), dark, { p: [0, 0, 0.3], s: [1.15, 0.75, 1] });
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; jaw.add(cone(0.13, 0.55, 5), '#fff6dc', { p: [Math.cos(a) * 0.92, Math.sin(a) * 0.58, 0.48], r: [0, 0, a + HALF] }); }
      P.joint('jaw', jaw, [0, 0.75, 1.7], 'body');
      // tentacles: 'u' rises from the body, 'l' curls down to the road
      for (let i = 0; i < 6; i++) {
        const s = i < 3 ? -1 : 1;
        P.joint('u' + i, new Builder().limb([0, 0, 0], [s * 2.0, 1.3, 0.3], 0.46, skin).add(sph(0.47, 9), skin, { p: [s * 2.0, 1.3, 0.3] }), [s * 1.2, 1.2, 0.6 - (i % 3) * 0.7]);
        const l = new Builder().limb([0, 0, 0], [s * 1.1, -1.3, 0.4], 0.38, skin).limb([s * 1.1, -1.3, 0.4], [s * 1.3, -2.2, 1.3], 0.27, sh(skin, 0.08)).limb([s * 1.3, -2.2, 1.3], [s * 0.8, -2.1, 2.2], 0.16, sh(skin, 0.15));
        for (let k = 0; k < 4; k++) l.add(sph(0.14, 7), belly, { p: [s * (0.35 + k * 0.26), -0.25 - k * 0.38, 0.42 + k * 0.14] });
        P.joint('l' + i, l, [s * 2.0, 1.3, 0.3], 'u' + i);
      }
      break;
    }
    case 'worm': {
      const hide = '#c98a4e', plate = '#8a5230', belly = '#e8bd86';
      // a chain of body rings, each bending relative to the one below; the first ring starts underground
      for (let i = 0; i < 5; i++) {
        const r = 1.75 - i * 0.12, seg = new Builder();
        seg.add(sph(r, 16), i % 2 ? hide : sh(hide, -0.08), { p: [0, 0.6, 0], s: [1, 0.72, 1] }).add(torus(r * 0.93, 0.2, 20), plate, { p: [0, 0.05, 0], r: [HALF, 0, 0] }).add(sph(r * 0.7, 12), belly, { p: [0, 0.6, r * 0.42], s: [0.9, 0.75, 0.9] });
        for (let k = 0; k < 5; k++) { const a = Math.PI + (k + 0.5) * Math.PI / 5; seg.add(cone(0.24, 0.95, 5), '#4d2f1e', { p: [Math.cos(a) * r, 0.75, Math.sin(a) * r], r: [Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1] }); }
        P.joint('s' + i, seg, i ? [0, 1.25, 0] : [0, -0.4, 0], i ? 's' + (i - 1) : 'root');
      }
      const head = new Builder();
      head.add(sph(1.4, 18), hide, { p: [0, 0.5, 0] }).add(torus(1.12, 0.3, 20), plate, { p: [0, 0.65, 1.0], s: [1, 1, 1.2] }).add(sph(1.02, 14), '#5a1020', { p: [0, 0.65, 0.95], s: [1, 1, 0.4] }).add(sph(0.45, 10), '#ff7a2a', { p: [0, 0.65, 1.25], s: [1, 1, 0.35], em: 1.8 });
      for (let i = 0; i < 14; i++) { const a = i * Math.PI / 7; head.add(cone(0.13, 0.62, 5), '#fff3d6', { p: [Math.cos(a) * 0.84, 0.65 + Math.sin(a) * 0.84, 1.42], r: [0, 0, a + HALF] }); }
      for (const s of [-1, 1]) for (const [x, y] of [[0.75, 1.55], [1.15, 1.2]]) head.add(sph(0.17, 8), '#ffe04a', { p: [s * x, y, 0.75], em: 2.8 });
      P.joint('head', head, [0, 1.3, 0.1], 's4');
      for (let i = 0; i < 4; i++) {
        const a = i * HALF + HALF / 2;
        P.joint('m' + i, new Builder().limb([0, 0, 0], [0, 0.65, 0.5], 0.24, plate).add(cone(0.24, 1.0, 6), '#3a2116', { p: [0, 0.85, 1.05], r: [1.7, 0, 0] }), [Math.cos(a) * 1.15, 0.65 + Math.sin(a) * 1.15, 1.0], 'head');
        P.j['m' + i].rotation.order = 'ZXY';
      }
      break;
    }
    case 'sundew': {
      const stem = '#3f7d3a', petal = '#d8416f', lip = '#8fcf4a';
      const root = new Builder();
      root.limb([0, 0, 0], [0, 2.4, 0], 0.62, stem).add(sph(1.1, 12), sh(stem, -0.12), { p: [0, 0.3, 0], s: [1.2, 0.6, 1.2] });
      for (let i = 0; i < 9; i++) { const a = i * 0.7; root.limb([Math.cos(a) * 0.6, 0.5, Math.sin(a) * 0.6], [Math.cos(a) * 2.1, 0, Math.sin(a) * 2.1], 0.2, sh(stem, -0.2)); }
      P.joint('stem', root, [0, 0, 0]);
      for (let i = 0; i < 6; i++) P.joint('leaf' + i, new Builder().add(sph(1, 10), i % 2 ? '#4fa046' : '#3b8a3c', { p: [0, 0.1, 1.7], s: [0.62, 0.12, 1.6] }).limb([0, 0.12, 0.3], [0, 0.24, 3.0], 0.07, lip), [0, 0.9, 0]);
      for (const i of [1, 3, 5]) P.j['leaf' + i].position.y = 1.3;
      const head = new Builder();
      for (let i = 0; i < 9; i++) { const a = i * Math.PI * 2 / 9; head.add(sph(1, 10), i % 2 ? petal : sh(petal, 0.14), { p: [Math.cos(a) * 1.75, Math.sin(a) * 1.55, -0.35], s: [0.95, 0.5, 0.16], r: [0, 0, a] }); }
      head.add(sph(1.2, 14), stem, { p: [0, 0, -0.35], s: [1.1, 1, 0.7] });
      P.joint('head', head, [0, 3.4, 0.2]);
      // two trap halves hinged at the back of the head
      for (const s of [-1, 1]) {
        const jaw = new Builder().add(sph(1.3, 16), lip, { p: [0, s * 0.28, 1.0], s: [1.15, 0.42, 1] }).add(sph(1.15, 14), '#a01f4c', { p: [0, s * 0.1, 1.05], s: [1.1, 0.3, 0.98] });
        for (let i = 0; i < 9; i++) { const a = -0.25 + i * (Math.PI + 0.5) / 8; jaw.add(cone(0.11, 0.8, 5), '#f6ffd8', { p: [Math.cos(a) * 1.42, -s * 0.12, 1.0 + Math.sin(a) * 1.25], r: [s > 0 ? Math.PI : 0, 0, 0] }); }
        for (let i = 0; i < 5; i++) jaw.add(sph(0.13, 7), '#ffd84a', { p: [(i - 2) * 0.45, s * (0.78 - Math.abs(i - 2) * 0.07), 1.2 + (i % 2) * 0.35], em: 1.8 });
        P.joint(s > 0 ? 'jawU' : 'jawL', jaw, [0, 0, 0.1], 'head');
      }
      for (const s of [-1, 1]) {
        const v = new Builder().limb([0, 0, 0], [s * 1.3, 1.5, 0.2], 0.26, stem).limb([s * 1.3, 1.5, 0.2], [s * 2.3, 1.1, 0.9], 0.2, sh(stem, 0.1)).limb([s * 2.3, 1.1, 0.9], [s * 2.5, 0.1, 1.6], 0.13, sh(stem, 0.2));
        for (let k = 0; k < 4; k++) v.add(sph(0.17, 7), '#ff5f9a', { p: [s * (0.8 + k * 0.5), 1.2 + (k < 2 ? 0.35 : -0.05) * k, 0.25 + k * 0.28], em: 0.9 });
        P.joint(s < 0 ? 'vL' : 'vR', v, [s * 0.5, 1.5, 0]);
      }
      break;
    }
  }
  void dome;
  return P;
}

const base = new Map<THREE.Object3D, number>();
const rest = (o: THREE.Object3D) => { let y = base.get(o); if (y === undefined) base.set(o, (y = o.position.y)); return y; };

/** Poses the puppet from the simulation state. dead: 0 alive .. 1 collapsed */
export function poseBoss(P: Puppet, b: Boss, dead = 0) {
  const t = b.anim, J = P.j, R = P.root;
  R.position.set(wx(b.x), 0, wz(b.y));
  R.rotation.set(-dead * 1.35, dead * 0.3, dead * 0.25);
  R.scale.setScalar(b.kind === 'wendigo' || b.kind === 'worm' ? 0.86 : 1);
  R.position.y = -dead * 0.5;
  switch (b.kind) {
    case 'butcher': {
      const charge = b.state === 'charge', aim = b.state === 'aim';
      const s = Math.sin(t * (charge ? 17 : 5.5)), amp = charge ? 1.0 : 0.42;
      J.legL.rotation.x = s * amp; J.legR.rotation.x = -s * amp;
      J.body.position.y = rest(J.body) + Math.abs(Math.cos(t * (charge ? 17 : 5.5))) * 0.22;
      J.body.rotation.set(charge ? 0.45 : aim ? -0.22 + Math.sin(t * 40) * 0.03 : 0.06, 0, s * 0.05);
      J.armL.rotation.set(charge ? -0.9 : -s * 0.35, 0, 0);
      J.armR.rotation.set(charge ? -1.3 : aim ? -2.3 : s * 0.35 - 0.2, 0, 0);
      J.head.rotation.set(charge ? -0.35 : 0, Math.sin(t * 1.3) * 0.2, 0);
      break;
    }
    case 'brood': {
      const pulse = 1 + Math.sin(t * 3) * 0.035 + (b.state === 'birth' ? Math.sin(t * 22) * 0.04 : 0);
      J.abdomen.scale.setScalar(pulse);
      J.abdomen.position.y = rest(J.abdomen) + Math.sin(t * 2.4) * 0.12;
      J.thorax.rotation.x = b.state === 'spit' || b.state === 'egg' ? -0.35 : Math.sin(t * 2) * 0.05;
      for (let i = 0; i < 8; i++) {
        const side = i < 4 ? -1 : 1, k = i % 4, w = Math.sin(t * 5 + i * 2.1);
        J['u' + i].rotation.set(0, side * (-0.75 + k * 0.5) + w * 0.13, side * Math.max(0, Math.cos(t * 5 + i * 2.1)) * 0.18);
        J['l' + i].rotation.z = side * -Math.max(0, w) * 0.15;
      }
      break;
    }
    case 'siren': {
      R.position.y += 0.7 + Math.sin(t * 2.2) * 0.35;
      const cast = b.state === 'ring' || b.state === 'scream' ? 1 : 0;
      J.body.rotation.set(cast * -0.12, 0, Math.sin(t * 1.5) * 0.06);
      J.head.rotation.set(-cast * 0.3, 0, Math.sin(t * 3) * 0.08);
      J.armL.rotation.set(0, 0, -cast * 0.5 + Math.sin(t * 3) * 0.16); J.armR.rotation.set(0, 0, cast * 0.5 - Math.sin(t * 3) * 0.16);
      for (let i = 0; i < 5; i++) J['hair' + i].rotation.set(0.35 + Math.sin(t * 2.6 + i) * 0.16 + cast * 0.6, 0, (i - 2) * 0.14 + Math.sin(t * 3.4 + i * 1.7) * 0.12);
      break;
    }
    case 'colossus': {
      const s = Math.sin(t * 2.5), raise = b.state === 'slam' ? Math.min(1, b.t / 0.6) : 0, thr = b.state === 'throw' ? Math.min(1, b.t / 0.5) : 0;
      J.legL.rotation.x = s * 0.2; J.legR.rotation.x = -s * 0.2;
      J.body.position.y = rest(J.body) + Math.abs(s) * 0.12 + raise * 0.4;
      J.body.rotation.set(0.12 - raise * 0.3 - thr * 0.15, 0, s * 0.03);
      J.armL.rotation.set(-raise * 2.7 - s * 0.14, 0, 0);
      J.armR.rotation.set(-raise * 2.7 - thr * 2.6 + s * 0.14, 0, 0);
      J.head.rotation.y = Math.sin(t * 0.9) * 0.2;
      break;
    }
    case 'wendigo': {
      const charge = b.state === 'charge', aim = b.state === 'aim', howl = b.state === 'howl' || b.state === 'pack' ? 1 : 0;
      const f = charge ? 18 : 4.5, s = Math.sin(t * f), amp = charge ? 1.05 : 0.32;
      J.legL.rotation.x = s * amp; J.legR.rotation.x = -s * amp;
      J.body.position.y = rest(J.body) + Math.abs(Math.cos(t * f)) * 0.2 - (aim ? 0.5 : 0);
      J.body.rotation.set(charge ? 0.7 : aim ? 0.4 + Math.sin(t * 40) * 0.03 : 0.16 - howl * 0.4, 0, s * 0.05);
      J.armL.rotation.set(charge ? -1.2 + s * 0.7 : aim ? 0.7 : -s * 0.3, 0, -howl * 0.9);
      J.armR.rotation.set(charge ? -1.2 - s * 0.7 : aim ? 0.7 : s * 0.3, 0, howl * 0.9);
      J.head.rotation.set(charge ? -0.6 : -howl * 0.7, howl ? 0 : Math.sin(t * 1.3) * 0.25, 0);
      break;
    }
    case 'leviathan': {
      const raise = b.state === 'slam' ? Math.min(1, b.t / 0.6) : 0, open = b.state === 'barrage' || b.state === 'egg' ? 1 : 0;
      J.body.position.y = rest(J.body) + Math.sin(t * 1.6) * 0.16 + raise * 0.4;
      J.body.rotation.set(open * 0.2 - raise * 0.2, 0, Math.sin(t * 1.1) * 0.05);
      J.jaw.scale.setScalar(1 + open * 0.3 + Math.sin(t * 5) * 0.03);
      for (let i = 0; i < 6; i++) {
        const side = i < 3 ? -1 : 1, k = i % 3, w = Math.sin(t * 2.2 + i * 1.9);
        J['u' + i].rotation.set(0, side * (-0.5 + k * 0.5) + w * 0.12, side * (w * 0.1 + raise * 0.7));
        J['l' + i].rotation.set(0, 0, side * (Math.sin(t * 2.2 + i * 1.9 - 0.9) * 0.16 + raise * 0.5));
      }
      break;
    }
    case 'worm': {
      const st = b.state, up = dead ? 1 : st === 'hunt' ? 0 : st === 'dive' ? 1 - Math.min(1, b.t / 0.55) : st === 'erupt' ? Math.min(1, b.t / 0.14) : st === 'rise' ? Math.min(1, b.t / 0.65) : 1;
      R.position.y -= (1 - up * (2 - up)) * 11;
      const rear = st === 'slam' ? Math.min(1, b.t / 0.6) : 0, open = st === 'swarm' || st === 'erupt' ? 1 : rear * 0.6;
      for (let i = 0; i < 5; i++) J['s' + i].rotation.set(st === 'erupt' ? -0.04 : 0.09 * (i - 1.2) - rear * 0.16, 0, Math.sin(t * 1.9 - i * 0.7) * 0.1);
      J.head.rotation.set(st === 'erupt' ? -0.7 : 0.1 - rear * 0.3, Math.sin(t * 1.1) * 0.15, 0);
      for (let i = 0; i < 4; i++) J['m' + i].rotation.set(0.35 - open * 0.75 + Math.sin(t * 5 + i) * 0.08, 0, i * HALF + HALF / 2 - HALF);
      break;
    }
    case 'sundew': {
      const st = b.state, wind = st === 'vines' ? Math.min(1, b.t / 0.8) : 0, hit = st === 'lash' ? 1 - Math.min(1, b.t / 0.5) : 0;
      const open = st === 'pollen' || st === 'pods' ? 0.75 : 0.32 + Math.sin(t * 2.3) * 0.1;
      J.head.position.y = rest(J.head) + Math.sin(t * 1.7) * 0.14 + wind * 0.3;
      J.head.rotation.set(-0.42 - wind * 0.25 + hit * 0.6, Math.sin(t * 0.8) * 0.2, Math.sin(t * 1.2) * 0.07);
      J.jawU.rotation.x = -open; J.jawL.rotation.x = open * 0.8;
      for (let i = 0; i < 6; i++) J['leaf' + i].rotation.set(-0.22 + Math.sin(t * 1.8 + i) * 0.06, i * Math.PI / 3 + 0.5, 0, 'YXZ');
      J.vL.rotation.set(hit * 1.1, 0, Math.sin(t * 2) * 0.12 - wind * 0.7);
      J.vR.rotation.set(hit * 1.1, 0, -Math.sin(t * 2 + 1) * 0.12 + wind * 0.7);
      break;
    }
  }
}
void S;
