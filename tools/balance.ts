/** Win rate per level with the taller 3D view. Usage: npx tsx tools/balance.ts [viewH=960] [runs=6] [levels=4-4,1-4] */
import { LEVELS } from '../src/config/levels';
import { modifiersFrom, UPGRADES } from '../src/config/upgrades';
import { botControl } from '../src/sim/bot';
import { step } from '../src/sim/step';
import { World } from '../src/sim/world';

declare const process: { argv: string[] };
const args: Record<string, string> = Object.fromEntries(process.argv.slice(2).map((a: string) => a.split('=')));
const viewH = args.viewH ? Number(args.viewH) : 0, runs = Number(args.runs ?? 6), only = args.levels?.split(',');
for (const level of LEVELS) {
  if (only && !only.includes(level.id)) continue;
  // upgrades roughly matching the campaign progress
  const mods = modifiersFrom(Object.fromEntries(UPGRADES.map(u => [u.id, Math.min(u.max, Math.floor(level.index / 2.5))])));
  const squad = level.allies.concat(level.allies).slice(0, Math.min(8, 1 + Math.floor(level.index / 2))).map(cls => ({ cls, rank: Math.min(2, level.index >> 2) }));
  let wins = 0, lost = 0;
  for (let i = 0; i < runs; i++) {
    const w = new World({ ...level, seed: level.seed + i * 977 }, mods, squad);
    w.viewH = viewH || (level.boss ? 960 : 1150);
    for (let n = 0; n < 60 * 400 && (w.state === 'playing' || w.endT < 0.5); n++) { botControl(w, 0.85); step(w); w.fx.length = w.sfx.length = w.banners.length = 0; }
    if (w.state === 'won') wins++;
    lost += w.stats.lost;
  }
  console.log(`${level.id} wins ${wins}/${runs} avg losses ${(lost / runs).toFixed(1)}`);
}
