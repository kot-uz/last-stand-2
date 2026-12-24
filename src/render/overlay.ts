import * as THREE from 'three';
import type { AllyClassId } from '../config/allies';
import { POWERS, type PowerId } from '../config/props';
import type { WeaponId } from '../config/weapons';
import type { World } from '../sim/world';
import type { Effects } from './fx';
import { OUTLINE, cached, classBadge, ellipse, powerBadge, weaponBadge, type Sprite } from './icons';
import { wx, wz } from './kit';

/** Crisp 2D layer over the 3D view: health bars, item badges and floating texts. */
export class Overlay {
  g: CanvasRenderingContext2D;
  private v = new THREE.Vector3();
  private k = 1;
  private w = 0;
  private h = 0;
  constructor(public canvas: HTMLCanvasElement) { this.g = canvas.getContext('2d')!; }

  resize(w: number, h: number, u: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    this.k = u * dpr;
    this.w = this.canvas.width / this.k; this.h = this.canvas.height / this.k;
  }

  /** sim position + height (world units) → overlay units; returns null when off screen */
  private at(cam: THREE.Camera, x: number, y: number, h: number): [number, number] | null {
    const v = this.v.set(wx(x), h, wz(y)).project(cam);
    if (v.z > 1 || Math.abs(v.x) > 1.15 || Math.abs(v.y) > 1.15) return null;
    return [(v.x * 0.5 + 0.5) * this.w, (0.5 - v.y * 0.5) * this.h];
  }
  private bar(p: [number, number] | null, w: number, r: number, color: string) {
    if (!p) return;
    const g = this.g, x = p[0] - w / 2, y = p[1];
    g.fillStyle = 'rgba(8,9,14,0.78)';
    g.beginPath(); g.roundRect(x - 2, y - 2, w + 4, 8, 4); g.fill();
    if (r <= 0) return;
    g.fillStyle = color;
    g.beginPath(); g.roundRect(x, y, Math.max(3, w * Math.min(1, r)), 4, 2); g.fill();
  }
  private img(s: Sprite, p: [number, number] | null, scale = 1) {
    if (p) this.g.drawImage(s.c, p[0] - s.w * scale / 2, p[1] - s.h * scale / 2, s.w * scale, s.h * scale);
  }

  draw(w: World, fx: Effects, cam: THREE.Camera, t: number, clean: boolean) {
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (clean) return;
    g.setTransform(this.k, 0, 0, this.k, 0, 0);
    const limit = w.camTop - 40;
    for (const z of w.zombies) if (!z.dead && z.maxHp >= 80 && z.hp < z.maxHp && z.y > limit) this.bar(this.at(cam, z.x, z.y, z.r / 12 * 2.05), z.r * 1.7, z.hp / z.maxHp, '#ff5a4f');
    for (const p of w.props) {
      if (p.dead || p.y < limit || p.y > w.camBottom) continue;
      const top = { cage: 2.7, crate: 1.8, airdrop: 2.4, bus: 3.1, mystery: 2, ammo: 1.7, barrel: 1.6 }[p.kind as string];
      if (top && p.fall <= 0) {
        const pos = this.at(cam, p.x, p.y, top + 0.1);
        if (p.hp < p.maxHp) this.bar(pos, Math.min(60, p.w + 4), p.hp / p.maxHp, p.kind === 'cage' || p.kind === 'bus' ? '#2ec4b6' : '#ffb627');
        const bob = Math.sin(t * 3 + p.id) * 2;
        const b = pos && ([pos[0], pos[1] - 22 + bob] as [number, number]);
        if (p.kind === 'crate' || p.kind === 'airdrop') this.img(weaponBadge(p.payload as WeaponId), b);
        else if (p.kind === 'cage') this.img(classBadge(p.payload as AllyClassId), b);
        else if (p.kind === 'bus') p.payload.split(',').forEach((c, i) => b && this.img(classBadge(c as AllyClassId), [b[0] - 32 + i * 32, b[1]]));
      }
      if (p.kind === 'p_power') this.img(powerBadge(p.payload as PowerId), this.at(cam, p.x, p.y, 3), 0.85);
      if (p.kind === 'p_survivor') this.img(cached('bubble', 24, 24, gg => {
        ellipse(gg, 0, 0, 10, 10, '#fff', true, 1.6);
        gg.fillStyle = '#e63946'; gg.font = 'bold 15px sans-serif'; gg.textAlign = 'center'; gg.textBaseline = 'middle'; gg.fillText('!', 0, 1);
      }), this.at(cam, p.x, p.y, 2.6 + Math.sin(t * 6) * 0.12));
    }
    for (const m of w.squad) {
      const r = m.hp / m.maxHp;
      if (r < 1) this.bar(this.at(cam, m.x, m.y, 2.25), 22, r, r > 0.5 ? '#63e6be' : r > 0.25 ? '#ffd166' : '#ff5a4f');
      if (m.rank > 0) {
        const p = this.at(cam, m.x, m.y + 13, 0);
        if (p) { g.fillStyle = '#ffd166'; for (let i = 0; i < m.rank; i++) { const x = p[0] - (m.rank - 1) * 3.5 + i * 7, y = p[1]; g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x, y - 3); g.lineTo(x + 3, y); g.lineTo(x + 3, y + 2.4); g.lineTo(x, y - 0.6); g.lineTo(x - 3, y + 2.4); g.fill(); } }
      }
    }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const x of fx.texts) {
      const p = this.at(cam, x.x, x.y, x.h);
      if (!p) continue;
      const age = x.max - x.life, pop = age < 0.14 ? 1 + (0.14 - age) * 5 : 1;
      g.globalAlpha = Math.min(1, x.life / x.max * 3);
      g.font = `${Math.round(x.size * pop)}px "Russo One", Impact, sans-serif`;
      const half = g.measureText(x.text).width / 2 + 6;
      const px = Math.max(half, Math.min(this.w - half, p[0]));
      g.lineWidth = 5; g.strokeStyle = OUTLINE; g.strokeText(x.text, px, p[1]);
      g.fillStyle = x.color; g.fillText(x.text, px, p[1]);
    }
    g.globalAlpha = 1;
    void POWERS;
  }
}
