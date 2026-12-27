# Places that break

The Terrace now has breakable stone barriers. A strong blow in the 1.5 metre cell beside a rail sends a staggered enemy out over the edge, even if the blow ran along it. A blow aimed back inland still pushes them inland. A killing blow can break the rail too. The Ash Gallery is the Crypt trial in Endless. The plain Terrace remains available.

Problem class: destructible scenery. Pattern: **the simulation decides, the picture tumbles.** What breaks is a fact in the run, and pieces cut beforehand are thrown by a physics engine that only the picture knows about.

## State

| What | Its one writer | Readers |
| --- | --- | --- |
| Which things can break, where they stand, and how much each takes | Worked out from the area, never stored | Simulation, picture |
| Which are broken (today `run.broken`, for barriers) | One module in `src/sim` | Walking, sight, the picture, the partner's game |
| How something broke: place, direction, force | An event of the run, as `smash` is now | Picture, sound |
| Where every piece is | The physics, in the picture | The picture only |

1. Pieces never touch the fight. They block nobody, hurt nobody and are never sent to a partner. Two players may see different rubble, but never a different fight.
2. What does change the fight is a rule in the simulation, with a red warning if it hurts: a pillar that falls on a crowd, a cart that blocks a gap.
3. The simulation stays deterministic and never imports the physics.
4. **Warnings show through rubble**, as the hidden hero's outline shows through a wall (`outline` in `src/render/hero.ts`). Only through rubble, not through walls. The hero, enemies and finds stay readable too.
5. There is a fixed number of moving pieces. The oldest give way first, and a piece that has come to rest costs next to nothing.
6. The engine loads in the background. The game starts without waiting for it, and something broken before it is there still breaks, more simply.
7. Pieces come from the models we have, cut by a tool according to material: stone cracks into blocks, wood splinters along its length, clay shatters. Nobody models pieces by hand.
8. Small things break from almost anything, large ones only from strong blows, charges and blasts.

## Stage 1 state model

The Terrace uses the existing split between a fixed simulation step and a picture that follows it.

- The plan owns the drops, wall shapes and ground heights. Both sides read them. The picture also reads the existing courses of stones for each length.
- During a step, only `levels.ts` changes `run.broken`. It directs knocked bodies through the existing throw and fall rules. Movement, the picture and the shared run read the result. A break reports the impact point, direction and speed in `smash` for the picture and sound.
- The picture follows the broken list even if it missed the event. Each length stands, lies broken or is rebuilding. While broken, the picture's solver alone advances the stones. Sleeping stones keep their last transforms. The 18 lengths have seven stones each. Even if every length breaks at once there are only 126 bodies, so none needs to give way. Rebuilding starts at those transforms and ends at the original joints.
- Loading Rapier can overlap play. Only a drawn scene creates a physics world. Replacing or disposing of the scene frees that world. A break before it arrives still opens the gap and leaves stones to rebuild. A new area starts with its own lengths. No stone can change a step, block a warning or travel over the wire. The two pages can draw different landings for the same gap.

## Stage 2 state model

Keep the fixed step and the picture that follows it. A swing can connect on several ticks. The swing owns its first breach, just as it owns the enemies it has hit. On the first tick that can break something, the strongest contact wins. A charge or explosion resolves on impact. The step compares force with what a thing costs and spends it along the same face. Only a direct hit takes a corner.

- The area supplies the heights, edges and positions of small things. Only `levels.ts` writes their IDs in `run.broken` and clears them between rounds. Movement reads the gap by the centre of the body. A fall clears the whole radius before walls take over again. Online snapshots carry the same IDs and swing to the other page.
- The kit reads the terrain. The picture derives loose ends from adjacent breaks. Rapier owns motion until the round rebuilds. Sound and dust follow impacts. Neither loading the engine during play nor missing an event can leave a barrier standing across a gap.
- Workshop owns the local physics settings. The picture reads them when launching pieces. Brittleness belongs to the shared simulation tuning. Neither page waits for the other to draw.

## What stage 2 built

The Ash Gallery has a twelve-length parapet above the hall, with a six metre staircase at each end. The kit raises its own paving, walls and fires. `groundBlocks` samples the same steps for the kit, the Terrace and Rapier. An arena has no exit, so the kit lays its worn path towards the fight.

A length costs 8 force. The Brittleness slider multiplies the force of every blow against it. Aidan settled on 1.5, at which an ordinary heavy swing opens three lengths. The numbers here are at 1. At 8 the struck length goes, at 24 its two neighbours can go too, and each further 16 reaches one more on either side. A heavy blow strikes the barrier with the same shape that catches enemies, so nobody has to stand there. If it also throws somebody at the barrier, its one gap is where they go. What runs along the floor breaks every length across its way. A charge has 2.4 times its speed. An explosion has 22 at its middle and half of that at its rim, and takes every length that is weaker, from above or below. A brute's fists have 16. A corner has to be struck directly. A top stone keys into the next length so the break leaves an uneven lip.

The picture throws up loose pieces near heavy blows and explosions (`stirs` in `stage.ts`). Nothing in the fight depends on it.

The drawing marks urns, candle stands and bone heaps with `u`, `c` and `b` above, capitals below. They cost 2 force and yield nothing. The same attack shapes that catch enemies and heroes catch these, and a tumbling body can smash them. They come back in the round breather. A stand lends its flame to the kit only while upright.

`render/cut.ts` cuts the models once on entry. Two courses have staggered joints, a hollow clay profile splits along its facets, oak splits along the grain and the Crypt's loose bones come apart at the ends. The Gallery holds 84 blocks, 108 shards, 44 parts of stands and 90 pieces of bone, within the existing 400 instances. The Workshop's sliders for breaking affect the next launch locally. Brittleness is the only one of them that travels with the fight.

Run `pnpm run profile gallery` to send four rams through the parapet and a shot through each object with forty enemies in play. The profile checks the piece count, floor and shader links. The delayed two-session tests cover both gaps and clutter.

## How the Terrace works

`render/barriers.ts` uses the seven blocks already in each length. The impact throws nearby blocks hardest. While Rapier loads, the existing burst and dust still play and the blocks lie at the foot of the drop.

`render/rubble.ts` gives Rapier the same boxes as the floor, walls and stairs. The stones are cuboids. Rapier steps at 120 Hz and puts them to sleep. Loose blocks test depth against scenery and leave it alone for bodies, finds and red warnings. Intact walls still write depth. When a round ends, the blocks leave Rapier and travel from their last poses to their places in the rail.

`pnpm run profile terrace` sends ten rams through all 18 lengths with 32 husks nearby. It checks that Rapier took all 126 stones and none went through the floor. Chromium disables WebAssembly with `jitless`, so that run checks the fallback. The multiplayer menu only offers dives. The Terrace test puts two online sessions in the same arena and checks that they agree on the gap.

## Stages

One at a time. **Each ends with a game that can be played and shipped as it is.** Commit, report and stop there. Do not begin the next, or prepare for it with code nothing uses yet. If usage runs short, finish the smallest part of the stage that stands on its own, commit that and say what is left.

**Read "One way for each thing" in `AGENTS.md` first, and keep to it.** This work touches walls, falling, warnings, height, dust and sound, and the game has a way for each. Where one does not fit, stop and ask before you build another. The report of each stage lists every new way it brings, or says "none".

After each, the orchestrator reviews it, runs every check, merges it and puts it on the play link. Aidan plays it before the next one starts. They found one barrier too little to judge the chaos by, so stage 1 was followed by stage 2 at once, and the physics is tuned after stage 3.

1. **Barriers that burst.** The Terrace's barriers only.
   - Show the state model before writing code.
   - Use Rapier (`@dimforge/rapier3d`). A library will pay off as later stages add more materials and larger objects. Measure download size and frame time to keep it fast.
   - Stones fly from the point of impact with the direction and force of the blow. They bounce, roll, knock into each other and off walls, and settle.
   - Fix the blows: many skills push enemies along a barrier and not through it, and a blow on three husks beside one broke nothing. A strong blow beside a barrier should reliably send somebody through.
   - Warnings show through the rubble (rule 4).
   - The barriers still build themselves again between rounds, from wherever each stone came to rest.
2. **The real look, and clutter.** In this order. Every step ends in a commit that could be shipped, so that the stage can stop after any of them.
   1. **How hard decides how much.** Today every enemy that is struck hard beside a barrier opens a fixed 4.5 metres, so one swing at three of them took out a whole side of 7.5. Aidan finds that unrealistic. Instead:
      - The force of the blow decides how wide the gap is. An ordinary strong blow opens about one body's width, a charge or a big blast a wide one.
      - One swing makes one gap, where it lands hardest. Others it caught go through that gap if they are in its way, and stop at the barrier if they are not.
      - The ends of a gap are ragged: stones are missing, hang loose or drop a moment later. No straight cut every 1.5 metres.
      - Corners hold unless something strikes them.
      - Nobody can get stuck in the narrowest gap, whatever their size.
      - Write it as one rule about force and toughness that stage 3 can use for pillars and statues, not as a rule about barriers.
   2. **Sliders on the Workshop page**, beside those that are there and saved and sent with notes the same way. Force, weight, bounce, spin and scatter belong to the picture: they never reach `src/sim` and need not be the same for a partner. Toughness, which became Brittleness, changes the fight, so it goes in `src/sim/tune.ts` with the other numbers of that kind. Aidan tunes them after stage 3.
   3. **An arena on two levels dressed as the Crypt** by `src/render/kit`, which has to learn raised ground and stairs in a way that delves can use later. The plain Terrace stays until Aidan has played this one.
   4. **The cutting tool, and three small things that break**: first urns, then candle stands, then piles of bones. Clay shatters, wood splinters along its length, stone cracks into uneven chunks, and the barriers' own stones stop being equal blocks. Almost any blow breaks them, and so does whoever is thrown or charges into them. They block nobody, hurt nobody and hold no loot. Dust and a sound for each material. They are back at the start of each round, as barriers are.
3. **Large things.** Statues, benches and a pillar that cracks, warns and falls, and hurts whoever is under it on both sides. A slider under Workshop for how much destruction there is.
4. **The Crypt's delves.** Only if Aidan likes stage 3. The kit places breakable things by theme in every map, and tests hold that no way through is ever blocked for good.
5. **The Works.** Crates, barrels, lanterns, ferns, carts, pipes that burst and trees.

## Done means

- All checks in `AGENTS.md` pass, and new rules have tests in the simulation.
- `pnpm profile` in a crowd of 40 with the most pieces moving, before and after. Aim for 60 frames a second on an M1 Pro. Say plainly that only Aidan can measure that.
- A clip of real blows in a real fight, at full speed and slowed down. Never one where the wall was broken by hand.
- An online run with two players in which both agree on what is broken.
- The report lists every new way of doing something, and what you searched for before making it.
- This page says what was built, and the player's news has an entry.

Work on a branch of its own from `feat/finds`, and never push it. Do not touch the live game, its data or the public copy.
