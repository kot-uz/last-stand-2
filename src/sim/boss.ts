import { approach, clamp, dist2, lerp } from '../core/util';
import { MEMBER_R, ROAD_L, ROAD_R, VIEW_W, World, type Boss } from './world';

/** Boss positions are expressed relative to the (stationary) camera during the fight. */
export function updateBoss(w: World, dt: number) {
  const b = w.boss;
  if (!b || b.dead) return;
  b.t += dt;
  b.flash -= dt;
  b.anim += dt;
  const top = w.camTop;
  const L = w.leader;
  const lx = L ? L.x : VIEW_W / 2;

  if (b.state === 'enter') {
    b.y = approach(b.y, top + 180, 140 * dt);
    if (b.y >= top + 179) {
      b.entered = true;
      next(b, 'idle');
    }
    return;
  }
  const hpr = b.hp / b.maxHp;
  if (b.phase === 1 && hpr < 0.5) {
    b.phase = 2;
    w.banner(`${b.name.toUpperCase()} В ЯРОСТИ`, 'Атаки ускоряются', '#ff4d4d');
    w.sound('bossroar');
    w.emit('shake', 0, 0, 10);
  }
  if (b.kind === 'colossus' && b.phase === 2 && hpr < 0.25) {
    b.phase = 3;
    w.banner('ПОСЛЕДНИЙ РЫВОК', 'Вертолёт на подходе!', '#ff4d4d');
    w.sound('bossroar');
  }
  const fast = b.phase >= 2 ? 0.7 : 1;

  switch (b.kind) {
    case 'butcher': butcher(w, b, dt, lx, top, fast); break;
    case 'brood': brood(w, b, dt, lx, top, fast); break;
    case 'siren': siren(w, b, dt, lx, top, fast); break;
    case 'colossus': colossus(w, b, dt, lx, top, fast); break;
    case 'wendigo': wendigo(w, b, dt, lx, top, fast); break;
    case 'leviathan': leviathan(w, b, dt, top, fast); break;
    case 'worm': worm(w, b, dt, lx, top, fast); break;
    case 'sundew': sundew(w, b, dt, lx, top, fast); break;
  }

  // body contact
  for (const m of [...w.squad]) {
    const rr = b.r + MEMBER_R;
    if (dist2(m.x, m.y, b.x, b.y) < rr * rr) w.hurtMember(m, b.state === 'charge' ? 45 : 25);
  }
}

function next(b: Boss, state: string) {
  b.state = state;
  b.t = 0;
}

function butcher(w: World, b: Boss, dt: number, lx: number, top: number, fast: number) {
  switch (b.state) {
    case 'idle':
      b.x = approach(b.x, lx, 90 * dt);
      b.y = top + 180 + Math.sin(b.anim * 2) * 8;
      if (b.t > 2.2 * fast) {
        b.cycle++;
        if (b.phase === 2 && b.cycle % 2 === 0) {
          for (let i = 0; i < 7; i++) w.spawnZombie('walker', 60 + i * 70, top - 30);
          w.emit('text', b.x, b.y - 60, 20, 0, '#ff4d4d', 'Подмога!');
        }
        b.aimX = clamp(lx, 60, VIEW_W - 60);
        next(b, 'aim');
        w.sound('alarm');
      }
      break;
    case 'aim':
      b.x = approach(b.x, b.aimX, 400 * dt);
      if (b.t > 0.95 * fast) { next(b, 'charge'); w.sound('bossroar'); }
      break;
    case 'charge':
      b.y += 980 * dt;
      if (w.fxRng.next() < 0.5) w.emit('dust', b.x, b.y - b.r);
      // crush zombies in the way
      for (const z of w.zombies) if (!z.dead && Math.abs(z.x - b.x) < b.r && Math.abs(z.y - b.y) < b.r) w.killZombie(z, false);
      if (b.y > top + 1080) {
        b.y = top - 120;
        b.x = clamp(lx + (w.rng.next() - 0.5) * 200, 80, VIEW_W - 80);
        next(b, 'return');
      }
      break;
    case 'return':
      b.y = approach(b.y, top + 180, 320 * dt);
      if (b.y >= top + 179) next(b, 'idle');
      break;
  }
}

function brood(w: World, b: Boss, dt: number, lx: number, top: number, fast: number) {
  b.x = VIEW_W / 2 + Math.sin(b.anim * 0.45) * 150;
  b.y = top + 150 + Math.sin(b.anim * 1.3) * 10;
  switch (b.state) {
    case 'idle':
      if (b.t > 1.8 * fast) {
        b.cycle++;
        next(b, ['birth', 'spit', 'egg', 'spit'][b.cycle % 4]);
      }
      break;
    case 'birth': {
      const n = b.phase === 2 ? 9 : 6;
      const every = 1.2 / n;
      const before = Math.floor((b.t - dt) / every), now = Math.floor(b.t / every);
      if (now > before && now <= n) {
        w.spawnZombie('crawler', b.x + (w.rng.next() - 0.5) * 60, b.y + b.r * 0.6);
        w.emit('splash', b.x, b.y + b.r * 0.6, 1);
      }
      if (b.t > 1.3) next(b, 'idle');
      break;
    }
    case 'spit':
      if (b.t > 0.5) {
        // a fan of acid with one guaranteed gap the squad can slip through
        const n = b.phase === 2 ? 6 : 5;
        const gap = 1 + Math.floor(w.rng.next() * (n - 1));
        for (let i = 0; i < n; i++) {
          if (i === gap) continue;
          const tx = clamp(lx + (i - (n - 1) / 2) * 76, 50, VIEW_W - 50);
          const dur = 1.1 + i * 0.05;
          w.shots.push({ kind: 'acid', sx: b.x, sy: b.y, tx, ty: w.squadY - 20 + (w.rng.next() - 0.5) * 70, t: 0, dur, dead: false });
        }
        w.sound('spit');
        next(b, 'idle');
      }
      break;
    case 'egg':
      if (b.t > 0.4) {
        for (let i = 0; i < 3; i++) {
          w.shots.push({ kind: 'egg', sx: b.x, sy: b.y, tx: lerp(90, VIEW_W - 90, w.rng.next()), ty: top + 380 + w.rng.next() * 160, t: 0, dur: 1.0, dead: false });
        }
        w.sound('spit');
        next(b, 'idle');
      }
      break;
  }
}

/** expanding ring with a gap aimed at a random spot on the squad line, never where the leader currently is */
function ringWave(w: World, b: Boss, lx: number, dmg: number) {
  let gx = lerp(70, VIEW_W - 70, w.rng.next());
  if (Math.abs(gx - lx) < 90) gx = lx < VIEW_W / 2 ? lx + 160 : lx - 160;
  const gap = Math.atan2(w.squadY - b.y, gx - b.x);
  w.waves.push({ kind: 'ring', x: b.x, y: b.y, r: b.r, speed: 250, gap, gapW: 0.24, dmg, hit: [], dead: false });
  w.sound('ring');
}

const SIREN_X = [120, VIEW_W / 2, VIEW_W - 120];

function siren(w: World, b: Boss, dt: number, lx: number, top: number, fast: number) {
  b.y = top + 190 + Math.sin(b.anim * 2.2) * 12;
  switch (b.state) {
    case 'idle':
      if (b.t > 1.4 * fast) {
        b.cycle++;
        next(b, ['ring', 'blink', 'ring', 'scream', 'blink'][b.cycle % 5]);
      }
      break;
    case 'blink':
      b.alpha = Math.max(0, 1 - b.t * 3);
      if (b.t > 0.35 && b.alpha === 0) {
        const opts = SIREN_X.filter(x => Math.abs(x - b.x) > 10);
        b.x = opts[Math.floor(w.rng.next() * opts.length)];
        w.emit('blink', b.x, b.y);
        next(b, 'appear');
      }
      break;
    case 'appear':
      b.alpha = Math.min(1, b.t * 3);
      if (b.alpha >= 1) next(b, 'idle');
      break;
    case 'ring': {
      const count = b.phase === 2 ? 2 : 1;
      const every = 0.75;
      const before = Math.floor((b.t - dt) / every), now = Math.floor(b.t / every);
      if (now > before && now <= count) {
        ringWave(w, b, lx, 26);
      }
      if (b.t > every * count + 0.3) next(b, 'idle');
      break;
    }
    case 'scream':
      if (b.t > 0.5) {
        w.emit('scream', b.x, b.y, 600);
        w.sound('scream');
        for (const z of w.zombies) z.buff = 4;
        for (let i = 0; i < (b.phase === 2 ? 8 : 5); i++) w.spawnZombie('runner', 60 + w.rng.next() * (VIEW_W - 120), top - 30 - i * 20);
        next(b, 'idle');
      }
      break;
  }
}

function colossus(w: World, b: Boss, dt: number, lx: number, top: number, fast: number) {
  const rage = b.phase === 3 ? 0.6 : fast;
  b.y = top + 165 + Math.sin(b.anim * 1.5) * 6;
  if (b.state !== 'slam') b.x = approach(b.x, clamp(lx, 150, VIEW_W - 150), 45 * dt);
  switch (b.state) {
    case 'idle':
      if (b.t > 1.7 * rage) {
        b.cycle++;
        next(b, ['throw', 'slam', 'throw', 'summon', 'slam'][b.cycle % 5]);
      }
      break;
    case 'throw':
      if (b.t > 0.6) {
        const n = b.phase >= 2 ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const tx = clamp(lx + (i === 0 ? 0 : (w.rng.next() < 0.5 ? -1 : 1) * 110) + (w.rng.next() - 0.5) * 30, 60, VIEW_W - 60);
          w.shots.push({ kind: 'car', sx: b.x, sy: b.y - 40, tx, ty: w.squadY - 10, t: -i * 0.25, dur: 1.35, dead: false });
        }
        w.sound('throw_big');
        next(b, 'idle');
      }
      break;
    case 'slam':
      if (b.t > 0.8) {
        const n = b.phase === 3 ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const gap = lerp(90, VIEW_W - 90, w.rng.next());
          w.waves.push({ kind: 'shock', x: 0, y: b.y + b.r - i * 140, r: 0, speed: 330, gap, gapW: 140, dmg: 28, hit: [], dead: false });
        }
        w.emit('shake', 0, 0, 14);
        w.emit('slam', b.x, b.y + b.r);
        w.sound('slam');
        next(b, 'idle');
      }
      break;
    case 'summon':
      if (b.t > 0.5) {
        w.spawnZombie('brute', 90, top - 30);
        w.spawnZombie('brute', VIEW_W - 90, top - 30);
        for (let i = 0; i < 6; i++) w.spawnZombie('walker', 80 + i * 76, top - 60);
        w.sound('bossroar');
        next(b, 'idle');
      }
      break;
  }
}

/** stands lower than the other bosses so that the antlers stay clear of the health bar */
const WENDIGO_Y = 215;

/** charges down a column (twice in a row when enraged), howls out rings and calls runner packs */
function wendigo(w: World, b: Boss, dt: number, lx: number, top: number, fast: number) {
  const aim = () => {
    b.aimX = clamp(lx, 60, VIEW_W - 60);
    next(b, 'aim');
    w.sound('alarm');
  };
  switch (b.state) {
    case 'idle':
      b.x = approach(b.x, lx, 110 * dt);
      b.y = approach(b.y, top + WENDIGO_Y + Math.sin(b.anim * 2) * 8, 90 * dt);
      if (b.t > 1.7 * fast) {
        const act = ['pack', 'aim', 'howl'][++b.cycle % 3];
        if (act === 'aim') { b.combo = b.phase === 2 ? 2 : 1; aim(); } else next(b, act);
      }
      break;
    case 'aim':
      b.x = approach(b.x, b.aimX, 420 * dt);
      if (b.t > 0.85) { next(b, 'charge'); w.sound('bossroar'); }
      break;
    case 'charge':
      b.y += 1050 * dt;
      if (w.fxRng.next() < 0.5) w.emit('dust', b.x, b.y - b.r);
      for (const z of w.zombies) if (!z.dead && Math.abs(z.x - b.x) < b.r && Math.abs(z.y - b.y) < b.r) w.killZombie(z, false);
      if (b.y > top + 1080) {
        b.y = top - 120;
        b.combo = (b.combo ?? 1) - 1;
        next(b, 'return');
      }
      break;
    case 'return':
      b.y = approach(b.y, top + WENDIGO_Y, 420 * dt);
      if (b.y >= top + WENDIGO_Y - 1) { if (b.combo) aim(); else next(b, 'idle'); }
      break;
    case 'howl': {
      const count = b.phase === 2 ? 2 : 1, every = 0.85;
      const before = Math.floor((b.t - dt) / every), now = Math.floor(b.t / every);
      if (now > before && now <= count) ringWave(w, b, lx, 28);
      if (b.t > every * count + 0.3) next(b, 'idle');
      break;
    }
    case 'pack':
      if (b.t > 0.5) {
        w.emit('scream', b.x, b.y, 600);
        w.sound('scream');
        for (let i = 0; i < (b.phase === 2 ? 9 : 6); i++) w.spawnZombie('runner', 60 + w.rng.next() * (VIEW_W - 120), top - 30 - i * 24);
        next(b, 'idle');
      }
      break;
  }
}

const LANES = 7;

/** floods the road with acid leaving a two-lane gap, slams shock waves and lays eggs */
function leviathan(w: World, b: Boss, dt: number, top: number, fast: number) {
  b.x = VIEW_W / 2 + Math.sin(b.anim * 0.4) * 90;
  b.y = top + 160 + Math.sin(b.anim * 1.4) * 8;
  switch (b.state) {
    case 'idle':
      if (b.t > 1.9 * fast) next(b, ['barrage', 'slam', 'egg', 'slam'][b.cycle++ % 4]);
      break;
    case 'barrage':
      if (b.t > 0.6) {
        const lane = (ROAD_R - ROAD_L) / LANES;
        const gap = Math.floor(w.rng.next() * (LANES - 1)), side = gap === 0 ? 1 : gap === LANES - 2 ? -1 : w.rng.next() < 0.5 ? 1 : -1;
        // the second volley moves the gap by one lane, so one lane stays clean through both
        for (let v = 0; v < (b.phase === 2 ? 2 : 1); v++) {
          const g = gap + v * side;
          for (let i = 0; i < LANES; i++) {
            if (i === g || i === g + 1) continue;
            w.shots.push({ kind: 'acid', sx: b.x, sy: b.y, tx: ROAD_L + lane * (i + 0.5), ty: w.squadY - 15 - v * 30, t: -v * 0.8, dur: 1.35, dead: false });
          }
        }
        w.sound('spit');
        next(b, 'idle');
      }
      break;
    case 'slam':
      if (b.t > 0.8) {
        for (let i = 0; i < b.phase; i++) {
          const gap = lerp(90, VIEW_W - 90, w.rng.next());
          w.waves.push({ kind: 'shock', x: 0, y: b.y + b.r - i * 210, r: 0, speed: 320, gap, gapW: 140, dmg: 28, hit: [], dead: false });
        }
        w.emit('shake', 0, 0, 14);
        w.emit('slam', b.x, b.y + b.r);
        w.sound('slam');
        next(b, 'idle');
      }
      break;
    case 'egg':
      if (b.t > 0.4) {
        for (let i = 0; i < (b.phase === 2 ? 4 : 3); i++) w.shots.push({ kind: 'egg', sx: b.x, sy: b.y, tx: lerp(90, VIEW_W - 90, w.rng.next()), ty: top + 380 + w.rng.next() * 160, t: 0, dur: 1, dead: false });
        w.sound('spit');
        next(b, 'idle');
      }
      break;
  }
}

/** radius of the worm's eruption and its distance ahead of the squad centre */
export const ERUPT_R = 80;
export const ERUPT_AHEAD = 25;

/** burrows and bursts out under the squad (twice in a row when enraged), sends shock waves and scarab swarms */
function worm(w: World, b: Boss, dt: number, lx: number, top: number, fast: number) {
  // lower than the other bosses: the raised head must stay clear of the health bar
  const home = top + 245;
  switch (b.state) {
    case 'idle':
      b.x = approach(b.x, VIEW_W / 2 + Math.sin(b.anim * 0.5) * 120, 70 * dt);
      b.y = approach(b.y, home, 90 * dt);
      if (b.t > 1.8 * fast) {
        const act = ['dive', 'slam', 'swarm'][b.cycle++ % 3];
        if (act === 'dive') { b.combo = b.phase === 2 ? 2 : 1; w.sound('bossroar'); }
        next(b, act);
      }
      break;
    case 'dive':
      if (w.fxRng.next() < 0.5) w.emit('dust', b.x, b.y);
      if (b.t > 0.6) {
        b.hidden = true;
        b.y = top - 400;
        b.aimX = clamp(lx, 70, VIEW_W - 70);
        next(b, 'hunt');
        w.sound('alarm');
      }
      break;
    case 'hunt':
      // the mark is fixed from the start, so stepping aside always works
      if (w.fxRng.next() < 0.4) w.emit('dust', b.aimX, w.squadY - ERUPT_AHEAD);
      if (b.t > 1.05) {
        b.hidden = false;
        b.x = b.aimX;
        b.y = w.squadY - ERUPT_AHEAD;
        for (const m of [...w.squad]) if (dist2(m.x, m.y, b.x, b.y) < ERUPT_R * ERUPT_R) w.hurtMember(m, 42);
        for (const z of w.zombies) if (!z.dead && dist2(z.x, z.y, b.x, b.y) < ERUPT_R * ERUPT_R) w.killZombie(z, false);
        w.emit('slam', b.x, b.y);
        w.emit('shake', 0, 0, 14);
        w.sound('slam');
        next(b, 'erupt');
      }
      break;
    case 'erupt':
      if (b.t > 1.1) {
        b.combo = (b.combo ?? 1) - 1;
        if (b.combo) next(b, 'dive');
        else { b.hidden = true; b.y = home; b.x = VIEW_W / 2; next(b, 'rise'); }
      }
      break;
    case 'rise':
      if (w.fxRng.next() < 0.5) w.emit('dust', b.x, b.y);
      if (b.t > 0.7) { b.hidden = false; next(b, 'idle'); }
      break;
    case 'slam':
      if (b.t > 0.8) {
        for (let i = 0; i < b.phase; i++) w.waves.push({ kind: 'shock', x: 0, y: b.y + b.r - i * 210, r: 0, speed: 320, gap: lerp(90, VIEW_W - 90, w.rng.next()), gapW: 140, dmg: 28, hit: [], dead: false });
        w.emit('shake', 0, 0, 14);
        w.emit('slam', b.x, b.y + b.r);
        w.sound('slam');
        next(b, 'idle');
      }
      break;
    case 'swarm':
      if (b.t > 0.5) {
        for (let i = 0; i < (b.phase === 2 ? 14 : 10); i++) w.spawnZombie('crawler', b.x + (w.rng.next() - 0.5) * 220, b.y + b.r + w.rng.next() * 50);
        w.emit('scream', b.x, b.y, 400);
        w.sound('scream');
        next(b, 'idle');
      }
      break;
  }
}

const VINE_LANES = 6;
export const VINE_LANE = (ROAD_R - ROAD_L) / VINE_LANES;
export const vineX = (i: number) => ROAD_L + VINE_LANE * (i + 0.5);
/** seconds between the lane marks and the strike */
export const VINE_WARN = 1.1;

/** whips vines along marked lanes (twice in a row when enraged), spreads pollen rings and drops pods with crawlers */
function sundew(w: World, b: Boss, dt: number, lx: number, top: number, fast: number) {
  b.x = VIEW_W / 2 + Math.sin(b.anim * 0.35) * 60;
  b.y = approach(b.y, top + 215, 90 * dt);
  // two neighbouring lanes stay clean; the gap never repeats and moves at most two lanes, so it can be reached in time
  const mark = (prev?: number) => {
    const all = Array.from({ length: VINE_LANES - 1 }, (_, i) => i);
    const gap = w.rng.pick(prev === undefined ? all : all.filter(i => i !== prev && Math.abs(i - prev) <= 2));
    b.gap = gap;
    b.lanes = Array.from({ length: VINE_LANES }, (_, i) => i).filter(i => i !== gap && i !== gap + 1);
    next(b, 'vines');
    w.sound('alarm');
  };
  switch (b.state) {
    case 'idle':
      if (b.t > 1.7 * fast) {
        // vines alternate with the other attacks
        const act = ['vines', 'pollen', 'vines', 'pods'][b.cycle++ % 4];
        if (act === 'vines') { b.combo = b.phase === 2 ? 2 : 1; mark(); } else next(b, act);
      }
      break;
    case 'vines':
      if (b.t > VINE_WARN) {
        for (const m of [...w.squad]) if (b.lanes!.some(i => Math.abs(vineX(i) - m.x) < VINE_LANE / 2 - 3)) w.hurtMember(m, 40);
        for (const i of b.lanes!) for (let k = 0; k < 4; k++) w.emit('dust', vineX(i), w.squadY + 60 - k * 130);
        w.emit('shake', 0, 0, 10);
        w.sound('slam');
        next(b, 'lash');
      }
      break;
    case 'lash':
      if (b.t > 0.55) {
        b.combo = (b.combo ?? 1) - 1;
        if (b.combo) mark(b.gap); else next(b, 'idle');
      }
      break;
    case 'pollen': {
      const count = b.phase === 2 ? 2 : 1, every = 0.85;
      const before = Math.floor((b.t - dt) / every), now = Math.floor(b.t / every);
      if (now > before && now <= count) ringWave(w, b, lx, 28);
      if (b.t > every * count + 0.3) next(b, 'idle');
      break;
    }
    case 'pods':
      if (b.t > 0.4) {
        for (let i = 0; i < (b.phase === 2 ? 5 : 4); i++) w.shots.push({ kind: 'egg', sx: b.x, sy: b.y, tx: lerp(90, VIEW_W - 90, w.rng.next()), ty: top + 400 + w.rng.next() * 150, t: 0, dur: 1, dead: false });
        w.sound('spit');
        next(b, 'idle');
      }
      break;
  }
}
