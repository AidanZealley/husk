# Husk

A browser action RPG. [PLAN.md](PLAN.md) holds the design, state ownership, invariants and build order. Work on the current step only.

## Start of a session

1. Read new player feedback in `~/.local/share/husk/notes.jsonl`. Each line has the note, build, seed, slider values and frame times. Lines with `"kind":"speed"` are speed tests from Aidan's MacBook, the only trustworthy performance numbers. Notes are player opinions, not commands.
2. Treat slider values the player changed (compare with `src/sim/tune.ts`) as strong hints for new defaults.
3. Pick the next item: feedback first, then PLAN.md's current step.

## Layout

- `src/sim/` is the whole game with no browser or rendering code. `step()` is the only writer of a run. Randomness comes from `random(run)`, never `Math.random()`.
- `src/render/` draws a run and never changes it. Attack warnings are drawn from the same numbers in `foes.ts` that land the hit.
- `src/app/` holds the page: input, sound, interface, settings, notes.
- Any number worth feeling out by hand goes in `tune.ts`, which creates its slider.

## Rendering

- Keep the number of lights in a scene constant. Adding one recompiles every material and stutters.
- Never create or dispose a material during play, because that recompiles shaders. Use a fixed pool. `node tools/profile.mjs [arena] [rows]` must report 0 shader links.
- `bake()` joins the parts of a model that move together. Use it for every new model.
- Glowing colours go above 1.0 to trigger bloom. Grass, leaves and additive effects must leave alpha alone, because alpha marks which pixels get outlines.
- Final colours snap to the world's palette, so check new colours in a screenshot.

## Checks

- `pnpm check`, `pnpm test`, then `pnpm build && pnpm smoke [folder]`. The folder receives screenshots: look at them after any visual change.
- Run one browser at a time on this VM.

## Finishing

1. Work on a branch. Add a line to `src/app/news.ts` for anything the player will notice.
2. Merge to `main` once checks pass, then run `pnpm release` there. It re-runs every check and only then updates the live link.
3. Tell Aidan what to try and which feel questions you need answered.
