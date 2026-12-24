import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ALLIES, type AllyClassId } from '../config/allies';
import { ZOMBIE_LIST, type ZombieType, ZOMBIE_INDEX } from '../config/enemies';
import { CHAPTERS } from '../config/levels';
import { POWERS, type PowerId } from '../config/props';
import { LEADER_WEAPONS } from '../config/weapons';
import { clamp, damp, lerp } from '../core/util';
import { ROAD_L, ROAD_R, VIEW_W, World, type Boss, type Member, type Prop } from '../sim/world';
import { ERUPT_AHEAD, ERUPT_R, VINE_LANE, VINE_WARN, vineX } from '../sim/boss';
import { Env } from './env';
import { Effects, type Corpse } from './fx';
import { Batch, G, S, lin, wx, wz, type Inst, type Rig } from './kit';
import { SURVIVOR_RIG, ZOMBIE_RIG, gunModel, survivorModel, zombieModel } from './models/characters';
import { Puppet, bossPuppet, poseBoss } from './models/bosses';
import * as PM from './models/props';
import { Overlay } from './overlay';
import { Mode, Q, Quads, Shape } from './quads';

const FOV = 34;
/** units of road visible ahead of the squad */
const AHEAD = 74;
/** simulated view height; larger than the 2D game because perspective shows more of the road */
export const SIM_VIEW_H = 1150;
/** boss arenas keep the original size: bosses hold their position near the top edge and must stay within weapon range */
export const BOSS_VIEW_H = 960;

/** colour and power of the light a boss casts around itself; bosses not listed cast none */
const BOSS_LIGHT: Partial<Record<Boss['kind'], [string, number]>> = { siren: ['#ff4fd8', 150], colossus: ['#ff8a2a', 150], leviathan: ['#3dffd0', 45] };

const CLASSES = Object.keys(ALLIES) as AllyClassId[];
const LIE = Math.PI / 2;
/** characters are drawn slightly larger than their hitboxes so they read well on a phone */
const CHAR = 1.2;

export type CamMode = 'title' | 'play';

export class Renderer {
  fx = new Effects();
  /** css px per simulation px at the squad line (used by drag input) */
  scale = 1;
  /** css px per UI unit */
  u = 1;
  camMode: CamMode = 'title';
  /** graphics tier: 0 = everything, 3 = lightest */
  tier = 0;
  autoTier = true;
  private gl: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(FOV, 1, 1, 500);
  private fog = new THREE.Fog('#ffffff', 60, 120);
  private hemi = new THREE.HemisphereLight();
  private sun = new THREE.DirectionalLight();
  private spot = new THREE.SpotLight('#fff1cf', 0, 80, 0.5, 0.8, 1.2);
  private points: THREE.PointLight[] = [];
  private env = new Env();
  private ground = new Quads(1400, 1, true);
  private air = new Quads(3600, 3);
  private overlay: Overlay;
  private composer!: EffectComposer;
  private bloom!: UnrealBloomPass;
  private b: Record<string, Batch> = {};
  private z: Batch[][] = [];
  private boss: Puppet | null = null;
  private bossDead: { b: Boss; t: number } | null = null;
  private cssW = 1;
  private cssH = 1;
  private time = 0;
  private camK = 0;
  private camX = 0;
  private zoom = 0;
  /** first time each zombie was seen: drives the climbing-out-of-the-ground animation */
  private born = new WeakMap<object, number>();
  private lean = new WeakMap<Member, { x: number; l: number }>();
  private slow = 0;
  private vig: Record<string, HTMLElement> = {};
  private portraits = new Map<string, HTMLCanvasElement>();
  private o3 = new THREE.Object3D();

  constructor(public canvas: HTMLCanvasElement, overlay: HTMLCanvasElement, fxRoot: HTMLElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.gl.toneMapping = THREE.NeutralToneMapping;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.overlay = new Overlay(overlay);
    for (const k of ['flash', 'hurt', 'shield']) { const d = document.createElement('div'); d.className = 'fx-' + k; fxRoot.append(d); this.vig[k] = d; }

    this.scene.fog = this.fog;
    this.scene.add(this.hemi, this.sun, this.sun.target, this.spot, this.spot.target, this.env.group, this.ground.mesh, this.air.mesh);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05; this.sun.shadow.radius = 2.2;
    const sc = this.sun.shadow.camera;
    sc.left = -30; sc.right = 30; sc.top = 44; sc.bottom = -44; sc.near = 1; sc.far = 160;
    for (let i = 0; i < 4; i++) { const p = new THREE.PointLight('#ffffff', 0, 26, 1.8); this.points.push(p); this.scene.add(p); }

    this.buildBatches();
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.gl, rt);
    this.composer.addPass(new RenderPass(this.scene, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.55, 0.9);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    if ((navigator.maxTouchPoints > 0 && (navigator.hardwareConcurrency ?? 8) <= 4)) this.tier = 1;
  }

  private add(id: string, g: THREE.BufferGeometry, cap: number, rig?: Rig, shadow = true) {
    this.b[id] = new Batch(g, cap, rig, shadow);
    this.scene.add(this.b[id].mesh);
  }
  private buildBatches() {
    for (const c of CLASSES) { this.add('s_' + c, survivorModel(c), 40, SURVIVOR_RIG); this.add('n_' + c, survivorModel(c, false), 24, [0.7, 0.35, 0.12, 0.07]); }
    for (const id of [...LEADER_WEAPONS, 'pistol', 'a_rifle', 'a_shotgun', 'a_sniper', 'a_pistol', 'a_grenade']) this.add('g_' + id, gunModel(id), 32, SURVIVOR_RIG);
    this.z = ZOMBIE_LIST.map(d => d.looks.map((l, i) => {
      const bt = new Batch(zombieModel(l, i), 260, l.build === 'crawler' ? [0.5, 0.2, 0.03, 0.12] : l.build === 'lean' ? [0.95, 0.25, 0.09, 0.07] : ZOMBIE_RIG);
      this.scene.add(bt.mesh);
      return bt;
    }));
    const P: [string, THREE.BufferGeometry, number, boolean?][] = [
      ['crate', PM.crateModel(), 16], ['ammo', PM.ammoModel(), 16], ['mystery', PM.mysteryModel(), 16], ['barrel', PM.barrelModel(), 40], ['mine', PM.mineModel(), 90],
      ['cage', PM.cageModel(), 16], ['bus', PM.busModel(), 4], ['airdrop', PM.airdropModel(), 4], ['chute', PM.chuteModel(), 4], ['barrier', PM.barrierModel(), 30],
      ['median', PM.medianModel(), 60], ['fence', PM.fenceModel(), 24], ['spikes', PM.spikesModel(), 24], ['fire', PM.campfireModel(), 16],
      ['p_medkit', PM.medkitModel(), 12], ['p_ammo', PM.ammoPickModel(), 12], ['p_power', PM.powerModel(), 16], ['coin', PM.coinModel(), 260, false],
      ['chunk', PM.chunkModel(), 280], ['ball', PM.ballModel(), 40, false], ['rocket', PM.rocketModel(), 40], ['vine', PM.vineModel(), 160], ['finish', PM.finishModel(), 1],
    ];
    for (const [id, g, cap, shadow] of P) this.add(id, g, cap, undefined, shadow ?? true);
    for (let v = 0; v < 4; v++) this.add('car' + v, PM.carModel(v), 40);
  }

  // ───────────────────────── setup ─────────────────────────

  resize(cssW: number, cssH: number) {
    this.cssW = cssW; this.cssH = cssH;
    this.u = Math.min(cssW / 540, cssH / 900);
    // pixel budget keeps large retina displays playable
    const budget = [2.6e6, 1.7e6, 1.1e6, 0.7e6][this.tier];
    const pr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(budget / (cssW * cssH)));
    const samples = this.tier >= 2 ? 0 : pr >= 1.4 ? 2 : 4;
    for (const t of [this.composer.renderTarget1, this.composer.renderTarget2]) if (t.samples !== samples) { t.samples = samples; t.dispose(); }
    this.gl.setPixelRatio(pr);
    this.gl.setSize(cssW, cssH);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(cssW, cssH);
    this.bloom.setSize(Math.round(cssW * pr / 2), Math.round(cssH * pr / 2)); // half-resolution glow is indistinguishable and far cheaper
    this.cam.aspect = cssW / cssH;
    this.cam.updateProjectionMatrix();
    this.overlay.resize(cssW, cssH, this.u);
    const f = this.framing();
    this.scale = cssW / 2 / (Math.tan(FOV * Math.PI / 360) * this.cam.aspect * f.dz) * S;
  }

  /** 0 high .. 3 minimal */
  setTier(t: number) {
    this.tier = clamp(t, 0, 3);
    this.fx.low = this.tier >= 2;
    const size = this.tier >= 2 ? 1024 : 2048;
    if (this.sun.shadow.mapSize.x !== size) { this.sun.shadow.mapSize.set(size, size); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    this.resize(this.cssW, this.cssH);
  }

  setLevel(w: World) {
    const id = CHAPTERS[w.level.chapter].biome;
    this.env.setBiome(id);
    const B = this.env.biome;
    this.fx.reset();
    this.fx.low = this.tier >= 2;
    this.gl.toneMappingExposure = B.exposure;
    this.fog.color.set(B.horizon);
    this.scene.background = new THREE.Color(B.horizon);
    this.hemi.color.set(B.hemiSky); this.hemi.groundColor.set(B.hemiGround); this.hemi.intensity = B.hemi;
    this.sun.color.set(B.sun); this.sun.intensity = B.sunI;
    G.uRim.value.set(B.rim);
    Q.uFog.value.set(B.horizon);
    Q.uDim.value.set(B.night ? '#8583b8' : '#ffffff');
    this.bloom.strength = B.bloom;
    this.spot.intensity = B.night ? 420 : 0;
    this.bossDead = null;
    if (this.boss) { this.boss.hide(); }
    if (w.level.boss && this.boss?.kind !== w.level.boss) {
      if (this.boss) for (const bt of this.boss.batches) this.scene.remove(bt.mesh);
      this.boss = bossPuppet(w.level.boss);
      for (const bt of this.boss.batches) this.scene.add(bt.mesh);
    }
    this.camX = 0;
  }

  // ───────────────────────── camera ─────────────────────────

  /** gameplay framing: distance to the squad so that the whole road fits horizontally */
  private framing() {
    const t = Math.tan(FOV * Math.PI / 360), ndc = 0.52;
    const dz = Math.max(43, 13.0 / (t * this.cam.aspect));
    const pitch = lerp(0.72, 0.64, clamp((this.cam.aspect - 0.6) / 0.6, 0, 1));
    const a = Math.atan(ndc * t), d = dz / Math.cos(a);
    return { dz, h: d * Math.sin(pitch + a), back: d * Math.cos(pitch + a), pitch };
  }

  private updateCamera(w: World, dt: number) {
    const f = this.framing();
    const L = w.leader;
    const z0 = wz(w.squadY);
    const goal = this.camMode === 'play' ? 1 : 0;
    this.camK += clamp(goal - this.camK, -dt / 1.2, dt / 1.5);
    const k = this.camK * this.camK * (3 - 2 * this.camK);
    const lx = L ? wx(L.x) : 0;
    this.camX += (lx * 0.16 - this.camX) * damp(3, dt);
    const c = this.cam, sway = Math.sin(this.time * 0.22);
    const wide = clamp((this.cam.aspect - 0.6) / 1.0, 0, 1);
    // wide screens show less road: step back during boss fights so the boss is not hidden by its health bar
    const zoomTo = this.camMode !== 'play' ? 0 : w.state === 'won' ? 0.14 : w.boss ? -0.32 * wide : 0;
    this.zoom += (zoomTo - this.zoom) * damp(1.2, dt);
    // cinematic shot for the title / menus
    const bx = this.camX / 0.16 * 0.8;
    const tx = bx + 4.2 + sway * 2.6, ty = 5.6 + Math.sin(this.time * 0.17) * 0.8, tz = lerp(21, 13, wide);
    const px = this.camX, py = f.h * (1 - this.zoom), pz = f.back * (1 - this.zoom);
    c.position.set(lerp(tx, px, k), lerp(ty, py, k), z0 + lerp(tz, pz, k));
    const look = new THREE.Vector3(lerp(bx + lerp(-1.2, -0.6, wide) + sway, px, k), lerp(0.9, 0, k), z0 + lerp(-13, pz - py / Math.tan(f.pitch), k));
    const s = this.fx.shake * 0.014 * (0.4 + 0.6 * k);
    if (s > 0 && dt > 0) { c.position.x += (Math.random() - 0.5) * s * 2; c.position.y += (Math.random() - 0.5) * s * 2; look.x += (Math.random() - 0.5) * s; look.z += (Math.random() - 0.5) * s; }
    c.lookAt(look);
    c.updateMatrixWorld();

    const B = this.env.biome, dist = Math.hypot(f.h, f.back);
    this.fog.near = lerp(34, dist + B.fogNear - 52, k);
    this.fog.far = lerp(112, dist + B.fogFar - 52, k);
    Q.uFogR.value.set(this.fog.near, this.fog.far);

    // shadows follow the squad in texel-sized steps so that edges do not shimmer
    const dir = new THREE.Vector3(...B.sunDir).normalize();
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize(), up = new THREE.Vector3().crossVectors(dir, right);
    const p = new THREE.Vector3(0, 0, z0 - 20), tx1 = 60 / this.sun.shadow.mapSize.x, tx2 = 88 / this.sun.shadow.mapSize.y;
    const a = p.dot(right), b = p.dot(up);
    p.addScaledVector(right, Math.round(a / tx1) * tx1 - a).addScaledVector(up, Math.round(b / tx2) * tx2 - b);
    this.sun.target.position.copy(p); this.sun.target.updateMatrixWorld();
    this.sun.position.copy(p).addScaledVector(dir, 80);
  }

  // ───────────────────────── frame ─────────────────────────

  render(w: World, dt: number, realDt = dt) {
    this.time += dt;
    G.uTime.value = Q.uTime.value = this.time;
    const fx = this.fx;
    fx.consume(w);
    fx.update(dt, w);
    fx.frozen = dt === 0;
    this.updateCamera(w, dt || (this.camMode === 'play' ? 0 : realDt));
    this.ground.begin(); this.air.begin();
    for (const k in this.b) this.b[k].begin();
    for (const a of this.z) for (const bt of a) bt.begin();

    this.env.update(w, dt, this.time, this.cam, this.fog, AHEAD, this.ground, this.air, this.tier >= 2);
    if (!w.level.endless && !w.level.boss) this.b.finish.put(0, 0, wz(-w.level.length));
    this.drawProps(w);
    this.drawTelegraphs(w);
    this.drawCoins(w);
    this.drawZombies(w);
    this.drawCorpses();
    this.drawSquad(w);
    this.drawBullets(w);
    this.drawShots(w);
    this.drawBoss(w, dt);
    for (const c of fx.chunks) this.b.chunk.put(c.x, c.y, c.z, c.ry, [c.size, c.size * 0.6, c.size * c.long], { tint: c.col, alpha: Math.min(1, c.life * 3) }, c.rx);
    fx.emitQuads(this.ground, this.air);
    this.lights(w);

    this.ground.end(); this.air.end();
    for (const k in this.b) this.b[k].end();
    for (const a of this.z) for (const bt of a) bt.end();

    if (this.tier >= 3) this.gl.render(this.scene, this.cam); else this.composer.render(dt);
    this.overlay.draw(w, fx, this.cam, this.time, w.demo || this.camK < 0.6);
    this.screenFx(w);
    this.adapt(realDt);
  }

  /** lowers quality when the device cannot keep up */
  private adapt(dt: number) {
    if (!this.autoTier || dt <= 0 || document.hidden) return;
    this.slow = clamp(this.slow + (dt > 1 / 50 ? dt : -dt * 1.5), 0, 5);
    if (this.slow > 2.5 && this.tier < 3) { this.slow = 0; this.setTier(this.tier + 1); }
  }

  private screenFx(w: World) {
    const fx = this.fx, L = w.leader, on = this.camMode === 'play';
    this.vig.flash.style.opacity = String(on ? Math.min(0.6, fx.flash) : 0);
    this.vig.flash.style.background = fx.flashColor;
    const low = L && L.hp / L.maxHp < 0.3 && w.state === 'playing' ? 0.4 + Math.sin(this.time * 5) * 0.15 : 0;
    this.vig.hurt.style.opacity = String(on ? Math.min(1, fx.hurt * 0.85 + low) : 0);
    this.vig.shield.style.opacity = String(on && w.powers.shield > 0 ? 0.6 + Math.sin(this.time * 6) * 0.12 : 0);
  }

  private lights(w: World) {
    const src: { x: number; y: number; z: number; i: number; c: string }[] = this.fx.lights.map(l => ({ x: l.x, y: l.y, z: l.z, i: l.power * Math.min(1, l.life / l.max * 1.3), c: l.color }));
    const flick = 0.85 + Math.sin(this.time * 17) * 0.1 + Math.sin(this.time * 29) * 0.05;
    for (const p of w.props) if (p.kind === 'fire' && p.y > w.camTop && p.y < w.camBottom) src.push({ x: wx(p.x), y: 1.8, z: wz(p.y), i: 46 * flick, c: '#ff8a3a' });
    for (const f of this.env.fires) if (f.z > wz(w.camTop)) src.push({ ...f, i: 24 * flick, c: '#ff8a3a' });
    const bc = w.boss && !w.boss.dead && BOSS_LIGHT[w.boss.kind];
    if (w.boss && bc) src.push({ x: wx(w.boss.x), y: 4, z: wz(w.boss.y) + 3, i: bc[1] * w.boss.alpha, c: bc[0] });
    src.sort((a, b) => b.i - a.i);
    this.points.forEach((p, i) => {
      const s = src[i];
      p.intensity = s ? s.i : 0;
      if (s) { p.position.set(s.x, s.y, s.z); p.color.copy(lin(s.c)); }
    });
    const L = w.leader;
    if (L && this.spot.intensity > 0) {
      this.spot.position.set(wx(L.x), 9, wz(L.y) + 7);
      this.spot.target.position.set(wx(L.x), 0, wz(L.y) - 17);
      this.spot.target.updateMatrixWorld();
    }
  }

  // ───────────────────────── entities ─────────────────────────

  private glow(x: number, y: number, z: number, size: number, c: string, a: number, boost = 1) {
    this.air.put(Shape.Glow, Mode.Billboard, x, y, z, size, size, 0, lin(c), a, true, boost);
  }
  private pool(x: number, z: number, size: number, c: string, a: number) {
    this.ground.put(Shape.Glow, Mode.Ground, x, 0.05, z, size, size, 0, lin(c), a, true);
  }

  private drawZombies(w: World) {
    const zMin = w.camTop - 420, zMax = w.camBottom + 120, night = this.env.biome.night;
    for (const z of w.zombies) {
      if (z.dead || z.y < zMin || z.y > zMax) continue;
      const k = z.r / (z.def.id === 'crawler' ? 9.5 : 12), x = wx(z.x), zz = wz(z.y);
      const yaw = Math.atan2(z.vx + z.kx * 0.3, Math.max(30, z.def.speed));
      const o: Inst = { phase: z.anim, flash: z.flash > 0 ? 0.75 : 0 };
      if (z.burn > 0) { o.tint = lin('#2a1510'); o.tintA = 0.45; } else if (z.buff > 0) { o.tint = lin('#ff4fd8'); o.tintA = 0.28; }
      const holding = (z.def.spitter || z.def.screamer) && z.state === 1;
      if (holding) { o.amp = 0.25; }
      let t0 = this.born.get(z);
      if (t0 === undefined) this.born.set(z, (t0 = z.x < ROAD_L - 30 || z.x > ROAD_R + 30 ? -9 : this.time));
      const up = Math.min(1, (this.time - t0) / 0.75), rise = (1 - up) * (1 - up);
      if (up < 1 && Math.random() < 0.25 && z.y > w.camTop - 60) this.fx.p(Shape.Smoke, x, 0.3, zz, 0, 0.8, 0, 0.6, 1.2 * k, '#8a7760', { grow: 1.5, a: 0.55 });
      const stag = z.flash > 0 ? -0.12 : 0;
      this.z[z.ti][z.look].put(x, -2 * k * rise, zz, yaw, k * CHAR * (1 + ((z.id * 37) % 11 - 5) * 0.012), o, stag + (holding && z.timer < 0.5 ? -0.3 : 0));
      if (z.burn > 0) for (let i = 0; i < 2; i++) {
        const p = (this.time * 2.2 + i * 0.5 + z.id * 0.37) % 1;
        this.air.put(Shape.Smoke, Mode.Billboard, x + Math.sin(z.id + i * 4 + this.time * 5) * 0.25 * k, (0.7 + p * 1.5) * k, zz + 0.2, (1.25 - p) * k, (1.25 - p) * k, z.id + p, lin(p < 0.45 ? '#ffc04a' : '#ff6a1e'), 0.95 - p * 0.8, true, 1.8);
      }
      if (z.buff > 0) this.pool(x, zz, 3 * k, '#ff4fd8', 0.6);
      if (holding && z.timer < 0.5) this.glow(x, 1.5, zz + 0.5, 2.6, z.def.spitter ? '#b6ff3a' : '#ff5cf0', 0.9, 1.5);
      if (night && z.y > w.camTop - 200) this.glow(x + Math.sin(yaw) * 0.4 * k, 1.58 * k, zz + 0.45 * k, 0.9 * k, z.def.looks[0].eye, 0.4);
    }
  }

  private drawCorpses() {
    for (const c of this.fx.corpses) this.drawCorpse(c);
  }
  private drawCorpse(c: Corpse) {
    const fall = Math.min(1, c.t / 0.42), e = fall * fall * (3 - 2 * fall);
    const sink = Math.max(0, c.t - 5.6) * 0.5;
    const o: Inst = { phase: c.phase + Math.min(c.t, 0.4) * 6, amp: 1.2, tint: lin(c.burnt ? '#17110f' : '#3a2320'), tintA: (c.burnt ? 0.72 : 0.3) * Math.min(1, c.t * 3) };
    const air = c.y > 0 ? c.t * c.spin : 0;
    const crawler = ZOMBIE_LIST[c.ti].id === 'crawler';
    this.z[c.ti][c.look].put(c.x, c.y + (crawler ? 0 : 0.24 * e * c.scale) - sink, c.z, c.yaw, c.scale * CHAR, o, crawler ? 0 : c.dir * LIE * e + air, crawler ? e * 2.6 : 0);
  }

  private drawSquad(w: World) {
    const run = w.scroll > 5 ? 1 : 0.15;
    w.squad.forEach((m, i) => {
      let s = this.lean.get(m);
      if (!s) this.lean.set(m, (s = { x: m.x, l: 0 }));
      s.l += (clamp((m.x - s.x) * 0.055, -0.4, 0.4) - s.l) * 0.18;
      s.x = m.x;
      const x = wx(m.x), z = wz(m.y) + m.recoil * 0.07;
      const o: Inst = { phase: m.anim * 2.6 + m.id, amp: run };
      if (m.hurt > 0) { o.tint = lin('#ff2a2a'); o.tintA = Math.min(0.75, m.hurt * 3.4); }
      const sc = CHAR * (i === 0 ? 1.08 : 1) * (m.join > 0 ? 1 + Math.sin(m.join * Math.PI) * 0.35 : 1);
      const jump = m.join > 0 ? Math.sin(m.join * Math.PI) * 0.8 : 0;
      const yaw = Math.PI - s.l * 0.9, roll = s.l * 0.45;
      this.b['s_' + m.cls].put(x, jump, z, yaw, sc, o, 0.04, roll);
      this.b['g_' + (i === 0 ? w.weapon.def.id : ALLIES[m.cls].weapon)].put(x, jump, z + m.recoil * 0.1, yaw, sc, { phase: o.phase, amp: run }, 0.04, roll);
      if (m.join > 0) { this.glow(x, 1, z, 4, '#2ec4b6', m.join, 1.4); this.ground.put(Shape.Ring, Mode.Ground, x, 0.1, z, 5 - m.join * 4, 5 - m.join * 4, 0, lin('#2ec4b6'), m.join, true, 1.5); }
      if (i === 0) this.ground.put(Shape.Ring, Mode.Ground, x, 0.07, z, 2.1, 2.1, 0, lin('#2ef0dc'), 0.95, true, 1.1);
    });
    if (w.powers.shield > 0 && w.squad.length) {
      let r = 0;
      const L = w.squad[0];
      for (const m of w.squad) r = Math.max(r, Math.hypot(m.x - L.x, m.y - L.y));
      const R = (r + 34) * S * 2, x = wx(L.x), z = wz(L.y);
      this.ground.put(Shape.Ring, Mode.Ground, x, 0.1, z, R, R, 0, lin('#7fe3ff'), 0.9, true, 1.3);
      for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + this.time * 0.9; this.air.put(Shape.Streak, Mode.Streak, x + Math.cos(a) * R * 0.46, 1.1, z + Math.sin(a) * R * 0.46, 1.3, 1, 0, lin('#4cc9f0'), 0.35 + 0.15 * Math.sin(this.time * 6 + i), true, 1, 0, -2.2, 0); }
    }
    if (w.powers.fire > 0 || w.powers.rapid > 0 || w.powers.multi > 0) {
      const L = w.squad[0];
      if (L) this.pool(wx(L.x), wz(L.y), 7, w.powers.fire > 0 ? '#ff6b1a' : w.powers.rapid > 0 ? '#ffd23f' : '#b388ff', 0.3 + 0.08 * Math.sin(this.time * 8));
    }
  }

  private drawCoins(w: World) {
    for (const c of w.coins) {
      if (c.dead) continue;
      const x = wx(c.x), z = wz(c.y), fly = c.magnet ? 0.9 : Math.max(0, 1.6 * Math.sin(Math.min(1, Math.max(0, c.t) * 2.6) * Math.PI));
      this.b.coin.put(x, 0.42 + fly, z, this.time * 4 + c.x, c.rush ? 1.3 : 1);
      if (c.rush) { this.glow(x, 1.3, z, 1.9, '#ffc93c', 0.7, 1.4); const L = w.leader; if (L && c.t > 0) this.air.put(Shape.Streak, Mode.Streak, x, 1.3, z, 0.4, 1, 0, lin('#ffd166'), 0.7, true, 1.4, (wx(L.x) - x) * -0 + (wx(L.x) - x) * 0.16, 0, (wz(L.y) - z) * 0.16); }
    }
    const L = w.leader;
    if (L && w.coinRush && w.coins.length) this.glow(wx(L.x), 1.4, wz(L.y), 7, '#ffc93c', 0.5 + Math.sin(this.time * 14) * 0.15);
  }

  private drawBullets(w: World) {
    const air = this.air;
    for (const b of w.bullets) {
      if (b.dead) continue;
      const x = wx(b.x), z = wz(b.y), c = lin(b.color);
      switch (b.kind) {
        case 'bullet': case 'pellet': case 'snipe': {
          const sp = Math.hypot(b.vx, b.vy) || 1, len = b.kind === 'snipe' ? 4.2 : b.kind === 'pellet' ? 1.1 : 1.9;
          const ax = b.vx / sp * len, az = b.vy / sp * len;
          air.put(Shape.Streak, Mode.Streak, x - ax / 2, 1.05, z - az / 2, b.kind === 'snipe' ? 0.34 : 0.3, 1, 0, c, 1, true, 2.4, ax, 0, az);
          if (b.burn > 0) this.glow(x, 1.05, z, 0.9, '#ff7b22', 0.8, 1.5);
          break;
        }
        case 'flame': {
          const k = clamp(1 - b.life / 0.6, 0, 1), s = 0.7 + k * 2.4;
          air.put(Shape.Smoke, Mode.Billboard, x, 1.05 + k * 0.5, z, s, s, b.x + k * 4, lin(k < 0.4 ? '#ffd070' : '#ff6b1a'), Math.max(0, 0.85 - k * 0.6), true, 1.8);
          break;
        }
        case 'rocket':
          this.b.rocket.put(x, 1.1, z, Math.PI, 1.3);
          this.glow(x, 1.1, z + 0.9, 1.8, '#ffb347', 1, 2);
          if (Math.random() < 0.8) this.fx.p(Shape.Smoke, x, 1.1, z + 1, 0, 0.4, 1.5, 0.6, 0.5, '#d8d4cc', { grow: 2, a: 0.5 });
          break;
        case 'grenade': {
          const k = Math.min(1, b.t / b.dur);
          this.b.ball.put(x, 0.9 * (1 - k) + Math.sin(k * Math.PI) * 4.2 + 0.2, z, 0, 0.24, { tint: lin('#6a7d4a') });
          this.ground.put(Shape.Dot, Mode.Ground, x, 0.06, z, 0.7, 0.5, 0, lin('#000000'), 0.35);
          break;
        }
      }
    }
    for (const bm of this.fx.beams) {
      const a = bm.life / 0.24, z0 = wz(bm.y0), z1 = wz(bm.y1), x = wx(bm.x), len = z1 - z0;
      air.put(Shape.Box, Mode.Streak, x, 1.05, (z0 + z1) / 2, 0.22 * a, 1, 0, lin('#eaffff'), a, true, 3, 0, 0, len);
      for (let i = 0; i < 12; i++) this.glow(x, 1.05, z0 + len * i / 12, 4.4 * a, '#7df9ff', a * 0.35);
    }
  }

  // ───────────────────────── props ─────────────────────────

  private drawProps(w: World) {
    const far = wz(w.squadY) - AHEAD, near = wz(w.camBottom) + 10;
    for (const p of w.props) {
      if (p.dead) continue;
      const z = wz(p.y), h = p.h * S / 2;
      if (z + h < far || z - h > near) continue;
      this.drawProp(p, wx(p.x), z);
    }
  }

  private drawProp(p: Prop, x: number, z: number) {
    const t = this.time, fl = p.flash > 0;
    const o: Inst = { flash: fl ? 0.4 : 0 };
    const jx = fl && !this.fx.frozen ? (Math.random() - 0.5) * 0.12 : 0, sq: [number, number, number] = fl ? [1.03, 0.96, 1.03] : [1, 1, 1];
    const B = this.b;
    switch (p.kind) {
      case 'crate': B.crate.put(x + jx, 0, z, ((p.id * 13) % 7 - 3) * 0.03, sq, o); break;
      case 'ammo': B.ammo.put(x + jx, 0, z, 0.2, sq, o); break;
      case 'mystery':
        B.mystery.put(x + jx, 0.12 + Math.sin(t * 3 + p.id) * 0.1, z, Math.sin(t * 1.4 + p.id) * 0.16, sq, o);
        this.pool(x, z, 6, '#9b7bff', 0.5 + Math.sin(t * 4) * 0.15);
        break;
      case 'barrel':
        B.barrel.put(x + jx, 0, z, p.id, sq, p.fuse > 0 ? { flash: 0.5 + Math.sin(t * 50) * 0.4 } : o);
        break;
      case 'airdrop': {
        const k = Math.max(0, p.fall / 1.6), y = k * 20;
        B.airdrop.put(x + jx, y, z, k * 0.8, sq, o);
        if (k > 0) { B.chute.put(x, y, z, k * 0.8, 1); this.ground.put(Shape.Dot, Mode.Ground, x, 0.05, z, 3 + (1 - k) * 2, 3 + (1 - k) * 2, 0, lin('#000000'), 0.45 * (1 - k * 0.6)); }
        else { this.pool(x, z, 8, '#7df9ff', 0.5 + Math.sin(t * 5) * 0.2); this.air.put(Shape.Streak, Mode.Streak, x, 7, z, 1.6, 1, 0, lin('#7df9ff'), 0.4, true, 1, 0, -14, 0); }
        break;
      }
      case 'cage':
        B['n_' + p.payload].put(x, 0.16, z, Math.sin(t * 2 + p.id) * 0.4, 0.98, { phase: t * 9 + p.id });
        B.cage.put(x + jx, 0, z, 0, sq, o);
        this.pool(x, z, 6, '#2ec4b6', 0.4);
        break;
      case 'bus': B.bus.put(x + jx, 0, z, 0, sq, o); this.pool(x, z, 11, '#2ec4b6', 0.3); break;
      case 'car': {
        const a = p.life > 0 && p.life < 1 ? p.life : 1;
        B['car' + p.variant].put(x + jx, 0, z, ((p.id * 29) % 9 - 4) * 0.025, sq, { ...o, alpha: a });
        if (p.hp < p.maxHp * 0.5 && Math.random() < 0.3) this.fx.p(Shape.Smoke, x + (Math.random() - 0.5), 1.6, z - 1.4, 0, 2.2, 0, 1, 0.9, '#4a4644', { grow: 1.8, a: 0.6 });
        if (p.hp < p.maxHp * 0.25 && Math.random() < 0.5) this.fx.p(Shape.Smoke, x + (Math.random() - 0.5), 1.1, z - 1.4, 0, 2.4, 0, 0.5, 0.9, '#ff8c42', { add: true, boost: 1.7, grow: -1 });
        break;
      }
      case 'barrier': B.barrier.put(x, 0, z, 0, sq, o); break;
      case 'fence': B.fence.put(x + jx, 0, z, 0, sq, o); break;
      case 'spikes': B.spikes.put(x, 0, z); break;
      case 'median': {
        const n = Math.max(1, Math.round(p.h * S / 4)), seg = p.h * S / n;
        for (let i = 0; i < n; i++) B.median.put(x, 0, z + p.h * S / 2 - seg * (i + 0.5), 0, [1, 1, seg / 4]);
        break;
      }
      case 'mine': {
        const on = p.fuse > 0 || Math.sin(t * 6 + p.id) > 0.5;
        B.mine.put(x, 0, z, p.id);
        if (on) { this.glow(x, 0.45, z, 1.6, '#ff3030', 0.95, 1.6); this.pool(x, z, 2.6, '#ff3030', 0.45); }
        break;
      }
      case 'fire':
        B.fire.put(x, 0, z, p.id, [p.w * S / 3.4, 1, p.h * S / 2.6]);
        this.pool(x, z, 9, '#ff6b1a', 0.6 + Math.sin(t * 13 + p.id) * 0.08);
        for (let i = 0; i < 9; i++) {
          const k = (t * 1.4 + i * 0.618) % 1, s = 1.9 * (1 - k * 0.75);
          this.air.put(Shape.Smoke, Mode.Billboard, x + Math.sin(i * 2.4) * p.w * S * 0.36, 0.3 + k * 2.4, z + Math.cos(i * 3.1) * p.h * S * 0.3, s, s, i + t, lin(k < 0.35 ? '#ffd070' : k < 0.7 ? '#ff8a2e' : '#e0401a'), 1 - k, true, 1.5);
        }
        break;
      case 'acid': {
        const a = p.life > 0 ? Math.min(1, p.life * 2) : 1, d = p.w * S * 1.5;
        this.ground.put(Shape.Splat, Mode.Ground, x, 0.045, z, d, d, p.id, lin('#8fe03a'), 0.95 * a, false, 1.1);
        this.pool(x, z, d * 1.4, '#7fff3a', 0.32 * a);
        if (Math.random() < 0.3) this.fx.p(Shape.Dot, x + (Math.random() - 0.5) * 2, 0.15, z + (Math.random() - 0.5) * 2, 0, 1.6, 0, 0.5, 0.2, '#d6ff7a', { grow: 0.2 });
        break;
      }
      default: this.drawPickup(p, x, z);
    }
  }

  private drawPickup(p: Prop, x: number, z: number) {
    const t = this.time, pop = p.t < 0.3 ? Math.sin(p.t / 0.3 * Math.PI * 0.5) * 1.15 : 1;
    const y = 1.15 + Math.sin(t * 3.4 + p.id) * 0.16 + Math.max(0, Math.sin(Math.min(1, p.t * 2.4) * Math.PI)) * 1.2, ry = t * 1.8 + p.id;
    const col = p.kind === 'p_power' ? POWERS[p.payload as PowerId].color : p.kind === 'p_medkit' ? '#ff6b6b' : p.kind === 'p_survivor' ? '#2ec4b6' : '#ffd166';
    this.pool(x, z, 5.4, col, 0.55 + Math.sin(t * 5) * 0.12);
    this.ground.put(Shape.Ring, Mode.Ground, x, 0.08, z, 2.3, 2.3, 0, lin(col), 0.9, true, 1.3);
    this.air.put(Shape.Streak, Mode.Streak, x, 2.6, z, 2, 1, 0, lin(col), 0.32, true, 1, 0, -5.2, 0);
    switch (p.kind) {
      case 'p_weapon': this.b['g_' + p.payload].put(x - Math.cos(ry) * 0.2 - Math.sin(ry) * 0.9, y - 1.6, z + Math.sin(ry) * 0.2 - Math.cos(ry) * 0.9, ry, 1.7 * pop, { amp: 0 }); break;
      case 'p_ammo': this.b.p_ammo.put(x, y, z, ry, pop); break;
      case 'p_medkit': this.b.p_medkit.put(x, y, z, ry * 0.7, pop); break;
      case 'p_power': this.b.p_power.put(x, y, z, ry, pop, { tint: lin(col), tintA: 0.85 }); this.glow(x, y, z, 3, col, 0.5); break;
      case 'p_survivor': this.b['n_' + p.payload].put(x, Math.abs(Math.sin(t * 6 + p.id)) * 0.25, z, Math.sin(t * 2) * 0.3, pop, { phase: t * 10 }); break;
    }
  }

  // ───────────────────────── enemy attacks & bosses ─────────────────────────

  private drawTelegraphs(w: World) {
    const g = this.ground;
    for (const s of w.shots) {
      if (s.strike) { if (s.t < s.dur) g.put(Shape.Target, Mode.Ground, wx(s.tx), 0.08, wz(s.ty), 5, 5, 0, lin('#ff5040'), 0.7, true); continue; }
      const k = clamp(s.t / s.dur, 0, 1), r = (s.kind === 'car' ? 54 : s.kind === 'egg' ? 26 : 32) * S * 2;
      const c = lin(s.kind === 'car' ? '#ff4632' : s.kind === 'egg' ? '#c084fc' : '#a6ff3c');
      g.put(Shape.Target, Mode.Ground, wx(s.tx), 0.09, wz(s.ty), r, r, 0, c, 0.95, true, 1.3);
      g.put(Shape.Ring, Mode.Ground, wx(s.tx), 0.1, wz(s.ty), r * k, r * k, 0, c, 0.9, true, 1.3);
    }
    const b = w.boss;
    if (b && !b.dead && b.state === 'aim') {
      const a = 0.4 + Math.abs(Math.sin(this.time * 14)) * 0.3, x = wx(b.aimX), z0 = wz(b.y), z1 = wz(w.camBottom);
      g.put(Shape.Box, Mode.GroundStreak, x, 0.07, (z0 + z1) / 2, (b.r + 6) * 2 * S, 1, 0, lin('#ff2020'), a * 0.55, true, 1, 0, 0, z1 - z0);
      for (let z = z0 + 4 + (this.time * 12) % 4; z < z1; z += 4) g.put(Shape.Chevron, Mode.Ground, x, 0.09, z, 2.6, -2.2, 0, lin('#ffd0c0'), a + 0.2, true, 1.2);
    }
    if (b && !b.dead && b.kind === 'worm' && b.state === 'hunt') {
      const x = wx(b.aimX), z = wz(w.squadY - ERUPT_AHEAD), r = ERUPT_R * 2 * S, k = clamp(b.t / 1.05, 0, 1), c = lin('#ff3a20');
      g.put(Shape.Dot, Mode.Ground, x, 0.08, z, r, r, 0, c, 0.35);
      g.put(Shape.Target, Mode.Ground, x, 0.09, z, r, r, 0, c, 0.95, true, 1.3);
      g.put(Shape.Ring, Mode.Ground, x, 0.1, z, r * k, r * k, 0, c, 0.9, true, 1.4);
    }
    if (b && !b.dead && b.lanes && (b.state === 'vines' || b.state === 'lash')) {
      const z0 = wz(b.y + b.r), z1 = wz(w.camBottom), len = z1 - z0, k = clamp(b.t / VINE_WARN, 0, 1);
      for (const i of b.lanes) {
        const x = wx(vineX(i));
        if (b.state === 'vines') {
          g.put(Shape.Box, Mode.GroundStreak, x, 0.07, (z0 + z1) / 2, (VINE_LANE - 6) * S, 1, 0, lin('#ff2a30'), 0.22 + k * 0.25, true, 1, 0, 0, len);
          for (let z = z0 + 1.5; z < z1; z += 3) g.put(Shape.Dot, Mode.Ground, x + Math.sin(z * 3) * 0.5, 0.09, z, 1.3 * k, 1.3 * k, 0, lin('#3a2a1a'), 0.7);
        } else {
          // the strike runs from the flower towards the camera, then the vines sink back
          for (let z = z0 + 1; z < z1; z += 2) {
            const up = clamp(b.t / 0.12 - (z - z0) / len * 0.6, 0, 1) * clamp((0.55 - b.t) / 0.2, 0, 1);
            if (up > 0) this.b.vine.put(x + Math.sin(z * 1.7 + i) * 0.35, 0, z, Math.sin(z + i) * 0.4, [1.25, 1.35 * up, 1.1]);
          }
        }
      }
    }
    for (const v of w.waves) {
      if (v.dead) continue;
      if (v.kind === 'shock') {
        const z = wz(v.y), l = wx(v.gap - v.gapW / 2), r = wx(v.gap + v.gapW / 2), L = wx(ROAD_L - 10), R = wx(ROAD_R + 10);
        const wall = (a: number, b: number) => {
          for (let x = a; x < b; x += 0.8) {
            const f = Math.sin(x * 7 + this.time * 22) * 0.3;
            this.air.put(Shape.Smoke, Mode.Billboard, x, 0.7 + f * 0.4, z, 2 + f, 2.2 + f, x + this.time * 3, lin('#ff7a22'), 0.85, true, 1.6);
          }
          g.put(Shape.Box, Mode.GroundStreak, (a + b) / 2, 0.08, z, 1.0, 1, 0, lin('#ffb060'), 0.9, true, 1.4, b - a, 0, 0);
        };
        wall(L, l); wall(r, R);
        g.put(Shape.Glow, Mode.Ground, (l + r) / 2, 0.08, z, (r - l) * 1.3, 6, 0, lin('#63e6be'), 0.7, true);
      } else {
        const cold = b?.kind === 'wendigo', pollen = b?.kind === 'sundew';
        const n = 72, a0 = v.gap + v.gapW, span = Math.PI * 2 - v.gapW * 2, R = v.r * S;
        for (let i = 0; i < n; i++) {
          const a = a0 + span * (i + 0.5) / n, len = R * span / n * 1.15;
          const x = wx(v.x) + Math.cos(a) * R, z = wz(v.y) + Math.sin(a) * R;
          if (Math.abs(x) > 34 || z > wz(w.camBottom) + 6) continue;
          g.put(Shape.Box, Mode.GroundStreak, x, 0.1, z, 0.7, 1, 0, lin(cold ? '#2aa8ff' : pollen ? '#ffc21e' : '#ff7ae2'), 0.95, true, 1.5, -Math.sin(a) * len, 0, Math.cos(a) * len);
          this.air.put(Shape.Streak, Mode.Streak, x, 0.9, z, Math.max(0.6, len * 1.4), 1, 0, lin(cold ? '#1e8cff' : pollen ? '#e89a10' : '#ff4fd8'), 0.5, true, 1.2, 0, -1.9, 0);
        }
      }
    }
  }

  private drawShots(w: World) {
    for (const s of w.shots) {
      if (s.t < 0 || s.dead) continue;
      const k = Math.min(1, s.t / s.dur);
      const x = wx(lerp(s.sx, s.tx, k)), z = s.strike ? wz(s.ty) : wz(lerp(s.sy, s.ty, k));
      if (s.strike) {
        const y = (1 - k) * 34;
        this.b.rocket.put(x, y + 0.8, z, 0, 2.6, undefined, Math.PI / 2);
        this.glow(x, y + 2.6, z, 3, '#ffb347', 1, 2);
        this.air.put(Shape.Streak, Mode.Streak, x, y + 5, z, 0.9, 1, 0, lin('#ffd9a0'), 0.6, true, 1.4, 0, -6, 0);
      } else if (s.kind === 'car') {
        const y = Math.sin(k * Math.PI) * 11 + (1 - k) * 4, o = this.o3;
        o.position.set(x, y, z); o.rotation.set(k * 9, k * 4, k * 2); o.scale.setScalar(1); o.updateMatrix();
        this.b.car3.putM(o.matrix);
        this.ground.put(Shape.Dot, Mode.Ground, x, 0.05, z, 4, 4, 0, lin('#000000'), 0.4);
        if (Math.random() < 0.6) this.fx.p(Shape.Smoke, x, y, z, 0, 0.5, 0, 0.6, 1.4, '#ff8c42', { add: true, boost: 1.4, grow: -1 });
      } else {
        const c = s.kind === 'egg' ? '#c084fc' : '#a6f53a', y = Math.sin(k * Math.PI) * 6 + (1 - k) * 1.8 + 0.3;
        this.b.ball.put(x, y, z, this.time * 5, s.kind === 'egg' ? [0.42, 0.55, 0.42] : 0.38 + Math.sin(this.time * 30) * 0.04, { tint: lin(c) });
        this.glow(x, y, z, 2.4, c, 0.7, 1.4);
        if (Math.random() < 0.7) this.fx.p(Shape.Dot, x, y, z, 0, 0, 0, 0.4, 0.26, c, { grav: -6, grow: -0.4 });
      }
    }
  }

  private drawBoss(w: World, dt: number) {
    const P = this.boss, b = w.boss;
    if (!P) return;
    if (!b) { P.hide(); return; }
    if (b.dead && !this.bossDead) this.bossDead = { b, t: 0 };
    let dead = 0;
    if (this.bossDead) {
      this.bossDead.t += dt;
      dead = Math.min(1, this.bossDead.t / 1.3); dead *= dead;
      if (this.bossDead.t < 1.6 && Math.random() < 0.3) {
        const R = b.r * S;
        this.fx.burst(Shape.Smoke, wx(b.x) + (Math.random() - 0.5) * R * 2, 1 + Math.random() * 4, wz(b.y) + (Math.random() - 0.5) * R * 2, 6, 4, 4, 0.7, 1.4, '#ff8c42', { add: true, boost: 1.7, drag: 3, grow: 1.5 });
      }
    }
    poseBoss(P, b, dead);
    P.draw({ flash: b.flash > 0 && !b.dead ? 0.35 : 0, alpha: b.alpha, tint: dead ? lin('#1c1210') : undefined, tintA: dead * 0.7 });
    const x = wx(b.x), z = wz(b.y);
    if (b.dead) return;
    if (b.kind === 'siren') { this.pool(x, z, 16, '#ff4fd8', 0.55 * b.alpha); this.glow(x, 4, z - 0.6, 11, '#ff4fd8', 0.32 * b.alpha); }
    if (b.kind === 'colossus') this.pool(x, z, 14, '#ff8a2a', 0.35 + Math.sin(this.time * 6) * 0.08);
    if (b.kind === 'wendigo') this.pool(x, z, 12, b.phase === 2 ? '#ff2020' : '#2f8fe0', 0.35);
    if (b.kind === 'leviathan') this.pool(x, z, 16, '#2affc8', 0.4);
    if (b.kind === 'brood') this.pool(x, z, 15, '#a050ff', 0.35);
    if (b.kind === 'butcher' && b.phase === 2) this.pool(x, z, 11, '#ff2020', 0.5);
  }

  // ───────────────────────── portraits for the UI ─────────────────────────

  portrait(kind: 'zombie' | 'unit', id: string, px: number): HTMLCanvasElement {
    const key = `${kind}:${id}`;
    let src = this.portraits.get(key);
    if (!src) this.portraits.set(key, (src = this.shoot(kind, id)));
    const c = document.createElement('canvas');
    c.width = c.height = px * 2;
    const g = c.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, px * 2, px * 2);
    return c;
  }
  private shoot(kind: 'zombie' | 'unit', id: string) {
    const N = 512, sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
    const zi = ZOMBIE_INDEX[id as ZombieType], def = ZOMBIE_LIST[zi];
    const zoomed = kind === 'unit';
    const parts = kind === 'zombie' ? [new Batch(zombieModel(def.looks[0]), 1, ZOMBIE_RIG)] : [new Batch(survivorModel(id as AllyClassId), 1, SURVIVOR_RIG), new Batch(gunModel(ALLIES[id as AllyClassId].weapon), 1, SURVIVOR_RIG)];
    for (const p of parts) { p.begin(); p.put(0, 0, 0, 0.5, 1, { phase: 0.9, amp: 0.8 }); p.end(); sc.add(p.mesh); }
    const sun = new THREE.DirectionalLight('#fff0d8', 3); sun.position.set(-2, 4, 4);
    sc.add(sun, new THREE.HemisphereLight('#cfe0ff', '#7a6a60', 1.7));
    const y = zoomed ? 1.22 : id === 'crawler' ? 0.45 : 1.0;
    cam.position.set(0, y + 0.9, zoomed ? 4.2 : 5.3); cam.lookAt(0, y, 0.1);
    const rt = new THREE.WebGLRenderTarget(N, N, { samples: 4 });
    const old = this.gl.getClearAlpha(), rim = G.uRim.value.clone();
    G.uRim.value.set('#55606e');
    this.gl.setRenderTarget(rt); this.gl.setClearAlpha(0); this.gl.clear(); this.gl.render(sc, cam);
    const buf = new Uint8Array(N * N * 4);
    this.gl.readRenderTargetPixels(rt, 0, 0, N, N, buf);
    this.gl.setRenderTarget(null); this.gl.setClearAlpha(old); G.uRim.value.copy(rim);
    rt.dispose();
    for (const p of parts) { p.mesh.geometry.dispose(); (p.mesh.material as THREE.Material).dispose(); p.mesh.dispose(); }
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d')!, im = g.createImageData(N, N);
    const enc = (v: number) => { v /= 255; return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055); };
    for (let r = 0; r < N; r++) for (let q = 0; q < N; q++) {
      const s = ((N - 1 - r) * N + q) * 4, d = (r * N + q) * 4;
      for (let i = 0; i < 3; i++) im.data[d + i] = enc(buf[s + i]);
      im.data[d + 3] = buf[s + 3];
    }
    g.putImageData(im, 0, 0);
    return c;
  }
}
void VIEW_W;
