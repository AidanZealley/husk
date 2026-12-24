# Husk

A browser action RPG. [PLAN.md](PLAN.md) holds the design, state ownership, invariants and build order. Work on the current step only.

## Start of a session

1. Read new player feedback in `~/.local/share/husk/notes.jsonl`. Each line has the note, build, seed, slider values and frame times. Lines with `"kind":"speed"` are speed tests from Aidan's MacBook, the only trustworthy performance numbers. Their `arithmetic` value is a fixed calculation: in Chromium on this VM it takes about 11 ms normally, 26 ms without the optimising compilers and 37 ms with `--jitless`. Lines with `"kind":"gear"` come from the gear gallery: a `set`, a `reaction` (love, fine or drop) and sometimes `text`. They carry a `level` of temper from 1 to 5, or `temper` from 0 to 9 in older ones. The last reaction to a set is the one that counts. Notes are player opinions, not commands.
2. Treat slider values the player changed (compare with `src/sim/tune.ts`) as strong hints for new defaults.
3. Do the job this thread was opened for. Without one, take feedback first, then PLAN.md's current step.

## Layout

- `src/sim/` is the whole game with no browser or rendering code. `step()` is the only writer of a run. `step.ts` has the hero and shots, `horde.ts` how enemies think and arrive, `foes.ts` their numbers (ask `specOf(foe)`, because an elite's differ from its kind's), and `harm.ts` everything that takes health. Randomness comes from `random(run)`, never `Math.random()`.
- A run has a list of `heroes`, and `step(run, inputs, tune)` takes one input for each. Nothing in `src/sim/` may ask how many there are or which is the player: that is `ME` in `main.ts`. `partner.ts` is the bot that fights beside them, and only gives inputs. A hit pause belongs to a body (`held`), never to the run. The model, and what a network would trip over, is in `docs/partner.md`.
- Every place is an `Area` (`src/sim/area.ts`): walls, groups of enemies, exits, finds. The endless arenas, the rooms and the open zone are all areas, and `moveGroups` in `horde.ts` is the only thing that wakes a group or sends its waves. `places.ts` draws the rooms and the zone as text, one character to a 1.5 m cell, so change a layout there and nowhere else. `dive.ts` strings areas together: each area is a run of its own, and only what `Dive` holds carries over. `dungeon.ts` is the one table of challenge dungeons: who is in each room and what the prize can be.
- `dive.where` says where the hero is, and `kept` in it how a place was left. `enter` makes the run again from that, both for coming back up and for opening the page, so anything new that must survive either goes in `Kept`. The model is in `docs/first-dive.md`.
- The Doorkeeper is an ordinary `Foe` whose attack is part of its `action`, so ask `specOf(foe)` as for anyone. `boss.ts` is how it chooses, `BOSS` and `ATTACKS` in `foes.ts` its numbers, and `src/render/boss/` how it looks. `after` on a group keeps it asleep until another group is beaten. The state model is in `docs/doorkeeper.md`. `/?boss` starts every dive in front of it and saves nothing.
- `stuck` is what whoever is caught by their own blow is in: a wedged door, or a ram in a wall. They are helpless and take `STUCK_HARM` times the harm.
- `space.ts` answers what walls block: moving, seeing and finding a way round. Low walls block feet and shots exactly as tall ones do.
- `src/render/` draws a run and never changes it. Attack warnings are drawn from the same numbers in `foes.ts` that land the hit. They are red (`DANGER`) in every world, so nothing else on the floor or around the hero may glow red.
- `src/render/grey.ts` draws any drawn area in plain grey. It refills fixed meshes when the area changes, so walking through a door compiles nothing. A wall is drawn low wherever a tall one would hide floor from the camera. `src/app/signs.ts` labels doors and finds.
- `src/render/kit/` dresses any drawn area as the Crypt, by rules from the drawing. Its README says what owns what. The zone and the dungeon's rooms share it, so going between them compiles nothing. Nothing is placed by coordinates: change a drawing and it comes out dressed. `kinds.ts` says what makes an ossuary or a chapel, and an `Area` may ask for one with `kind`. Every piece goes through `put`, which stops it hiding floor.
- `src/app/` holds the page: input, sound, interface, settings, notes.
- `src/profile/` is what the player owns. `apply()` in `profile.ts` is its only writer, `items.ts` has every item and the one table of what gear is worth, and neither imports browser or Three.js code, so tests run them in Node. `src/app/save.ts` stores it. The rules are in PLAN.md under "Profile and saving". A change to what is stored needs a new `VERSION` there and a way to read the old one.
- Finds: `src/sim/loot.ts` says what each kind of place can hold, `places.ts` where and after which fight, and `findsOf` in `dive.ts` deals them from the seed. `src/sim/finds.ts` alone moves them, and `src/render/finds.ts` draws them in every world. In the page every profile event goes through `record` in `main.ts`.
- Ore and cores are finds with a number, `n`, and never go in the bag. `src/sim/spoils.ts` says what a beaten camp leaves, `dungeon.ts` what a dungeon pays, and `items.ts` what each temper costs. In `run.finds` an area's own finds come first and these after them.
- The camp (`src/sim/camp.ts`) is one more area, with nobody to fight and one way out. Being home means `profile.dive` is null, and only then does `apply` temper or sell. `src/profile/trade.ts` works out the trader's offers and prices, `src/app/trade.ts` is their screen, and the smith is the bag opened on something to temper. `src/render/camp.ts` draws the people. The model is in `docs/camps.md`.
- The bag (`src/app/bag.ts`) holds only what is being looked at. `portrait.ts` shows the hero behind it through the game's own `Stage` and `Pipeline`, so gear there looks exactly as it does in play. `/?everything=1` to `5` owns everything at that temper and saves nothing, for judging sets.
- `signs.ts` also holds the sign of a way down, whose button can be held. `src/render/pit.ts` draws the entrance, and the pipeline shows everything in a world's `unmirrored` list again after each frame, so something that hides itself has to sit inside a group there.
- Icons are pictures of the models. Run `pnpm icons` after adding an item or changing its model. A test fails if one is missing.
- The gear gallery (`gear.html`, `src/app/gallery.ts`) is a page of its own for looking through sets on a phone. It lists whatever is in `src/render/gear/catalogue.ts`, so a new set needs no change there, and `gear.html#cinder` opens on one. `src/app/showcase.ts` is its hero, who runs and fights through the real `step()`. `page.ts` and `base.css` hold what it shares with the game.
- `src/app/pad.ts` reads the controller and turns it into the same `Input` as the keys. `Controls.device` is whatever was touched last, and only that is listened to. `menu.ts` works any panel by moving the browser's focus, so new buttons, sliders and lists need nothing extra.
- Sound plays the simulation's events plus the `Moment`s `crowd.ts` reports (footsteps, debris landing, a brute erupting), so what enemies' bodies do is heard when it is seen.
- `src/app/combat/` is how combat sounds. `index.ts` plays it: how much at once, what gives way, a crowd as one blow, the drone dipping, and the one echo everything shares. It plays any `Style` (`style.ts`), which says what an event sounds like and brings the sounds.
- **Layered** (`combat/layered/`) is the default, made of recordings. `table.ts` holds all of it: `ARMS` is what each weapon adds, `MATERIALS` what each material adds, and `MADE_OF` the one material of each enemy. They never refer to each other, so a new weapon or enemy is one line. A miss is a weapon's air alone, a hit adds its edge, its weight and the material, a block swaps the material for the shield, and a kill adds what is left of the enemy. What a weapon or event has no line for falls back to `sound.ts`.
- The recordings are takes on one mp3, the tape. `pnpm tape <ffmpeg>` makes it from `tools/tape-recipes.mjs`. Every source must be CC0 and listed in `layered/SOURCES.md`, because the repo is public. Browsers leave different amounts of silence at the start of an mp3, so the tape opens with a click and everything is measured from there.
- `echoOf` in `style.ts` says which places are open and which are deep. Never put echo in a recording.
- The older directions (`thick.ts`, `crunch.ts`, `huge.ts`, with `cues.ts`, `layers.ts` and `synth.ts`) are made by code and only there to compare. Once Aidan settles on Layered, delete those six files, the setting, and the combat cases in `sound.ts` that Layered covers.
- Any number worth feeling out by hand goes in `tune.ts`, which creates its slider.

## Rendering

- Keep the number of lights in a scene constant. Adding one recompiles every material and stutters.
- Never create or dispose a material during play, because that recompiles shaders. Use a fixed pool. Never hide a light: that changes the light count and recompiles every lit material. `pnpm run profile all jitless` must report 0 shader links.
- Aidan's MacBook runs scripts about eight times slower than this VM, as if the JavaScript optimiser were off (suspected, not proven). `pnpm run profile all jitless top` reproduces that and lists where the time goes. Judge every rendering change by it.
- Draw only while the window has focus (`away` in `main.ts`). Measured on the MacBook, any page that draws every frame, however little, keeps its graphics chip and window system busy enough to make typing in other apps lag. Turning passes off or halving the canvas barely helped. Fewer frames did.
- Every scene object costs script time in each pass it is drawn in. Build a jointed model from groups and `part()`, then `lift()` and `skin()` it into one mesh, as the hero does.
- Glowing colours go above 1.0 to trigger bloom. Grass, leaves and additive effects must leave alpha alone, because alpha marks which pixels get outlines.
- `sight.ts` draws where a controller aims: a lance for guns, the same lance bent into an arc for mortars. The landing spot comes from `landing()` in `step.ts`, which drops the shell too.
- What must read first is the hero and attack warnings, then living enemies, then deaths. Judge effects from several busy fights in all three worlds, not from one enemy alone. Death effects ask `Stage.room()` how big they may be.
- Final colours snap to the world's palette, so check new colours in a screenshot.

## Gear

- `catalogue.ts` lists every set, built or not: name, path, tier, idea, and the weapon and gun that suit it, if any. The bag and the gallery read it. Neither it nor `look.ts` may import Three.js, because the profile reads both. `MODELS` in `index.ts` lists what is built.
- **Weapons and guns are apart from armour**, in `src/render/arms/`. `catalogue.ts` there is plain data: each one's name and class. `swords.ts` and `guns.ts` hold the models, and `earlier.ts` those from before the house style. Any goes with any set.
- **Arms** say which weapon and which gun the hero carries. The simulation only ever hears their classes, the **loadout**, which `classesOf(arms)` works out. A **look** is the set worn in each slot, and is only drawn. `outfit(id)` gives a set's look and the arms that suit it.
- Weapons are built along +Z from the hand, with the edge facing down (-Y) and the point at about 1.9, or 2.15 for a heavy sword. A gun starts at the fist. Each must be told apart by outline alone at play size. `pnpm gear <folder> crypt arms` draws them alone, in hand and in play.
- **The house style is blocky**: big plates with a few flat sides, one big feature and one accent colour for each set, and no fine lines. `src/render/gear/README.md` has the rules.
- Armour is five pieces (helm, chest, gloves, legs, boots) and a cloak, each from any set. `dress` in `index.ts` alone puts on the arming suit under them. A set without gloves is from before the split: its chest covers everything below the neck.
- Each set is one file in `src/render/gear/`, built onto the hero's fixed joints from the shapes in `kit.ts`. Changing gear swaps one geometry and some colours, so it never compiles a shader.
- **Temper** is a level from 1 to 5 (`Look.level`), one number for the whole hero, and looks the same on every set. The table in `temper.ts` is the only place that says what a level looks like. `finish.ts` (surfaces), `pipeline.ts` (light spilling past the outline) and `shine.ts` (stars, smoke, sparks, the pool of light) read their numbers from it and never ask which level it is. It only sets uniforms, so it never compiles a shader. Judge it with `temper` and `moving`, and at 5 with a warning under the hero in `fights`.
- Sparks, smoke and stars come from places on the hero's joints (`shine.ts`), never from a set's shapes.
- Each set's `colors.aura` is the light it gives off from level 4. The glow, sparks and smoke read it. Seams keep `glow`. How to choose one is in `docs/gear-ladder.md`.
- Every paint in `kit.ts` names a **finish**: what it is made of, and so how it answers light. A set overrides them with `finish`. Mark rims and seams with `edge`, because that is what burns from level 4, and never whole plates.
- Parts that move by themselves hang from `move(parent, drive)`, of which a hero has `MOVERS`. `loose()` leaves a part behind as the hero runs.
- Bulk grows with tier, through `body`. Judge it with `lineup`. Leave the space outside the shoulder blades for wings.
- The hero's proportions are one setting, `build`, in heads tall. `frame.ts` turns it into a skeleton and stretches every set to fit, so a set never asks for it. It is only drawn: reach, timing and collision don't know about it.
- `vite build --mode preview` offers only the sets cut for the new body (`offered` in `catalogue.ts`), starting in Leather at 540 rows.
- Bellows, Stormglass and Paradox are drafts. The hero is moving to realistic proportions and sculpted armour, so do not copy their shapes.
- Staffs work but are not offered (`armsOffered`) until there are spells. `step.ts` marks where right click will cast.
- A cloak is a `Cut`: a few numbers for how it hangs, and `weave`, which says what is at each point of the cloth. It hangs from bones in the hero's own mesh (`cape.ts`), and no row may rise above the one it hangs from.
- The pipeline gives the hero a lit edge and a dark outline by the 2 their material writes to alpha, and draws only them with the neutral colours in `WORN`. So a piece never has to solve standing out by itself. The edge colour (`rim` in `worlds.ts`) must differ from that world's enemies as well as its floor.
- Take colour and theme from the concept art in `docs/gear-concepts/`, not exact shapes. The hero is about forty pixels tall, so silhouette and a few bright marks matter more than detail.
- `pnpm gear <folder> [arena|all] [sets,temper,moving,lineup,mixed,cloaks,fights] [set ids]` draws contact sheets, close up and at play size. Judge gear by them in all three arenas, and by `fights` last: a look that is clear alone can vanish in a crowd. An id can carry a temper there, as in `paradox+5`. Put a level 5 id first to see its smoke, because the fight is played in the first one.

## Animation

- The hero is solved from a small set of pose values that ease toward targets (`hero.ts`). The blade leads and the arms follow it by inverse kinematics.
- Each enemy has one file in `src/render/foes/` with its model, key poses and traits. `kit.ts` there has the shared limbs and helpers, and `moves.ts` blends poses and takes the shock of hits. To add an enemy: numbers in `src/sim/foes.ts`, a place in an arena's `roster`, a file there, and its sounds. Add `head`, the part an elite's crown floats above. `stand` and `hang` say where each world's outfit (`dress.ts`) goes on it. Blows that break a shield are listed in `harm.ts`. Attack tracks end the wind-up and start the follow-through at the instant the hit lands, so timing always matches the simulation.
- `crowd.ts` draws all enemies, living and dead. `puppets.ts` draws every body of one kind in a single call, with its joints rewritten every frame, so there is nothing to pool or recycle and more enemies cost no more draw calls.
- How a weapon class fights, including its timing, is in `src/sim/weapons.ts`. How the hero stands, runs and swings with it is in `swings.ts`, as key poses placed on beats (0 press, 1 first instant that hurts, 2 last, 3 end). Change timing in the simulation and the animation follows. A new move is a list of keys there, never a special case in `hero.ts`.
- On trial until Aidan picks: `src/render/motions.ts` has two whole ways for the hero to rest, run and cut with the everyday sword, chosen by "Motion" in the options and by `motion=a` in `profile`. `pnpm motion <folder> film` and `sheet` show them beside the one there is, `rest` shows how B rests from eight sides, and `heavy` the same and more for its heavy sword. `git grep -n "motionOf\|MotionWay\|oldRun\|motion="` finds all there is to remove. With either of them on:
  - `stride.ts` owns the feet, where the hero is in a stride and how far a change of speed throws the body. A foot is either planted, a fixed place in the world, or on its way to the next one, so it cannot slide. How far the hero has come drives the run, never a clock. What the body does over a stride is a table of numbers in `strides.ts`.
  - `carry` in a stance has to be close to how the weapon is held at rest, so that setting off never turns it over in the hand. `test/motion.test.ts` checks that, the feet, and that the point stays off the floor, by playing the real simulation through the real pose code with nothing drawn.
  - Set B is read from Quaternius's Universal Animation Library [1](https://opengameart.org/content/universal-animation-library) and [2](https://opengameart.org/content/universal-animation-library-2), both CC0 1.0. `tools/clip.mjs` turns a clip into numbers. No clip is in the repo or the game.
  - B rests in the first library's plain `Idle_Loop`, which Aidan picked over its sword idle: that one is a crouch, and from this camera a crouch hides the legs. How far down the blade points (`LOWS`, "Sword at rest" in the options) is still on trial. 35° is the most there is room for, because the sword is as long as the hero is tall.
- A gun's fighting numbers are in `GUNS` in the same file. Every gun is held in one hand and shares the pose `AIM` in `swings.ts`. Only its `RECOIL` differs. When the left hand goes to the weapon, the gun hangs at the hip.
- Heavy weapons should be in contact at beat 1, because hit-stop holds that frame.

## Checks

- `pnpm check`, `pnpm test`, then `pnpm build && pnpm smoke [folder]`. The folder receives screenshots: look at them after any visual change.
- `pnpm poses <folder> [arena|all] [hero|moves|hits|kills] [set] [heads]` films moves frame by frame into one sheet per arena. It also takes single names such as `brute-attack,heavy/swing1`, or everything one enemy or class does, such as `ram` or `heavy`, listed at the top of the file. It reports a left hand that comes off its weapon. Use it to judge any animation change.
- `pnpm balance [runs] [weapon/gun ...]` compares classes with bots in about ten seconds. No class should be simply better.
- `pnpm pace [runs] [rooms|zone] [careless|middling|careful]` has bots play whole dives and reports time, falls and where they happen. Aidan takes about twice as long as a bot. Bots do not measure fun.
- `pnpm pace dungeon` has them play as far as the way down and then all three grades from there. Judge a change to `dungeon.ts` by it, and look at `pnpm dungeon <folder>` (after a build), which draws one from its entrance to coming back up.
- `pnpm pace boss` has bots of every sort fight the Doorkeeper and says how long it takes, how often they are hit and by what. `pnpm doorkeeper <folder>` films one fight and lays out each attack from warning to opening. It needs no build.
- `pnpm income [players] [bot]` has bots play 20 dives each and spend what they bring, in under a minute. Judge any change to costs, prices or what camps leave by it.
- `pnpm pace partner` plays dives for two, and `pnpm pace alone` fells the player in big crowds and beside lone elites, and compares a partner who fights to save them with one who only stays alive.
- `pnpm plans <folder>` draws the rooms and the zone from above. Look at it after changing a layout.
- `pnpm tour <folder> [column,row ...]` stands the hero in cells of the zone and takes a picture of each, or of a dungeon room with `area=low-2`. `above [plan]` draws a whole plan at once, also one nobody drew, such as `mirrored` or `invented2`. `sheet` and `film` make the overview and the video.
- A way one cell wide is too narrow for a brute, and it will stick there. Leave two.
- `pnpm saves` checks saving with two real tabs in about five seconds. It needs a build. Release runs it too.
- `pnpm sounds table`, `crowd`, `layers` or `fight <folder> [ffmpeg]` renders the game's own sound code to files and measures it, because nobody can listen here. The numbers show clipping, buried warnings and where the weight is. They do not show whether it sounds good. `layers` has every weapon on every material: look for energy bunched in 250 to 1200 Hz, which sounds like wood, and for weight that a small speaker loses.
- `smoke`, `sounds`, `saves`, `profile`, `icons`, `poses`, `motion`, `tour`, `gear`, `plans`, `dungeon`, `doorkeeper` and `release` wait for each other through locks, so threads can run them safely. Run them through pnpm.

## Finishing

1. Work on a branch. Add a line to `src/app/news.ts` for anything the player will notice.
2. Rebase on `main` once checks pass. Then, in the main checkout (`git worktree list` shows it, and it stays on `main` with no uncommitted work), run `git merge --ff-only <branch> && pnpm release && git push origin main`. The repo is public, so keep private addresses, secrets and personal details out. Release re-runs every check and only then updates the live link. If it fails, fix it or revert straight away, because other threads build on `main`.
3. Tell Aidan what to try and which feel questions you need answered.
