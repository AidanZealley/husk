# Husk: plan

Status: approved 2026-12-23. Started from a look-development prototype, which is the first commit.

## The game

You dive through ruins built around dead machine-gods, killing what still worships them and wearing what they leave behind. There are no classes: your gear is your build.

- **Combat:** Hades' dodge and readable attacks, Diablo's crowds and impact. Relaxed to fair difficulty. Move, attack combo, gun, dash, two gear-given skills.
- **Mix of enemies:** weak swarms to carve through, plus a few dangerous ones worth dodging.
- **Floor:** 3 to 5 minutes, generated. A boss every few floors. A 10-minute session always makes progress.

## Settled by playtesting

- WASD is the main control scheme. Click to move stays as an option.
- Dashing moves you out of danger but never makes you untouchable.
- Combat should feel weighty: anticipation, a clear moment of impact, follow-through. Animation and effects together. Hades and Diablo are the references.
- The gun starts weak on purpose. Better guns come from gear.
- 13 waves without dying was too easy (build b6f0cad). Aim for relaxed to fair, with real danger by about wave 8.
- Take colour and theme from the concept art, not exact shapes. The favourites are Cinder, Reliquary, Verdant and the first weapon sheets, plus Null's matte black and violet. Wisp, Prism and the chrome weapons went too far.
- Weapons come in classes that move differently: blade, hammer and polearm, and sidearm, rifle and launcher. Each class's animation is refined over time.

## Gear

- Slots: weapon, gun, helm, chest, cloak, relic. All are visible on the hero.
- Items roll random properties. Sets give bonuses at 2 and 4 pieces. Legendaries change how a move works.
- **Looks are separate from stats.** Once you own an item you can wear its look over anything, so the best build never has to be ugly.
- A codex shows silhouettes of rare items and what drops them. Duplicates turn into a currency that rerolls properties, which keeps the grind bounded.

## Death and saving

- Loot is yours the moment you pick it up. Death ends the dive and never takes gear.
- One automatic save, no manual saves. Closing the tab resumes at the start of the current room.
- Each room's layout, enemies and drops come from a stored seed, so reloading gives the same rolls. Save scumming gains nothing and needs no policing.
- Danger comes from the dive itself: a streak improves loot the deeper you go, and dying ends the streak.

## Shape

Problem class: a fixed-step game simulation. Pattern: **a deterministic simulation that takes inputs and emits events, with views that only read it.** Bots can then play full runs without graphics, and any bug replays from a seed plus its inputs.

| State | Only writer | Readers |
| --- | --- | --- |
| Run (room, hero, enemies, projectiles, drops, random stream) | `sim.step(run, input)` | Renderer, sound, interface, bots |
| Profile (owned items, equipped items, looks, codex, checkpoint) | `profile.apply(event)` | Sim at room start or on equip, interface |
| Loadout (weapon and gun class in use) | `step`, taken from the input when the hero is free | Hero's swings and shots, renderer |
| Look (theme worn in each slot) | Armoury, later Profile | Renderer only |
| Input for this step | Input module: keyboard and mouse, or controller | Sim |
| Saved copy in browser storage | Save module, a snapshot of Profile | Loaded once at start |
| Content (items, enemies, rooms) | Files in the repo | Everything |
| Settings (controls, pixels, volume, tuning) | Options panel | Sim, renderer, sound |

Must always hold:

1. Same seed and same inputs give the same run.
2. The simulation never imports rendering, sound or browser code.
3. A pickup or room clear is one Profile event, saved as one write, so an item can never be half-owned or duplicated.
4. Game state is one explicit value: `title`, `hub`, `diving`, `dead`. Not a set of flags.
5. Only one tab may play a save at a time, enforced with the browser's Web Locks.

Stack: TypeScript, Three.js, Vite. No game engine and no physics library, since circles and room edges are enough.

## Always-on build

- `main` is always playable. `pnpm release` runs every check, then moves the live link to the new build in one step. A failed check leaves the old build live.
- Checks: types, simulation tests, a batch of bot runs in each arena, and one browser test with screenshots.
- The title screen shows the build and what's new. The options panel has a notes box that saves feedback with the seed and slider values.

## Splitting the work

One thread per job, in its own worktree, closed when the job is done. What must outlive a thread goes in this repo: decisions and direction here, working rules in AGENTS.md, player-visible changes in `news.ts`. At most three threads at once, because the VM is shared.

## Order

1. **One fun room.** Three enemies that fight back, one weapon, gun, dash, sound, live tuning sliders. *Played 2026-12-23 and enjoyed. Runs at 120 fps on the MacBook. Now widening it: gear models, weapon classes and more enemies.*
2. **Gear loop.** Drops, slots, looks, saving, codex.
3. **Generated floors** and the first biome, with one boss.
4. **Depth.** Modifiers, sets, legendaries, more biomes.

Step 1 has to feel good to Aidan before step 2 starts.
