# Last Stand 3D

A 3D remake of Last Stand: lead a squad of survivors down a road full of zombies, free allies, pick up weapons and beat eight bosses. The rules and the first four chapters come from the original game; the picture and chapters 5-8 (Frozen Pass, Port Hope, Dead Sands, Green Hell) are new.

Everything is generated in code - there are no model, texture or sound files.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
npm run preview  # serve the build
```

## Controls

- Touch: drag anywhere left or right
- Mouse: move the cursor, no button needed
- Keyboard: A / D or arrow keys, Esc to pause

## Checks

```bash
npm run typecheck
npm run simtest                                   # a bot plays the whole campaign
npx tsx tools/balance.ts runs=8 levels=2-4,4-4    # win rate per level
```

## Structure

- `src/sim`, `src/config`, `src/core`, `src/meta` - game logic from the original, no DOM or rendering code in the simulation
- `src/render` - the Three.js layer: instanced models, effects, biomes, camera
- `src/ui` - menus and HUD
- `docs/PLAN.md` - development plan, `docs/GDD.md` - original design document

## Graphics settings

Quality adapts to the frame rate automatically. The "Высокая графика" switch in the pause menu forces the light mode when turned off.
