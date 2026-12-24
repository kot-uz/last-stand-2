import { ALLIES, type AllyClassId } from '../config/allies';
import { POWERS, type PowerId } from '../config/props';
import type { WeaponId } from '../config/weapons';

/** sprite pixel density relative to logical units */
export const SS = 2;
export const OUTLINE = '#15141c';

export interface Sprite { c: HTMLCanvasElement; w: number; h: number }

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * SS);
  c.height = Math.ceil(h * SS);
  return c;
}

/** Creates a sprite of logical size w×h, drawing callback receives a ctx with origin at the center. */
export function sprite(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): Sprite {
  const c = makeCanvas(w, h);
  const g = c.getContext('2d')!;
  g.scale(SS, SS);
  g.translate(w / 2, h / 2);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  draw(g);
  return { c, w, h };
}

const cache = new Map<string, Sprite>();
export function cached(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): Sprite {
  let s = cache.get(key);
  if (!s) { s = sprite(w, h, draw); cache.set(key, s); }
  return s;
}

export function ellipse(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, stroke = true, lw = 1.6) {
  g.beginPath();
  g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
  if (stroke) { g.lineWidth = lw; g.strokeStyle = OUTLINE; g.stroke(); }
}

export function rrect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string, stroke = true, lw = 1.6) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fillStyle = fill;
  g.fill();
  if (stroke) { g.lineWidth = lw; g.strokeStyle = OUTLINE; g.stroke(); }
}

// ───────────────────────────── weapon icons ─────────────────────────────

export function drawWeaponIcon(g: CanvasRenderingContext2D, id: WeaponId | string, s: number, color = '#1a1a22') {
  g.save();
  g.scale(s / 20, s / 20);
  g.fillStyle = color;
  const R = (x: number, y: number, w: number, h: number, r = 1) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  switch (id) {
    case 'pistol': R(-7, -4, 13, 4.5); R(-6, -1, 4, 7, 1.2); break;
    case 'smg': R(-9, -4, 17, 5); R(-3, 0, 3.5, 7); R(2, 0, 3, 5); R(-11, -3, 3, 3); break;
    case 'shotgun': R(-11, -3, 22, 3.6); R(-11, 0, 9, 3.5); R(-4, 0.5, 5, 2.6); break;
    case 'rifle': R(-11, -3.5, 22, 4.5); R(-2, 0, 3.5, 7); R(-11, -1, 6, 5); R(3, -6, 4, 2.6); break;
    case 'minigun': R(-11, -5, 16, 10, 3); R(4, -4, 8, 2); R(4, -1, 8, 2); R(4, 2, 8, 2); break;
    case 'launcher': R(-11, -4, 22, 7, 3); R(-3, 2, 3.5, 6); g.beginPath(); g.moveTo(11, -5); g.lineTo(15, -0.5); g.lineTo(11, 4); g.fill(); break;
    case 'flamer': R(-11, -3, 16, 5); R(5, -2, 6, 3); R(-8, 1, 6, 7, 3); g.beginPath(); g.arc(13, -0.5, 2.5, 0, Math.PI * 2); g.fill(); break;
    case 'railgun': R(-11, -3, 22, 5, 2); R(-8, -6, 14, 2); R(-8, 3, 14, 2); R(-2, 2, 3, 6); break;
  }
  g.restore();
}

export function weaponBadge(id: WeaponId): Sprite {
  return cached('wb_' + id, 34, 34, g => {
    ellipse(g, 0, 0, 15, 15, '#ffb627', true, 2);
    ellipse(g, 0, 0, 12, 12, '#ffd36b', false);
    drawWeaponIcon(g, id, 22);
  });
}

export function classBadge(cls: AllyClassId): Sprite {
  return cached('cb_' + cls, 30, 30, g => {
    ellipse(g, 0, 0, 12.5, 12.5, ALLIES[cls].colors.body, true, 2);
    g.fillStyle = '#fff';
    g.font = 'bold 14px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(ALLIES[cls].icon, 0, 1);
  });
}

export function powerBadge(id: PowerId): Sprite {
  const p = POWERS[id];
  return cached('pb_' + id, 40, 40, g => {
    const gr = g.createRadialGradient(0, 0, 2, 0, 0, 19);
    gr.addColorStop(0, p.color);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(-20, -20, 40, 40);
    rrect(g, -11, -13, 22, 26, 8, p.color, true, 2);
    rrect(g, -7, -10, 6, 18, 3, 'rgba(255,255,255,0.45)', false);
    g.fillStyle = OUTLINE;
    g.font = 'bold 16px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(p.icon, 0, 1);
  });
}
