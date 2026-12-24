import type * as THREE from 'three';
import { ZOMBIE_LIST } from '../config/enemies';
import { Rng } from '../core/util';
import { VIEW_W, type Fx, type World } from '../sim/world';
import { S, lin, wx, wz } from './kit';
import { Mode, Shape, type Quads } from './quads';

/** Particle in world units (y up). */
export interface Particle {
  sh: Shape; mode: Mode; add: boolean;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  life: number; max: number; size: number; grow: number;
  col: THREE.Color; a: number; boost: number; drag: number; grav: number; rot: number; vr: number;
}
/** Solid debris rendered as lit boxes that bounce on the road. */
export interface Chunk {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  rx: number; ry: number; vr: number; life: number; size: number; col: THREE.Color; long: number;
}
export interface Decal { sh: Shape; x: number; z: number; size: number; rot: number; a: number; col: THREE.Color }
export interface Corpse {
  ti: number; look: number; cls?: string; x: number; y: number; z: number; vx: number; vy: number; vz: number;
  yaw: number; t: number; scale: number; phase: number; spin: number; dir: number; burnt: boolean;
}
export interface FloatText { x: number; y: number; h: number; text: string; color: string; size: number; life: number; max: number }
export interface Light { x: number; y: number; z: number; power: number; life: number; max: number; color: string }

const MAX_P = 1300, MAX_DECALS = 260, MAX_CHUNKS = 260;

export class Effects {
  parts: Particle[] = [];
  chunks: Chunk[] = [];
  decals: Decal[] = [];
  corpses: Corpse[] = [];
  texts: FloatText[] = [];
  lights: Light[] = [];
  beams: { x: number; y0: number; y1: number; life: number }[] = [];
  shake = 0;
  flash = 0;
  flashColor = '#fff';
  hurt = 0;
  hints: { text: string; life: number }[] = [];
  rng = new Rng(1234);
  low = false;
  /** the picture is paused: nothing new may appear */
  frozen = false;
  private pool: Particle[] = [];
  private blasts: { x: number; y: number; r: number }[] = [];

  reset() {
    this.parts.length = this.chunks.length = this.decals.length = this.corpses.length = this.texts.length = this.lights.length = this.beams.length = this.hints.length = 0;
    this.shake = this.flash = this.hurt = 0;
  }

  /** x, z in world units */
  p(sh: Shape, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, color: string, o: Partial<Particle> = {}) {
    if (this.frozen) return;
    if (this.parts.length >= (this.low ? MAX_P / 2 : MAX_P)) return;
    const q = this.pool.pop() ?? ({} as Particle);
    q.sh = sh; q.mode = Mode.Billboard; q.add = false;
    q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.life = q.max = life; q.size = size; q.grow = 0;
    q.col = lin(color); q.a = 1; q.boost = 1; q.drag = 2; q.grav = 0; q.rot = this.rng.next() * 6.28; q.vr = 0;
    Object.assign(q, o);
    this.parts.push(q);
  }
  /** spray in the upper hemisphere */
  burst(sh: Shape, x: number, y: number, z: number, n: number, speed: number, up: number, life: number, size: number, color: string, o: Partial<Particle> = {}) {
    const r = this.rng;
    if (this.low) n = Math.ceil(n * 0.6);
    for (let i = 0; i < n; i++) {
      const a = r.next() * 6.283, s = speed * (0.3 + r.next() * 0.7);
      this.p(sh, x, y, z, Math.cos(a) * s, up * (0.3 + r.next() * 0.8), Math.sin(a) * s, life * (0.6 + r.next() * 0.6), size * (0.6 + r.next() * 0.7), color, o);
    }
  }
  debris(x: number, y: number, z: number, n: number, speed: number, up: number, size: number, color: string, life = 1.4, long = 1) {
    const r = this.rng;
    if (this.low) n = Math.ceil(n * 0.5);
    for (let i = 0; i < n; i++) {
      if (this.chunks.length >= MAX_CHUNKS) this.chunks.shift();
      const a = r.next() * 6.283, s = speed * (0.3 + r.next() * 0.7);
      this.chunks.push({ x, y, z, vx: Math.cos(a) * s, vy: up * (0.4 + r.next() * 0.8), vz: Math.sin(a) * s, rx: r.next() * 6, ry: r.next() * 6, vr: (r.next() - 0.5) * 22, life: life * (0.7 + r.next() * 0.6), size: size * (0.6 + r.next() * 0.8), col: lin(color), long });
    }
  }
  decal(sh: Shape, x: number, z: number, size: number, color: string, a = 0.85) {
    if (this.world && this.offRoad(this.world, x, z)) return;
    if (this.decals.length >= MAX_DECALS) this.decals.shift();
    this.decals.push({ sh, x, z, size, rot: this.rng.next() * 6.28, a, col: lin(color) });
  }
  light(x: number, y: number, z: number, power: number, life: number, color: string) {
    if (this.lights.length > 24) this.lights.shift();
    this.lights.push({ x, y, z, power, life, max: life, color });
  }
  ring(x: number, z: number, size: number, grow: number, life: number, color: string, y = 0.12, boost = 1.2) {
    this.p(Shape.Ring, x, y, z, 0, 0, 0, life, size, color, { mode: Mode.Ground, add: true, grow, boost, drag: 0 });
  }
  text(x: number, y: number, text: string, color: string, size = 18, h = 2.4) {
    this.texts.push({ x, y, h, text, color, size, life: 1.1, max: 1.1 });
  }

  private world: World | null = null;
  consume(w: World) {
    this.world = w;
    this.blasts.length = 0;
    for (const e of w.fx) if (e.k === 'explosion') this.blasts.push({ x: e.x, y: e.y, r: e.a ?? 80 });
    for (const e of w.fx) this.handle(e, w);
    w.fx.length = 0;
  }

  private corpse(e: Fx, scale: number, cls?: string) {
    const r = this.rng;
    if (this.corpses.length >= (this.low ? 24 : 50)) this.corpses.shift();
    let vx = (r.next() - 0.5) * 1.6, vy = 0, vz = -1.6 - r.next() * 1.6, spin = 0, burnt = e.s === 'burn';
    for (const b of this.blasts) {
      const dx = e.x - b.x, dy = e.y - b.y, d = Math.hypot(dx, dy) || 1;
      if (d > b.r + 40) continue;
      const k = 1.25 - d / (b.r + 60);
      vx += (dx / d) * 9 * k; vz += (dy / d) * 9 * k; vy = 8 + 6 * k * r.next(); spin = (r.next() - 0.3) * 9; burnt = true;
    }
    if (scale > 1.6) { vx *= 0.35; vy *= 0.35; vz *= 0.35; spin = 0; }
    this.corpses.push({ ti: e.a ?? 0, look: e.b ?? 0, cls, x: wx(e.x), y: 0, z: wz(e.y), vx, vy, vz, yaw: (r.next() - 0.5) * 1.2, t: 0, scale, phase: r.next() * 6, spin, dir: r.next() < 0.8 ? -1 : 1, burnt });
  }

  private handle(e: Fx, w: World) {
    const r = this.rng, x = wx(e.x), z = wz(e.y), sc = -w.scroll * S;
    const add = { add: true };
    switch (e.k) {
      case 'muzzle': {
        const big = e.a === 1, c = e.c ?? '#ffd166';
        this.p(Shape.Glow, x, 1.05, z - 0.5, 0, 0, sc, 0.07, big ? 1.7 : 1.05, c, { add: true, boost: 2.2 });
        this.p(Shape.Star, x, 1.05, z - 0.5, 0, 0, sc, 0.05, big ? 2 : 1.2, '#fff3c4', { add: true, boost: 1.6 });
        if (e.s !== 'flame') {
          if (r.next() < 0.6) this.debris(x + 0.15, 1.1, z + 0.3, 1, 2.4, 3.4, 0.09, '#e0b04a', 0.6, 2);
          if (big) this.light(x, 1.6, z - 1.2, 26, 0.07, c);
        }
        break;
      }
      case 'hit': {
        this.p(Shape.Glow, x, 1, z, 0, 0, 0, 0.09, 0.9, '#fff2b3', { add: true, boost: 1.4 });
        this.burst(Shape.Dot, x, 1.05, z, 3, 2.6, 3, 0.4, 0.17, e.a === -1 || r.chance(0.7) ? '#9b1d1d' : e.c ?? '#8fb573', { grav: -14, drag: 1.5 });
        break;
      }
      case 'zdeath': {
        const def = ZOMBIE_LIST[e.a!], look = def.looks[e.b!], k = def.r / 12;
        const green = def.id === 'bloater' || def.id === 'spitter';
        const blood = green ? '#8bc42e' : '#8c1717';
        this.corpse(e, k);
        this.decal(Shape.Splat, x + (r.next() - 0.5) * 0.6, z + (r.next() - 0.5) * 0.6, 2.2 * k + r.next(), green ? '#6f9e22' : '#5e0d10');
        this.burst(Shape.Dot, x, 1.1 * k, z, 9, 3.4, 5, 0.6, 0.22 * Math.min(1.6, k), blood, { grav: -16, drag: 1.2 });
        this.p(Shape.Smoke, x, 1 * k, z, 0, 0.4, 0, 0.4, 1.1 * k, blood, { grow: 2.4, a: 0.55 });
        this.debris(x, 1.1 * k, z, 3 + Math.round(k), 3.6, 5.5, 0.17 * Math.min(1.7, k), look.skin, 1.2);
        if (e.s === 'burn') this.burst(Shape.Smoke, x, 0.8, z, 3, 0.8, 1.8, 0.9, 0.9, '#2a2422', { grow: 1, a: 0.6 });
        break;
      }
      case 'bite':
        this.burst(Shape.Dot, x, 1.1, z, 7, 2.6, 3.6, 0.45, 0.17, '#c0392b', { grav: -14 });
        this.decal(Shape.Splat, x, z, 1.4, '#6a1013', 0.7);
        break;
      case 'bash': this.ring(x, z, 0.8, 9, 0.28, '#ffffff'); break;
      case 'hurt':
        this.hurt = Math.min(1, this.hurt + 0.35);
        this.burst(Shape.Dot, x, 1.2, z, 5, 2.4, 3.4, 0.4, 0.16, '#d62828', { grav: -14 });
        if ((e.a ?? 0) >= 8) this.text(e.x + (r.next() - 0.5) * 16, e.y, '-' + Math.round(e.a!), '#ff5a5a', 15);
        break;
      case 'mdeath':
        this.burst(Shape.Dot, x, 1.1, z, 16, 4, 6, 0.7, 0.22, '#b3121f', { grav: -15, drag: 1 });
        this.debris(x, 1.2, z, 7, 4, 6, 0.2, e.c ?? '#2ec4b6');
        this.decal(Shape.Splat, x, z, 3.2, '#6a1013');
        this.ring(x, z, 1, 10, 0.45, '#ff3b3b');
        break;
      case 'explosion': {
        const R = (e.a ?? 80) * S, gas = e.s === 'gas', frag = e.s === 'frag', n = frag ? 0.5 : 1;
        this.p(Shape.Glow, x, 1, z, 0, 0, 0, 0.2, R * 2.6, gas ? '#c6ff3a' : '#ffd070', { add: true, boost: 2, a: 0.9 });
        this.ring(x, z, R * 0.6, R * 5, 0.36, gas ? '#b6ff5a' : '#ffe0a0');
        this.burst(Shape.Smoke, x, 0.8, z, Math.round(15 * n), R * 2.1, R * 1.9, 0.55, R * 0.62, gas ? '#9be03a' : '#ff8a2e', { add: true, boost: 1.7, drag: 4, grow: R * 0.5, vr: 1.5 });
        this.burst(Shape.Glow, x, 0.8, z, Math.round(6 * n), R * 1.3, R, 0.35, R * 0.8, gas ? '#d8ff6a' : '#ffd98a', { add: true, boost: 1.4, drag: 4 });
        this.burst(Shape.Smoke, x, 1, z, Math.round(10 * n), R * 1.0, R * 1.1, 1.5, R * 0.6, gas ? '#6f8f2e' : '#3a3432', { drag: 2.2, grow: R * 0.7, a: 0.72, vr: 0.6 });
        this.burst(Shape.Streak, x, 0.8, z, Math.round(14 * n), R * 4, R * 3.6, 0.5, 0.13, '#ffd166', { mode: Mode.Streak, add: true, boost: 2, drag: 1.6, grav: -12 });
        if (!gas) this.debris(x, 0.8, z, Math.round(9 * n), R * 2.2, 9, 0.24, '#3b3735', 1.5);
        this.decal(gas ? Shape.Splat : Shape.Scorch, x, z, R * 1.9, gas ? '#6f9e22' : '#0d0a09', gas ? 0.8 : 0.85);
        this.light(x, 2.4, z, R * (frag ? 60 : 110), 0.4, gas ? '#b4ff50' : '#ffa040');
        this.flash = Math.max(this.flash, gas ? 0.04 : 0.09);
        this.flashColor = gas ? '#c6ff3a' : '#ffd9a0';
        break;
      }
      case 'shake': this.shake = Math.min(22, Math.max(this.shake, e.a ?? 5)); break;
      case 'spark': this.burst(Shape.Streak, x, 1.1, z + 0.4, 3, 4, 5, 0.22, 0.07, '#cfe8ff', { mode: Mode.Streak, add: true, boost: 2, grav: -12 }); break;
      case 'chip': this.debris(x, 0.9, z + 0.4, 2, 2.6, 4, 0.15, e.c ?? '#b98a4e', 0.8, 2); break;
      case 'break': {
        const big = e.a === 1;
        this.debris(x, 0.9, z, big ? 30 : 16, big ? 7 : 4.6, big ? 10 : 7, big ? 0.36 : 0.27, e.c ?? '#a0703c', 1.6, 2.2);
        this.ring(x, z, 1, 13, 0.32, '#fff3d0');
        this.burst(Shape.Smoke, x, 0.7, z, 7, 2.6, 1.6, 0.8, 1.2, '#cfc3ab', { grow: 1.8, a: 0.5 });
        break;
      }
      case 'wreck': this.debris(x, 1, z, 16, 6, 11, 0.4, '#4a4442', 2, 1.8); this.decal(Shape.Scorch, x, z, 7, '#0d0a09'); break;
      case 'pickup':
        this.ring(x, z, 0.8, 11, 0.4, '#ffffff');
        this.burst(Shape.Star, x, 1.2, z, 13, 3.2, 5, 0.75, 0.55, '#ffe066', { add: true, boost: 1.8, grav: -5, vr: 5 });
        this.light(x, 2, z, 90, 0.35, '#fff0b4');
        break;
      case 'coin': this.p(Shape.Star, x, 1.6, z, 0, 2, sc, 0.3, 0.7, '#ffd166', { add: true, boost: 1.8, vr: 6 }); break;
      case 'coinrush':
        for (let i = 0; i < 3; i++) this.p(Shape.Ring, x, 0.15, z, 0, 0, sc, 0.45 + i * 0.15, 1, '#ffd166', { mode: Mode.Ground, add: true, grow: 45 + i * 22, drag: 0 });
        this.light(x, 3, z, 260, 0.9, '#ffd264');
        break;
      case 'coinrushend':
        this.p(Shape.Glow, x, 1.4, z, 0, 0, sc, 0.4, 7, '#ffc93c', { add: true, boost: 1.5 });
        this.p(Shape.Ring, x, 0.15, z, 0, 0, sc, 0.5, 1, '#fff1b0', { mode: Mode.Ground, add: true, grow: 26, drag: 0 });
        this.burst(Shape.Star, x, 1.4, z, 28, 6, 8, 0.9, 0.7, '#ffd166', { add: true, boost: 1.8, grav: -7, vr: 5 });
        this.text(e.x, e.y, `+${Math.round(e.a!)} монет`, '#ffd166', 32, 4);
        break;
      case 'heal': this.p(Shape.Star, x + (r.next() - 0.5) * 0.9, 1.2, z, 0, 2.4, sc, 0.7, 0.5, '#63e6be', { add: true, boost: 1.6, drag: 1 }); break;
      case 'shieldhit': this.p(Shape.Glow, x, 1.4, z - 0.6, 0, 0, sc, 0.22, 1.6, '#4cc9f0', { add: true, boost: 1.6, grow: 5 }); break;
      case 'text': this.text(e.x, e.y, e.s ?? '', e.c ?? '#fff', e.a ?? 18); break;
      case 'beam':
        this.beams.push({ x: e.x, y0: e.y, y1: e.a!, life: 0.24 });
        this.burst(Shape.Star, x, 1.1, z - 0.8, 7, 5, 4, 0.3, 0.5, '#c8fbff', { add: true, boost: 2 });
        this.light(x, 1.6, z - 3, 160, 0.22, '#7df9ff');
        break;
      case 'ember': this.p(Shape.Smoke, x + (r.next() - 0.5) * 0.6, 0.9 + r.next() * 0.6, z, (r.next() - 0.5), 2, 0, 0.45, 0.62, '#ff8c42', { add: true, boost: 1.8, grow: -0.8, drag: 1 }); break;
      case 'scream': for (let i = 0; i < 3; i++) this.ring(x, z, 1, (e.a ?? 230) * 0.17, 0.5 + i * 0.16, '#ff5cf0', 0.2 + i * 0.5); break;
      case 'spit': this.burst(Shape.Dot, x, 1.4, z + 0.5, 6, 2, 2, 0.35, 0.18, '#b6ff3a', { grav: -10 }); break;
      case 'splash': {
        const c = e.a === 1 ? '#c084fc' : '#a6f53a';
        this.burst(Shape.Dot, x, 0.3, z, 13, 3.6, 5, 0.55, 0.2, c, { grav: -16 });
        this.ring(x, z, 0.6, 9, 0.3, c);
        this.light(x, 1, z, 34, 0.3, c);
        break;
      }
      case 'land': this.burst(Shape.Smoke, x, 0.4, z, 12, 5, 0.8, 0.9, 1.4, '#cfc3ab', { grow: 2, drag: 3, a: 0.6 }); break;
      case 'crash': this.burst(Shape.Streak, x, 0.9, z, 7, 5, 4, 0.3, 0.08, '#ffffff', { mode: Mode.Streak, add: true, boost: 1.8, grav: -12 }); break;
      case 'dust': this.p(Shape.Smoke, x + (r.next() - 0.5) * 2.4, 0.6, z, 0, 0.8, 0, 0.8, 1.6, '#a08c72', { grow: 3, a: 0.6 }); break;
      case 'blink': this.burst(Shape.Star, x, 3, z, 22, 5, 4, 0.6, 0.9, '#ff4fd8', { add: true, boost: 1.8 }); this.light(x, 3, z, 200, 0.4, '#ff4fd8'); break;
      case 'slam':
        this.burst(Shape.Smoke, x, 0.5, z, 18, 9, 2, 1.1, 2, '#9c8468', { grow: 3, drag: 2.5, a: 0.75 });
        this.debris(x, 0.4, z, 16, 8, 9, 0.36, '#77716a', 1.6);
        this.decal(Shape.Scorch, x, z, 8, '#1a1512', 0.8);
        break;
      case 'bossdeath': {
        const R = (e.a ?? 40) * S;
        for (let i = 0; i < 6; i++) {
          const ox = x + (r.next() - 0.5) * R * 2.4, oz = z + (r.next() - 0.5) * R * 2.4, oy = 1 + r.next() * 4;
          this.burst(Shape.Smoke, ox, oy, oz, 13, 7, 6, 0.85, 1.7, '#ff8c42', { add: true, boost: 1.7, drag: 3, grow: 2 });
          this.debris(ox, oy, oz, 9, 7, 10, 0.4, '#7a1f1f', 2);
        }
        for (let i = 0; i < 3; i++) this.ring(x, z, 2, 42 + i * 14, 0.8 + i * 0.1, '#ffffff', 0.2 + i);
        for (let i = 0; i < 5; i++) this.decal(Shape.Splat, x + (r.next() - 0.5) * 5, z + (r.next() - 0.5) * 5, 5, '#5e0d10');
        this.light(x, 4, z, 700, 1.2, '#ffb060');
        this.flash = 0.55;
        this.flashColor = '#fff';
        break;
      }
      case 'hint': this.hints.push({ text: e.s ?? '', life: 4 }); break;
    }
    void add;
  }

  /** over the river beside a bridge */
  private offRoad(w: World, x: number, z: number) {
    if (!w.narrows.length) return false;
    const y = z / S, sx = x / S + VIEW_W / 2;
    if (!w.narrows.some(n => y < n.y0 + 160 && y > n.y1 - 160)) return false;
    const [l, r] = w.roadBounds(y);
    return sx < l || sx > r;
  }

  update(dt: number, w: World) {
    let j = 0;
    for (const p of this.parts) {
      p.life -= dt;
      if (p.life <= 0) { this.pool.push(p); continue; }
      const d = Math.exp(-p.drag * dt);
      p.vx *= d; p.vz *= d; p.vy = p.vy * d + p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.06 && p.grav < 0) { p.y = 0.06; p.vy = 0; p.vx *= 0.5; p.vz *= 0.5; }
      p.size = Math.max(0.01, p.size + p.grow * dt);
      p.rot += p.vr * dt;
      this.parts[j++] = p;
    }
    this.parts.length = j;
    j = 0;
    for (const c of this.chunks) {
      c.life -= dt;
      if (c.life <= 0) continue;
      c.vy -= 24 * dt;
      c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
      c.rx += c.vr * dt; c.ry += c.vr * 0.7 * dt;
      if (c.y < c.size * 0.5) { c.y = c.size * 0.5; c.vy = Math.abs(c.vy) > 2 ? -c.vy * 0.38 : 0; c.vx *= 0.6; c.vz *= 0.6; c.vr *= 0.5; }
      this.chunks[j++] = c;
    }
    this.chunks.length = j;
    const bottom = wz(w.camBottom) + 10;
    j = 0;
    for (const c of this.corpses) {
      c.t += dt;
      if (c.t > 7 || c.z > bottom || c.y < -6) continue;
      const wet = c.y <= 0 && this.offRoad(w, c.x, c.z);
      if (wet) { c.vy = Math.min(0, c.vy) - 24 * dt; c.y += c.vy * dt; }
      else if (c.y > 0 || c.vy > 0) { c.vy -= 24 * dt; c.y = Math.max(0, c.y + c.vy * dt); if (c.y === 0) c.vy = 0; } else { const k = Math.exp(-7 * dt); c.vx *= k; c.vz *= k; c.spin *= k; }
      c.x += c.vx * dt; c.z += c.vz * dt; c.yaw += c.spin * dt * 0.4;
      this.corpses[j++] = c;
    }
    this.corpses.length = j;
    for (const t of this.texts) { t.life -= dt; t.h += (1.2 + 2 * (t.life / t.max)) * dt; t.y -= w.scroll * dt; }
    this.texts = this.texts.filter(t => t.life > 0);
    for (const b of this.beams) b.life -= dt;
    this.beams = this.beams.filter(b => b.life > 0);
    for (const l of this.lights) l.life -= dt;
    this.lights = this.lights.filter(l => l.life > 0);
    if (this.decals.length && this.decals[0].z > bottom) this.decals = this.decals.filter(d => d.z < bottom);
    this.shake = Math.max(0, this.shake - dt * 40);
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.hurt = Math.max(0, this.hurt - dt * 1.8);
    if (this.hints.length) { this.hints[0].life -= dt; if (this.hints[0].life <= 0) this.hints.shift(); }
  }

  emitQuads(ground: Quads, air: Quads) {
    for (const d of this.decals) ground.put(d.sh, Mode.Ground, d.x, 0.03, d.z, d.size, d.size, d.rot, d.col, d.a);
    for (const p of this.parts) {
      const a = p.life / p.max;
      const q = p.mode === Mode.Ground ? ground : air;
      if (p.mode === Mode.Streak) q.put(p.sh, p.mode, p.x, p.y, p.z, p.size, 1, 0, p.col, p.a * a, p.add, p.boost, p.vx * 0.06, p.vy * 0.06, p.vz * 0.06);
      else q.put(p.sh, p.mode, p.x, p.y, p.z, p.size, p.size, p.rot, p.col, p.a * Math.min(1, a * (p.add ? 1.3 : 1.8)), p.add, p.boost);
    }
  }
}
