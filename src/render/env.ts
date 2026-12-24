import * as THREE from 'three';
import type { BiomeId } from '../config/levels';
import { Rng } from '../core/util';
import { ROAD_L, ROAD_R, VIEW_W, type World } from '../sim/world';
import { Batch, S, lin, wz } from './kit';
import { decorModel } from './models/decor';
import { Mode, Shape, type Quads } from './quads';

export interface Biome {
  id: BiomeId;
  sky: string; horizon: string;
  hemiSky: string; hemiGround: string; hemi: number;
  sun: string; sunI: number; sunDir: [number, number, number];
  rim: string; fogNear: number; fogFar: number;
  rough: number; exposure: number; bloom: number;
  water: string; rail: string;
  night?: boolean; rain?: boolean; dust?: boolean; leaves?: boolean; snow?: boolean;
}

export const BIOMES: Record<BiomeId, Biome> = {
  suburbs: {
    id: 'suburbs', sky: '#4f9fe0', horizon: '#c6e6f0', hemiSky: '#d5ebff', hemiGround: '#8a9a5e', hemi: 1.5, sun: '#ffe6b8', sunI: 3.1, sunDir: [-0.55, 0.9, 0.42],
    rim: '#5a5a48', fogNear: 78, fogFar: 138, rough: 0.95, exposure: 1.0, bloom: 0.28, water: '#3f9fc4', rail: '#e8e2d2', leaves: true,
  },
  highway: {
    id: 'highway', sky: '#7f93a8', horizon: '#c3cbd0', hemiSky: '#cfdbe8', hemiGround: '#7f8070', hemi: 1.9, sun: '#fff0dc', sunI: 2.5, sunDir: [0.6, 0.85, 0.3],
    rim: '#5d6672', fogNear: 70, fogFar: 128, rough: 0.8, exposure: 1.0, bloom: 0.28, water: '#3b6a80', rail: '#c4ccd4',
  },
  neon: {
    id: 'neon', sky: '#0c0a20', horizon: '#33265c', hemiSky: '#9a98f0', hemiGround: '#7a4a8a', hemi: 1.7, sun: '#a8b8ff', sunI: 1.6, sunDir: [0.5, 0.9, 0.2],
    rim: '#7a5cc8', fogNear: 56, fogFar: 112, rough: 0.34, exposure: 1.12, bloom: 0.6, water: '#141a3c', rail: '#ff4fd8', night: true, rain: true,
  },
  fort: {
    id: 'fort', sky: '#5e4a78', horizon: '#e8b592', hemiSky: '#c8c4e8', hemiGround: '#8d7a74', hemi: 1.9, sun: '#ffb070', sunI: 3.4, sunDir: [-0.8, 0.62, 0.2],
    rim: '#8a4f34', fogNear: 70, fogFar: 132, rough: 0.9, exposure: 1.1, bloom: 0.38, water: '#6a3a22', rail: '#ffb627', dust: true,
  },
  snow: {
    id: 'snow', sky: '#7fa6cc', horizon: '#d3e0ec', hemiSky: '#cfe2f8', hemiGround: '#8fa0b8', hemi: 1.5, sun: '#fff0dc', sunI: 2.3, sunDir: [0.6, 0.75, 0.35],
    rim: '#4f6078', fogNear: 60, fogFar: 114, rough: 0.85, exposure: 0.92, bloom: 0.22, water: '#4d86a8', rail: '#c8553d', snow: true,
  },
  port: {
    id: 'port', sky: '#3f8fb0', horizon: '#f6d3b0', hemiSky: '#cfe8ee', hemiGround: '#7f8a88', hemi: 1.7, sun: '#ffd9a0', sunI: 3.0, sunDir: [0.75, 0.7, 0.25],
    rim: '#4a7a78', fogNear: 74, fogFar: 134, rough: 0.7, exposure: 1.02, bloom: 0.3, water: '#2a8a96', rail: '#f2c14e',
  },
  desert: {
    id: 'desert', sky: '#3f93d0', horizon: '#f3dcae', hemiSky: '#dcebf5', hemiGround: '#c09a62', hemi: 1.5, sun: '#fff0c8', sunI: 3.3, sunDir: [-0.4, 0.95, 0.3],
    rim: '#8a6a3c', fogNear: 76, fogFar: 138, rough: 0.95, exposure: 0.95, bloom: 0.24, water: '#b98544', rail: '#8a5a34', dust: true,
  },
  jungle: {
    id: 'jungle', sky: '#5f8f86', horizon: '#a9c8a8', hemiSky: '#cfe8d6', hemiGround: '#4f6a3c', hemi: 1.7, sun: '#f4ffd0', sunI: 2.1, sunDir: [0.35, 0.95, 0.35],
    rim: '#4a6a3e', fogNear: 58, fogFar: 114, rough: 0.6, exposure: 1.02, bloom: 0.3, water: '#4a7a4c', rail: '#7a5a38', rain: true,
  },
};

const HALF_ROAD = (ROAD_R - ROAD_L) / 2 * S;
const TILE = 24;
const NAR = 4;

// ───────────────────────── canvas textures ─────────────────────────

function tex(size: number, draw: (g: CanvasRenderingContext2D, n: number, rng: Rng) => void, seed: number) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!, size, new Rng(seed));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
/** soft blotches drawn with wrap-around so that the tile repeats seamlessly */
function blot(g: CanvasRenderingContext2D, n: number, rng: Rng, cols: string[], count: number, r0: number, r1: number, a: number) {
  for (let i = 0; i < count; i++) {
    const x = rng.next() * n, y = rng.next() * n, r = rng.range(r0, r1), c = rng.pick(cols);
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {
      if (x + dx + r < 0 || x + dx - r > n || y + dy + r < 0 || y + dy - r > n) continue;
      const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      gr.addColorStop(0, c); gr.addColorStop(1, c + '00');
      g.globalAlpha = a; g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
  g.globalAlpha = 1;
}
function grain(g: CanvasRenderingContext2D, n: number, rng: Rng, amt: number) {
  const im = g.getImageData(0, 0, n, n), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const k = (rng.next() - 0.5) * amt; d[i] += k; d[i + 1] += k; d[i + 2] += k; }
  g.putImageData(im, 0, 0);
}
function cracks(g: CanvasRenderingContext2D, n: number, rng: Rng, count: number, col: string) {
  g.strokeStyle = col; g.lineJoin = 'round';
  for (let i = 0; i < count; i++) {
    let x = rng.range(60, n - 60), y = rng.range(80, n - 80), a = rng.next() * 6.28;
    g.lineWidth = rng.range(1.5, 3.5);
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 9; k++) { a += rng.range(-0.8, 0.8); x += Math.cos(a) * 14; y += Math.sin(a) * 14; g.lineTo(x, y); }
    g.stroke();
  }
}

function roadTexture(id: BiomeId) {
  return tex(1024, (g, n, rng) => {
    const base = { suburbs: '#777b86', highway: '#686c76', neon: '#3a3848', fort: '#a5a29c', snow: '#8b96a5', port: '#85878a', desert: '#a08c74', jungle: '#7d6a50' }[id];
    g.fillStyle = base; g.fillRect(0, 0, n, n);
    blot(g, n, rng, ['#000000', '#ffffff'], 40, 60, 190, 0.05);
    const px = n / (HALF_ROAD * 2);
    if (id === 'fort') {
      g.strokeStyle = '#7f776a'; g.lineWidth = 6;
      for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * n / 4, 0); g.lineTo(i * n / 4, n); g.moveTo(0, i * n / 4); g.lineTo(n, i * n / 4); g.stroke(); }
      for (let i = 0; i < 6; i++) { g.globalAlpha = 0.12; g.fillStyle = rng.pick(['#5f584d', '#cfc6b4']); g.fillRect(rng.int(0, 3) * n / 4 + 4, rng.int(0, 3) * n / 4 + 4, n / 4 - 8, n / 4 - 8); }
      g.globalAlpha = 0.5; g.fillStyle = '#f2ead6';
      g.beginPath(); for (const [x, y] of [[512, 240], [592, 350], [545, 350], [545, 520], [479, 520], [479, 350], [432, 350]]) g.lineTo(x, y); g.fill();
      g.globalAlpha = 1;
    } else {
      // patches
      for (let i = 0; i < 5; i++) { g.globalAlpha = 0.16; g.fillStyle = i % 2 ? '#1c1d22' : '#8d9098'; g.beginPath(); g.roundRect(rng.range(40, 780), rng.range(20, 820), rng.range(80, 210), rng.range(60, 170), 10); g.fill(); }
      g.globalAlpha = 0.09; g.fillStyle = '#000';
      for (const x of [0.17, 0.33, 0.67, 0.83]) { const gr = g.createLinearGradient((x - 0.05) * n, 0, (x + 0.05) * n, 0); gr.addColorStop(0, '#0000'); gr.addColorStop(0.5, '#000'); gr.addColorStop(1, '#0000'); g.fillStyle = gr; g.globalAlpha = 0.09; g.fillRect((x - 0.05) * n, 0, 0.1 * n, n); }
      g.globalAlpha = 0.9;
      const dash = (x: number, col: string, w: number) => { g.fillStyle = col; for (let i = 0; i < 4; i++) g.fillRect(x - w * px / 2, i * n / 4 + 40, w * px, n / 8); };
      if (id === 'suburbs') { dash(n / 2, '#f7d774', 0.3); g.fillStyle = '#e9e4d6'; g.globalAlpha = 0.6; g.fillRect(16, 0, 8, n); g.fillRect(n - 24, 0, 8, n); }
      if (id === 'highway') { dash(n / 3, '#eef0f2', 0.24); dash(n * 2 / 3, '#eef0f2', 0.24); g.fillStyle = '#f7cf5a'; g.fillRect(24, 0, 11, n); g.fillStyle = '#eef0f2'; g.fillRect(n - 35, 0, 11, n); }
      if (id === 'snow') {
        dash(n / 2, '#f0c94a', 0.26);
        // packed snow between the wheel tracks and drifts along the borders
        g.globalAlpha = 1; blot(g, n, rng, ['#e8f0f8'], 46, 40, 130, 0.42);
        for (const x of [0, n]) { const gr = g.createLinearGradient(x, 0, x ? n - 150 : 150, 0); gr.addColorStop(0, '#eef4fa'); gr.addColorStop(1, '#eef4fa00'); g.fillStyle = gr; g.fillRect(x ? n - 150 : 0, 0, 150, n); }
      }
      if (id === 'jungle') {
        // dirt track: wheel ruts, puddles and grass creeping in from the sides
        g.globalAlpha = 1; blot(g, n, rng, ['#5f4e38', '#93805f'], 60, 30, 110, 0.4);
        blot(g, n, rng, ['#5f8a3c'], 26, 30, 80, 0.35);
        for (const x of [0, n]) { const gr = g.createLinearGradient(x, 0, x ? n - 150 : 150, 0); gr.addColorStop(0, '#4f8038'); gr.addColorStop(1, '#4f803800'); g.fillStyle = gr; g.fillRect(x ? n - 150 : 0, 0, 150, n); }
      }
      if (id === 'desert') {
        dash(n / 2, '#f0e2bd', 0.24);
        g.globalAlpha = 1; blot(g, n, rng, ['#dfb878'], 40, 40, 140, 0.4);
        for (const x of [0, n]) { const gr = g.createLinearGradient(x, 0, x ? n - 170 : 170, 0); gr.addColorStop(0, '#dfb878'); gr.addColorStop(1, '#dfb87800'); g.fillStyle = gr; g.fillRect(x ? n - 170 : 0, 0, 170, n); }
      }
      if (id === 'port') {
        g.fillStyle = '#f2c14e'; g.globalAlpha = 0.8; g.fillRect(30, 0, 12, n); g.fillRect(n - 42, 0, 12, n);
        g.fillStyle = '#5b5e63'; for (const x of [0.27, 0.73]) for (const o of [-26, 26]) g.fillRect(x * n + o - 5, 0, 10, n);
        dash(n / 2, '#eceae2', 0.22);
      }
      if (id === 'neon') {
        dash(n / 2, '#c9c6de', 0.24); g.globalAlpha = 0.4; g.fillStyle = '#c9c6de';
        for (let x = 30; x < n - 30; x += 74) g.fillRect(x, 640, 40, 150);
      }
      g.globalAlpha = 1;
      if (id === 'highway') { g.strokeStyle = '#17181c'; g.lineWidth = 16; g.globalAlpha = 0.3; for (const o of [0, 60]) { g.beginPath(); g.moveTo(330 + o, 90); g.bezierCurveTo(380 + o, 300, 560 + o, 420, 580 + o, 700); g.stroke(); } g.globalAlpha = 1; }
    }
    cracks(g, n, rng, id === 'highway' ? 11 : 7, id === 'fort' ? '#6b6357' : '#24252b');
    grain(g, n, rng, id === 'neon' ? 14 : 24);
  }, id.length * 31 + 5);
}
function sideTexture(id: BiomeId) {
  return tex(512, (g, n, rng) => {
    const [base, cols] = ({
      suburbs: ['#7fb250', ['#92c45c', '#6b9e43', '#a3cf68']], highway: ['#8d9672', ['#9ea680', '#788262', '#a89f7c']],
      neon: ['#2f2c3c', ['#3a3649', '#26242f']], fort: ['#a89880', ['#b8a88e', '#93836c', '#a08f74']],
      snow: ['#dfe8f1', ['#eef4fa', '#c9d6e4', '#f6f9fc']], port: ['#97968f', ['#a5a49b', '#86867f', '#8e9a98']],
      desert: ['#dcb472', ['#e8c484', '#cda360', '#efd094']], jungle: ['#4c7d37', ['#5c9442', '#3d6a2d', '#6aa44c']],
    } as Record<BiomeId, [string, string[]]>)[id];
    g.fillStyle = base; g.fillRect(0, 0, n, n);
    blot(g, n, rng, cols, 90, 20, 90, 0.5);
    if (id === 'neon') { g.strokeStyle = '#211f2a'; g.lineWidth = 2; for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, n); g.moveTo(0, i * 32); g.lineTo(n, i * 32); g.stroke(); } }
    else blot(g, n, rng, cols, 500, 2, 6, 0.9);
    grain(g, n, rng, 14);
  }, id.length * 17 + 3);
}

// ───────────────────────── decor layout ─────────────────────────

interface Item { id: string; x: number; z: number; ry: number; s: number }
const BAND = 8;

function layout(id: BiomeId, band: number): Item[] {
  const rng = new Rng((band + 5000) * 7919 + id.length * 31);
  const out: Item[] = [];
  const zc = -band * BAND;
  for (const side of [-1, 1]) {
    const face = side < 0 ? 0 : Math.PI;
    const put = (iid: string, off: number, dz: number, ry = 0, s = 1) => out.push({ id: iid, x: side * (HALF_ROAD + off), z: zc - dz, ry, s });
    const near = (list: [string, number][], p: number) => { if (rng.chance(p)) put(rng.weighted(list), rng.range(2.9, 4.4), rng.range(0, BAND), rng.next() * 6.28, rng.range(0.9, 1.15)); };
    const alt = ((band % 2) + 2) % 2;
    switch (id) {
      case 'suburbs':
        near([['bush', 4], ['tree0', 2], ['tree1', 1], ['hydrant', 1]], 0.7);
        if (band % 3 === 0) put('lamp', 1.6, 4, face, 1);
        if (rng.chance(0.2)) put('mailbox', 2.8, rng.range(0, 8), side * -Math.PI / 2);
        for (const dz of [0, 4]) if (rng.chance(0.8)) put('picket', 5.4, dz, 0);
        if (alt === (side > 0 ? 1 : 0)) put('house' + rng.int(0, 2), rng.range(12.5, 14.5), 4, 0, 1);
        else { put('tree' + rng.int(0, 2), rng.range(7.5, 11), rng.range(0, 8), rng.next() * 6, rng.range(1, 1.5)); if (rng.chance(0.35)) put('car' + rng.int(0, 1), 9.5, rng.range(1, 6), rng.range(-0.3, 0.3) + Math.PI / 2 * side); }
        for (let i = 0; i < 3; i++) put('tree' + rng.weighted([[0, 4], [1, 3], [2, 1.4]]), rng.range(20, 46), rng.range(0, 8), rng.next() * 6, rng.range(1.2, 1.9));
        for (let i = 0; i < 7; i++) put('grass', rng.range(2.6, 12), rng.range(0, 8), rng.next() * 6, rng.range(0.8, 1.5));
        break;
      case 'highway':
        near([['cone', 3], ['tire', 2], ['bush', 2], ['rock', 2]], 0.75);
        if (band % 2 === 0) put('pole', side < 0 ? 5 : 6, 0, 0, 1);
        if (rng.chance(0.09)) put('billboard', 9, 3, side * -0.35); else if (rng.chance(0.1)) put('sign', 5.5, 3, 0);
        if (rng.chance(0.14)) put('truck', 8.5, 4, rng.range(-0.5, 0.5)); else if (rng.chance(0.22)) put(rng.pick(['car0', 'car1', 'car3']), rng.range(5.5, 9), 4, rng.range(-1.2, 1.2));
        for (let i = 0; i < 4; i++) put(rng.weighted([['pine0', 4], ['pine1', 3], ['dead', 2], ['rock', 1]]), rng.range(9, 46), rng.range(0, 8), rng.next() * 6, rng.range(0.9, 1.5));
        for (let i = 0; i < 4; i++) put('grass', rng.range(1.8, 12), rng.range(0, 8), rng.next() * 6, rng.range(0.7, 1.4));
        if (rng.chance(0.2)) put('hill', rng.range(42, 56), 4, 0, rng.range(1, 1.8));
        break;
      case 'neon':
        near([['bin', 4], ['vending', 3], ['hydrant', 1]], 0.55);
        if (band % 3 === 0) put('lamp', 1, 4, face);
        if (band % 5 !== 0) put('tower' + (((band * 7 + (side > 0 ? 3 : 0)) % 4) + 4) % 4, 8.6, 4, 0, 0.92);
        put('tower' + rng.int(0, 3), rng.range(21, 24), 4, 0, rng.range(1.2, 1.6));
        break;
      case 'fort':
        near([['sandbag', 4], ['crates', 3], ['firebarrel', 1.5], ['tire', 1]], 0.7);
        if (rng.chance(0.45)) put('wire', 5.4, 4, 0);
        put('wall', 7.2, 4, 0);
        if (band % 5 === 0) put('flood', 10, 4, side * -0.6);
        else if (rng.chance(0.5)) put('container' + rng.int(0, 1), rng.range(11, 13), 4, rng.range(-0.3, 0.3)); else if (rng.chance(0.6)) put('tent', 12, 4, rng.pick([0, Math.PI / 2]));
        if (rng.chance(0.05)) put('heli', 17, 4, rng.range(0, 6));
        for (let i = 0; i < 2; i++) put(rng.pick(['rock', 'dead', 'crates', 'container0']), rng.range(18, 44), rng.range(0, 8), rng.next() * 6, rng.range(0.9, 1.6));
        break;
      case 'snow':
        near([['drift', 4], ['snowrock', 3], ['snowpine1', 2]], 0.75);
        if (band % 3 === 0) put('pole', side < 0 ? 5 : 6, 0);
        if (rng.chance(0.14)) put('cabin', rng.range(12.5, 14.5), 4);
        else for (let i = 0; i < 2; i++) put('snowpine' + rng.int(0, 1), rng.range(7.5, 16), rng.range(0, 8), rng.next() * 6, rng.range(0.9, 1.4));
        for (let i = 0; i < 4; i++) put(rng.weighted([['snowpine0', 5], ['snowpine1', 3], ['dead', 1], ['snowrock', 1]]), rng.range(18, 46), rng.range(0, 8), rng.next() * 6, rng.range(1.1, 1.8));
        if (rng.chance(0.25)) put('snowhill', rng.range(42, 56), 4, 0, rng.range(1.1, 2));
        break;
      case 'port':
        near([['bollard', 4], ['crates', 3], ['tire', 1], ['cone', 1]], 0.7);
        if (band % 3 === 0) put('lamp', 1.8, 4, face);
        if (band % 9 === (side > 0 ? 0 : 4)) put('crane', 15, 4, face);
        else if (rng.chance(0.8)) put('stack' + rng.int(0, 1), rng.range(9, 10.5), 4);
        else put(rng.pick(['truck', 'boat']), 9.5, 4, rng.range(-0.3, 0.3));
        for (let i = 0; i < 2; i++) put(rng.weighted([['stack0', 3], ['stack1', 3], ['boat', 1]]), rng.range(22, 44), rng.range(0, 8), rng.pick([0, Math.PI / 2]), rng.range(1, 1.3));
        break;
      case 'desert':
        near([['cactus0', 4], ['sandrock', 3], ['bones', 2], ['tire', 1]], 0.7);
        if (band % 4 === 0) put('pole', side < 0 ? 5.5 : 6.5, 0);
        if (rng.chance(0.08)) put('ribs', rng.range(9, 12), 4, rng.range(-0.4, 0.4));
        else if (rng.chance(0.14)) put(rng.pick(['truck', 'car1', 'car3']), rng.range(7, 10), 4, rng.range(-1.2, 1.2));
        for (let i = 0; i < 3; i++) put(rng.weighted([['cactus0', 3], ['cactus1', 3], ['sandrock', 2], ['dead', 1]]), rng.range(8, 44), rng.range(0, 8), rng.next() * 6, rng.range(1, 1.7));
        if (rng.chance(0.4)) put('dune', rng.range(22, 50), 4, rng.next() * 0.6, rng.range(0.8, 1.6));
        if (rng.chance(0.12)) put('mesa', rng.range(34, 52), 4, rng.next() * 6, rng.range(0.9, 1.5));
        break;
      case 'jungle':
        near([['fern', 5], ['bigleaf', 3], ['mossrock', 2], ['crates', 0.6]], 0.85);
        if (rng.chance(0.09)) put('ruin', rng.range(9, 12), 4, rng.range(-0.3, 0.3));
        else put(rng.weighted([['palm0', 3], ['palm1', 2], ['jtree', 2]]), rng.range(7, 13), rng.range(0, 8), rng.next() * 6, rng.range(0.9, 1.2));
        for (let i = 0; i < 4; i++) put(rng.weighted([['palm0', 2], ['palm1', 2], ['jtree', 5]]), rng.range(16, 46), rng.range(0, 8), rng.next() * 6, rng.range(1.1, 1.7));
        for (let i = 0; i < 2; i++) put(rng.pick(['fern', 'bigleaf']), rng.range(5, 14), rng.range(0, 8), rng.next() * 6, rng.range(1, 1.6));
        for (let i = 0; i < 5; i++) put('grass', rng.range(1.8, 10), rng.range(0, 8), rng.next() * 6, rng.range(1, 1.9));
        break;
    }
  }
  return out;
}

const USED: Record<BiomeId, string[]> = {
  suburbs: ['bush', 'tree0', 'tree1', 'tree2', 'hydrant', 'lamp', 'mailbox', 'picket', 'house0', 'house1', 'house2', 'car0', 'car1', 'grass', 'edge_suburbs'],
  highway: ['cone', 'tire', 'bush', 'rock', 'pole', 'billboard', 'sign', 'truck', 'car0', 'car1', 'car3', 'pine0', 'pine1', 'dead', 'grass', 'hill', 'edge_highway'],
  neon: ['bin', 'vending', 'hydrant', 'lamp', 'tower0', 'tower1', 'tower2', 'tower3', 'edge_neon', 'edge_neon2'],
  fort: ['sandbag', 'crates', 'firebarrel', 'tire', 'wire', 'wall', 'flood', 'container0', 'container1', 'tent', 'heli', 'rock', 'dead', 'edge_fort'],
  snow: ['drift', 'snowrock', 'snowpine0', 'snowpine1', 'pole', 'cabin', 'dead', 'snowhill', 'edge_snow'],
  port: ['bollard', 'crates', 'tire', 'cone', 'lamp', 'crane', 'stack0', 'stack1', 'truck', 'boat', 'edge_port'],
  desert: ['cactus0', 'cactus1', 'sandrock', 'bones', 'ribs', 'dune', 'mesa', 'tire', 'pole', 'truck', 'car1', 'car3', 'dead', 'edge_desert'],
  jungle: ['fern', 'bigleaf', 'mossrock', 'crates', 'ruin', 'palm0', 'palm1', 'jtree', 'grass', 'edge_jungle'],
};
const TOWER_COL = ['#ff4fd8', '#38d6ff', '#ffb627', '#6dff7a'];

const NAR_GLSL = /* glsl */ `
uniform vec4 uNar[${NAR}];
varying vec3 vWp;
bool inGap(float ax) {
  for (int i = 0; i < ${NAR}; i++) {
    vec4 q = uNar[i];
    if (q.w < .5 || vWp.z > q.x + 8. || vWp.z < q.y - 8.) continue;
    float k = 1.;
    if (vWp.z > q.x) k = 1. - (vWp.z - q.x) / 8.; else if (vWp.z < q.y) k = 1. - (q.y - vWp.z) / 8.;
    if (ax > ${HALF_ROAD.toFixed(3)} - q.z * clamp(k, 0., 1.)) return true;
  }
  return false;
}`;

export class Env {
  group = new THREE.Group();
  biome: Biome = BIOMES.suburbs;
  /** fire barrels etc. visible this frame: extra light sources */
  fires: { x: number; y: number; z: number }[] = [];
  private batches = new Map<string, Batch>();
  private bands = new Map<number, Item[]>();
  private road: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private side: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>;
  private water: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private bank: THREE.Mesh[] = [];
  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private maps = new Map<BiomeId, [THREE.Texture, THREE.Texture]>();
  private nar = { value: Array.from({ length: NAR }, () => new THREE.Vector4()) };
  private rng = new Rng(99);
  private drops: { x: number; y: number; z: number; s: number }[] = [];
  private uTime = { value: 0 };

  constructor() {
    const L = TILE * 10;
    const patch = (m: THREE.Material, macro: string) => {
      m.onBeforeCompile = sh => {
        sh.uniforms.uNar = this.nar;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(position, 1.)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NAR_GLSL).replace('#include <map_fragment>', `if (inGap(abs(vWp.x))) discard;\n#include <map_fragment>\n${macro}`);
      };
      m.customProgramCacheKey = () => 'ground' + macro.length;
    };
    const macro = 'float mk = sin(vWp.x * .11 + sin(vWp.z * .07) * 2.) * sin(vWp.z * .09 + 1.3); diffuseColor.rgb *= 1. + mk * .1;';
    this.road = new THREE.Mesh(new THREE.PlaneGeometry(HALF_ROAD * 2, L), new THREE.MeshStandardMaterial({ metalness: 0 }));
    patch(this.road.material, 'diffuseColor.rgb *= 1.;');
    this.side = new THREE.Mesh(new THREE.PlaneGeometry(240, L), new THREE.MeshLambertMaterial());
    patch(this.side.material, macro);
    for (const m of [this.road, this.side]) { m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.frustumCulled = false; this.group.add(m); }
    this.side.position.y = -0.03;

    this.water = new THREE.Mesh(new THREE.PlaneGeometry(260, 240), new THREE.ShaderMaterial({
      uniforms: { uTime: this.uTime, uC: { value: new THREE.Color() }, uFog: { value: new THREE.Color() }, uFogR: { value: new THREE.Vector2() } },
      vertexShader: 'varying vec3 vW; varying float vD; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: `varying vec3 vW; varying float vD; uniform float uTime; uniform vec3 uC, uFog; uniform vec2 uFogR;
        void main() {
          vec2 p = vW.xz * 1.05 + vec2(uTime * .9, 0.);
          float a = sin(p.x + sin(p.y * 1.7 + uTime)) + sin(p.y * 1.3 - uTime * .7 + sin(p.x * .9) * 1.4);
          float foam = smoothstep(1.7, 2.0, a + .3 * sin(p.x * 7. + p.y * 4.)) * .45;
          vec3 c = uC * (.78 + a * .13) + foam * (uC * .8 + .22);
          c = mix(c, uFog, smoothstep(uFogR.x, uFogR.y, vD));
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.water.rotation.x = -Math.PI / 2; this.water.position.y = -3.2; this.water.frustumCulled = false;
    this.group.add(this.water);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(240, 4, 0.6), new THREE.MeshLambertMaterial({ color: '#7a6248' }));
      m.receiveShadow = true; m.visible = false;
      this.bank.push(m); this.group.add(m);
    }
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uDir: { value: new THREE.Vector3() }, uNight: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 vP; uniform vec3 uTop, uHor, uSun, uDir; uniform float uNight;
        float h(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
        void main() {
          vec3 d = normalize(vP);
          float k = smoothstep(0., .3, d.y);
          vec3 c = mix(uHor, uTop, k);
          float s = max(0., dot(d, normalize(vec3(uDir.x, max(.12, uDir.y * .3), -.9))));
          c += uSun * (pow(s, 90.) * .8 + pow(s, 8.) * .18) * (1. - uNight * .4);
          // soft cloud bands
          vec2 q = d.xz / max(.08, d.y + .1);
          float cl = sin(q.x * 1.3 + sin(q.y * 1.1)) * sin(q.y * 1.7 + q.x * .4);
          c = mix(c, mix(uHor, vec3(1.), .4 * (1. - uNight)), smoothstep(.35, .95, cl) * .35 * smoothstep(0.02, .2, d.y) * (1. - uNight * .7));
          vec2 g = floor(vec2(atan(d.z, d.x) * 90., d.y * 130.));
          c += uNight * step(.993, h(g)) * h(g + 3.) * k;
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -10;
    this.group.add(this.sky);
    for (let i = 0; i < 260; i++) this.drops.push({ x: this.rng.range(-26, 26), y: this.rng.range(0, 22), z: this.rng.range(-50, 14), s: this.rng.range(0.7, 1.3) });
  }

  batch(id: string): Batch {
    let b = this.batches.get(id);
    if (!b) {
      const small = id === 'grass';
      b = new Batch(decorModel(id), id === 'rail' ? 400 : small ? 420 : 120, [0, 0, 0, 0], !small && !id.endsWith('hill') && id !== 'dune');
      this.batches.set(id, b);
      this.group.add(b.mesh);
    }
    return b;
  }

  setBiome(id: BiomeId) {
    const B = (this.biome = BIOMES[id]);
    this.bands.clear();
    let m = this.maps.get(id);
    if (!m) { m = [roadTexture(id), sideTexture(id)]; m[0].repeat.set(1, 10); m[1].repeat.set(10, 10); this.maps.set(id, m); }
    this.road.material.map = m[0]; this.road.material.roughness = B.rough; this.road.material.needsUpdate = true;
    this.side.material.map = m[1]; this.side.material.needsUpdate = true;
    const u = this.sky.material.uniforms;
    u.uTop.value.set(B.sky); u.uHor.value.set(B.horizon); u.uSun.value.set(B.sun); u.uDir.value.set(...B.sunDir); u.uNight.value = B.night ? 1 : 0;
    this.water.material.uniforms.uC.value.set(B.water);
    this.water.material.uniforms.uFog.value.set(B.horizon);
    for (const b of this.bank) (b.material as THREE.MeshLambertMaterial).color.set({ suburbs: '#8a6b48', highway: '#75705f', neon: '#2a2636', fort: '#7d5c40', snow: '#8b95a3', port: '#6f7472', desert: '#b08850', jungle: '#5a4a30' }[id]);
    for (const d of USED[id]) this.batch(d);
  }

  /** z range (world units) currently cut by a river */
  private inRiver(w: World, z: number, pad: number) {
    for (const n of w.narrows) if (z < wz(n.y0) + 8 + pad && z > wz(n.y1) - 8 - pad) return true;
    return false;
  }

  update(w: World, dt: number, time: number, cam: THREE.Camera, fog: THREE.Fog, ahead: number, ground: Quads, air: Quads, low: boolean) {
    const B = this.biome;
    const z0 = wz(w.squadY);
    this.uTime.value = time;
    this.water.material.uniforms.uFogR.value.set(fog.near, fog.far);
    this.sky.position.copy(cam.position);
    const snap = Math.round(z0 / TILE) * TILE - TILE * 3;
    this.road.position.z = this.side.position.z = snap;
    for (const b of this.batches.values()) b.begin();
    this.fires.length = 0;

    // rivers and bridges
    const vis = w.narrows.filter(n => wz(n.y1) - 8 < z0 + 24 && wz(n.y0) + 8 > z0 - ahead);
    this.water.visible = vis.length > 0;
    this.water.position.z = snap;
    this.nar.value.forEach((v, i) => { const n = vis[i]; if (n) v.set(wz(n.y0), wz(n.y1), (VIEW_W / 2 - n.width / 2) * 0.98 * S, 1); else v.set(0, 0, 0, 0); });
    this.bank.forEach((m, i) => {
      const n = vis[i >> 1];
      m.visible = !!n;
      if (n) m.position.set(0, -2.05, i % 2 ? wz(n.y1) - 8 - 0.3 : wz(n.y0) + 8 + 0.3);
    });
    const rail = lin(B.rail);
    for (const n of vis) {
      const zs = Math.min(wz(n.y0) + 8, z0 + 24), ze = Math.max(wz(n.y1) - 8, z0 - ahead);
      const half = (z: number) => { const [l, r] = w.roadBounds(z / S); return (r - l) / 2 * S; };
      for (let z = zs; z > ze; z -= 1) {
        const a = half(z) + 0.1, b = half(z - 1) + 0.1, ang = Math.atan2(b - a, 1), len = Math.hypot(1, b - a);
        for (const s of [-1, 1]) this.batch('rail').put(s * (a + b) / 2, 0, z - 0.5, -s * ang, [1, 1, len], { tint: rail, tintA: 0.55 });
      }
      for (let z = Math.ceil(ze / 14) * 14; z < Math.min(wz(n.y0), zs); z += 14) this.batch('pillar').put(0, 0, z, 0, [half(z) / 5, 1, 1]);
    }

    // road edges
    const edge = this.batch('edge_' + B.id);
    for (let z = Math.ceil((z0 + 24) / 4) * 4; z > z0 - ahead; z -= 4) {
      if (this.inRiver(w, z, 1.5)) continue;
      for (const s of [-1, 1]) (s > 0 && B.id === 'neon' ? this.batch('edge_neon2') : edge).put(s * HALF_ROAD, 0, z, s < 0 ? Math.PI : 0);
    }

    // roadside
    const b0 = Math.floor(-(z0 + 26) / BAND), b1 = Math.ceil(-(z0 - ahead) / BAND);
    for (let band = b0; band <= b1; band++) {
      let list = this.bands.get(band);
      if (!list) {
        list = layout(B.id, band);
        this.bands.set(band, list);
        if (this.bands.size > 60) this.bands.delete(this.bands.keys().next().value!);
      }
      for (const d of list) {
        const big = d.id.startsWith('tower') || d.id.startsWith('house') || d.id.startsWith('stack') || d.id === 'cabin' || d.id === 'crane' || d.id === 'ruin' || d.id === 'wall';
        if (this.inRiver(w, d.z, big ? 5 : 2)) continue;
        if (low && (d.id === 'grass' || Math.abs(d.x) > 36)) continue;
        this.batch(d.id).put(d.x, d.id === 'hill' ? 0 : 0, d.z, d.ry, d.s, d.id === 'heli' ? { phase: 0.4 } : undefined);
        const s = Math.sign(d.x);
        if (B.night) {
          if (d.id === 'lamp') { ground.put(Shape.Glow, Mode.Ground, d.x - s * 1.6, 0.05, d.z, 15, 15, 0, lin('#ffcf7a'), 0.34, true); air.put(Shape.Glow, Mode.Billboard, d.x - s * 1.6, 5.4, d.z, 3.4, 3.4, 0, lin('#ffdf9a'), 0.6, true); }
          else if (d.id.startsWith('tower') && Math.abs(d.x) < 24) {
            const c = lin(TOWER_COL[Number(d.id[5])]);
            // wet asphalt reflections
            ground.put(Shape.Glow, Mode.Ground, s * (HALF_ROAD - 1), 0.05, d.z, 13, 8, 0, c, 0.2 + 0.03 * Math.sin(time * 9 + d.z), true);
            ground.put(Shape.Glow, Mode.Ground, s * (HALF_ROAD - 4), 0.05, d.z - 1, 12, 3, 0, c, 0.14, true);
          } else if (d.id === 'vending') ground.put(Shape.Glow, Mode.Ground, d.x - s, 0.3, d.z, 6, 6, 0, lin('#bfeaff'), 0.3, true);
        }
        if (d.id === 'firebarrel') {
          this.fires.push({ x: d.x, y: 2, z: d.z });
          for (let i = 0; i < 3; i++) { const k = (time * 1.5 + i / 3 + d.z) % 1; air.put(Shape.Smoke, Mode.Billboard, d.x + Math.sin(i * 9 + time * 3) * 0.16, 1.4 + k * 1.5, d.z, 1.3 - k, 1.3 - k, i + time, lin(k < 0.4 ? '#ffc04a' : '#ff6a1e'), 1 - k, true, 1.7); }
        } else if (d.id === 'flood') air.put(Shape.Glow, Mode.Billboard, d.x, 7, d.z + 1.2, 5, 5, 0, lin('#ffe9b0'), 0.55, true);
      }
    }
    for (const b of this.batches.values()) b.end();
    this.weather(dt, time, z0, air, low);
  }

  private weather(dt: number, time: number, z0: number, air: Quads, low: boolean) {
    const B = this.biome;
    if (!B.rain && !B.dust && !B.leaves && !B.snow) return;
    const n = (B.rain || B.snow ? 260 : B.dust ? 90 : 46) * (low ? 0.5 : 1);
    const c = lin(B.rain ? '#9fb4ff' : B.snow ? '#ffffff' : B.dust ? '#ffcf96' : '#e8a840');
    for (let i = 0; i < n; i++) {
      const d = this.drops[i];
      if (B.rain) { d.y -= 34 * d.s * dt; d.x -= 5 * dt; } else if (B.snow) { d.y -= 4.5 * d.s * dt; d.x -= (3 + Math.sin(time * d.s + i) * 1.6) * dt; } else { d.y -= (B.dust ? 0.25 : 0.9) * d.s * dt; d.x += Math.sin(time * d.s + i) * dt * 1.4 + (B.dust ? 1.6 : 0.7) * dt; }
      if (d.y < 0) { d.y += 22; d.x = this.rng.range(-26, 26); }
      if (d.x > 26) d.x -= 52; else if (d.x < -26) d.x += 52;
      // wrap along the road so drops stay around the squad
      const rel = ((d.z - z0 + 50) % 64 + 64) % 64 - 50;
      if (B.rain) air.put(Shape.Streak, Mode.Streak, d.x, d.y, z0 + rel, 0.05, 1, 0, c, 0.42, true, 1, 0.2, 1.5 * d.s, 0);
      else if (B.snow) air.put(Shape.Dot, Mode.Billboard, d.x, d.y, z0 + rel, 0.17 * d.s, 0.17 * d.s, 0, c, 0.9);
      else air.put(B.dust ? Shape.Glow : Shape.Dot, Mode.Billboard, d.x, d.y, z0 + rel, B.dust ? 0.24 : 0.2, B.dust ? 0.24 : 0.12, time * d.s + i, c, B.dust ? 0.6 : 0.9, !!B.dust);
      if (B.rain && d.y < 2 && i % 3 === 0) air.put(Shape.Ring, Mode.Ground, d.x, 0.08, z0 + rel + 1, 0.7 - d.y * 0.2, 0.7 - d.y * 0.2, 0, c, 0.25, true);
    }
  }
}
