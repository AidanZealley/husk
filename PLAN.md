# Husk: plan

Status: approved 2026-12-23. Started from a look-development prototype, which is the first commit.

## The game

You dive through ruins built around dead machine-gods, killing what still worships them and wearing what they leave behind. There are no classes: your gear is your build.

What happened to the machines, and what that means for places, creatures and gear, is in [docs/story.md](docs/story.md). Where the two disagree, that one is newer.

- **Combat:** Hades' dodge and readable attacks, Diablo's crowds and impact. Relaxed to fair difficulty. Move, attack combo, a gun or a spell on right click, dash, two skills.
- **Mix of enemies:** weak swarms to carve through, plus a few dangerous ones worth dodging.
- **Floor:** 3 to 5 minutes, generated. A boss every few floors. A 10-minute session always makes progress.

## Settled by playtesting

- WASD is the main control scheme. Click to move stays as an option.
- Dashing moves you out of danger but never makes you untouchable.
- Combat should feel weighty: anticipation, a clear moment of impact, follow-through. Animation and effects together. Hades and Diablo are the references.
- The gun starts weak on purpose. Better guns come from gear.
- 13 waves without dying was too easy (build b6f0cad). Aim for relaxed to fair, with real danger by about wave 8.
- Take colour and theme from the concept art, not exact shapes. The favourites are Cinder, Reliquary, Verdant and the first weapon sheets, plus Null's matte black and violet. Wisp, Prism and the chrome weapons went too far.
- What makes gear worth chasing, in Aidan's words: styling, increasing bulk, upgrades that get shinier, seeing the higher sets before you can have them, and finally being strong enough to wear them.
- The first nine gear themes and their rarity steps were not impressive enough (2026-12-24). The gear ladder below replaces them as the main line.
- Weapons come in classes that move differently. Each class's animation is refined over time.

## Decided 2026-12-24, after the first knight sets

These win over anything below, or in [docs/gear-ladder.md](docs/gear-ladder.md), that disagrees.

- **House style: blocky.** Plates have a few flat sides, between the first sets, which were too blocky, and the detailed ones. One big feature and one accent colour for each set, plain plates everywhere else, and no fine lines. The spirit of the classic online RPG sets should show in outline, colour and that one feature, in shapes of our own.
- **Three families of weapon: swords, guns and staffs.** Right click either shoots or casts, never both:

| Style | Left click | Right click |
| --- | --- | --- |
| Sword and gun | Sword chain | Shoot |
| Staff | Staff strikes | Cast |
| Magic sword | Sword chain | Cast |

- Swords come quick or heavy. The heavy ones take over the hammer's weight, and the staff takes over the polearm's moves. Every gun is one-handed, and passing through enemies or exploding belongs to a particular gun. There is no catalyst. Swords and guns come first, and staffs wait for the first spells.
- **Weapons are drawn finer than armour.** Aidan found the first blocky ones too cartoonish. Long tapered blades with a real edge, slim guards drawn to a point, and guns with a barrel, a grip and a trigger. No thick cut-out shapes.
- **Weapons are apart from armour.** They have their own collection and their own temper, and any of them goes with any armour. A set may have a weapon that suits it, but owes it nothing.
- **An armour set has five pieces:** helm, chest, gloves, legs and boots. What hangs on the back, a cloak early on and wings later, is a slot of its own.
- **A delve is one open zone with challenge dungeons inside it.** Aidan played the grey delve and chose this. You roam the zone freely. Here and there is a way down into a small dungeon made of rooms, which is hard, with a special reward at the end, so dropping in is a gamble. The entrance shows what class of prize waits and how hard it is, which go together, but not the prize. Dying inside ends the delve. Details in [docs/first-dive.md](docs/first-dive.md). What crafting items exist and cost is in [docs/upgrades.md](docs/upgrades.md).
- **Gear is picked up by running over it.** There is no button for it.
- **Every set stays in use.** Armour is never swapped out. Each piece owned adds to the hero for good, so an old set is still worth tempering. The player chooses which set each slot *looks* like, and that is only looks. How the hero fights comes from the weapons.
- **Inventory and crafting:** things are single items, compared, worn and dismantled anywhere, and made better at the camp's smith. Built: [docs/forge.md](docs/forge.md).
- **Between delves you are in a camp beside the delve,** where you trade and temper. Each region has its own, from tents to a city. Trade is in materials and spare gear, with no gold unless that proves too limited. Details in [docs/camps.md](docs/camps.md).

## Gear

- Slots: weapon, gun, helm, chest, cloak, relic, and late in the game **wings**, which are very rare and made by combining materials and lesser wings, with some luck. All are visible on the hero.
- **The ladder:** three paths (Iron, Arcane, Edge) of seven tiers each, 21 sets, all original. Deeper stretches drop higher tiers, and wearing them is what makes the next stretch survivable. No character levels: each region has one set, and its boss asks for that set, well tempered. Details in [docs/upgrades.md](docs/upgrades.md) and [docs/gear-ladder.md](docs/gear-ladder.md).
- Items roll random properties. Sets give bonuses at 2 and 4 pieces. The top tier's bonus changes how a move works.
- **Temper**, five levels from 1 to 5, replaces common, rare and legendary. Duplicates, ore and rare cores raise it. There are only four upgrades, so each costs a lot and gives the item a look it did not have before. Hunting for cores is what keeps the late game worth playing. Failing never damages an item.
- **Looks are separate from stats.** Once you own an item you can wear its look over anything, so the best build never has to be ugly.
- A codex shows silhouettes of rare items and what drops them. Duplicates raise temper or reroll properties, which keeps the grind bounded.

## Abilities

One hero can draw on every kind of fighting. What you carry decides which kinds are open to you.

- **Weapon** (left click): the attack chain of its class.
- **Right click** fires the **gun**, or casts when the weapon is a **staff**. Both spend charge, which only comes back by landing weapon blows, so neither replaces fighting up close.
  - Guns are quick, exact and hit what you point at. Best against single dangerous enemies.
  - Spells are slower and shape the floor: areas, chains, slows. Best against crowds.
- **Two skills** (Q and E), each with a cooldown, found as drops and kept for good. Skills belong to a school:

| School | Needs | First skills |
| --- | --- | --- |
| Iron | Any weapon | **Faultline**, a crack that runs ahead and throws what it meets. **Turbine**, a moving spin. **Breach**, a charge that breaks guards. **Brace**, a short stance that turns a blow into charge. |
| Arcane | A staff | **Cinderfall**, a marked spot that bursts after a beat. **Arc lash**, lightning that jumps between enemies. **Gyre**, a slow whirl that drags them together. **Rime**, a ring of cold that slows. **Overload**, hold to build a blast around you. |
| Ballistic | A gun | **Barrage**, a rain of shots along a line. **Cold slug**, one heavy shot that freezes. **Sentry**, a small gun that holds a spot. **Overclock**, faster fire that costs movement. |
| Edge | A staff or a gun | **Infuse**, the next chain carries the element of your gun or spell. **Recall**, step back to where you stood and strike everything between. |

- So the choice of weapon also chooses a school: sword and gun, or staff and magic. Edge gear rewards switching between blow and cast, whichever you carry.
- Attack warnings always read above the player's own effects. They are red in every world, and no gear, skill or enemy light may glow that red.

## Death and saving

- Loot is yours the moment you pick it up. Neither dying, finishing nor closing the tab takes gear.
- One automatic save, no manual saves. Closing the tab keeps what is beaten, what lies on the floor and where the hero stands. A fight that was not over starts again where it began, with the least health the hero had in it, so closing the page never gives anything that playing on would not.
- Falling in a dungeon ends the dive there and then, before anything else can happen, so closing the page afterwards changes nothing.
- Each room's layout, enemies and drops come from a stored seed, so reloading gives the same rolls. Save scumming gains nothing and needs no policing.
- Danger comes from the dive itself: a streak improves loot the deeper you go, and dying ends the streak.

## Shape

Problem class: a fixed-step game simulation. Pattern: **a deterministic simulation that takes inputs and emits events, with views that only read it.** Bots can then play full runs without graphics, and any bug replays from a seed plus its inputs.

| State | Only writer | Readers |
| --- | --- | --- |
| Run (area, hero, enemies, projectiles, what lies on the floor, the fight going on, the way down, random stream) | `sim.step(run, input)` | Renderer, sound, interface, bots |
| Profile (what is worn and carried, ore, scrap and core fragments, what the trader deals from, and where the character is) | `apply(profile, event)` in `src/profile/profile.ts` | `equipped`, the inventory, crafting, the trader, the title |
| Classes (how each kind of weapon and gun fights) | Files in the repo: `src/sim/weapons.ts` | Sim, animation, sound |
| Weapons and guns (name, class, paints, glow, shape) | Files in the repo: `src/render/arms/` | Renderer, interface |
| Arms (which weapon and which gun the hero carries) | Nobody: `equipped` works it out from the Profile | Renderer, and `classesOf`, which gives the sim its loadout |
| Loadout (the class of each, and skills in use) | `step`, taken from the input when the hero is free | Hero's swings and shots, animation |
| Look (set worn in each armour slot, and temper) | Nobody: `equipped` works it out | Renderer only |
| Strength (what gear does in a fight, as plain multipliers) | Nobody: `equipped` works it out | Sim, through its input |
| Input for this step | Input module: keyboard and mouse, or controller | Sim |
| Saved copy in browser storage (`husk.profile`) | `Save` in `src/app/save.ts`, a whole snapshot after each event | Loaded once, when the tab gets the lock |
| Content (items, enemies, rooms) | Files in the repo | Everything |
| Settings (controls, pixels, volume, tuning) | Options panel | Sim, renderer, sound |

Must always hold:

1. Same seed and same inputs give the same run.
2. The simulation never imports rendering, sound or browser code.
3. A pickup or room clear is one Profile event, saved as one write, so an item can never be half-owned or duplicated.
4. Which screen is open is one explicit value, `mode` in `main.ts`. Not a set of flags. Being home is not one of them: it means the profile has no dive in progress.
5. The simulation never hears of a particular weapon, only of its class. The loadout is always worked out from the arms, never picked or saved.
6. A look never names a weapon. A set may name arms that suit it, which is only a suggestion.
7. Only one tab may play a save at a time, enforced with the browser's Web Locks.

### Profile and saving

Problem class: durable state with one writer. Pattern: a pure reducer, with a snapshot written after each event.

- **Where the hero is, is one value** (`Where` in `src/sim/dive.ts`): on the way down, or in a dungeon together with the place it leads back up to. How an area was left (`Kept`) is a small record: groups beaten, what lies on the floor, where the hero stood. Coming back up and opening the page both make the area again from it.
- **A find is on the floor or in the profile, never both and never neither.** Its id comes from the dive's seed, so taking it twice changes nothing, and a dive opened again leaves out what was already taken.
- **The best piece owned for each place counts, and the rest add a tenth.** Keeping a copy raises temper to 2, and after that a copy melts into 10 ore. A find that is already tempered counts as that many copies. Showing a set is only looks. One whole set lends its gift.
- **Worked out when asked, never stored:** armour, which sets are whole, whose gift is in use, how ready the player is for a boss, and the hero's look, arms and strength. The numbers are one table in `src/profile/items.ts`.
- **Paying and getting are one event.** `temper` and `buy` check the cost, pay it and hand over in the same step, and are refused during a dive. The trader's offers are worked out from a seed, and never stored. The model is in [docs/camps.md](docs/camps.md).
- **Beating a region opens the next.** The profile holds which are open, and only `beaten` adds to them. The model is in [docs/upgrades.md](docs/upgrades.md).
- **There are four places for a saved game** (`SLOTS`), and one number says which is played (`husk.slot`). Playing another copies nothing: it changes the number and loads the page again. Each game is written only while it is the one that is played, a new one only goes where there is none, and deleting is asked twice. The model is in [docs/forge.md](docs/forge.md).
- **A tab without the lock has no profile at all**, so it cannot hold a stale one. It waits, and loads the save when the first tab closes.
- **Storage full:** play goes on, the last good save stays, and the next change writes everything again. The page says so.
- **Storage or locks blocked:** the game plays with a new profile that lasts for the visit, and says so. Browsers offer locks only on https and localhost.
- **A save that cannot be read** moves to `husk.profile.aside.1`, or the next free number. If there is no room for that it stays where it is, and nothing is written during that visit. A dive through a place that is gone is dropped alone, and the rest is kept.

Stack: TypeScript, Three.js, Vite. No game engine and no physics library, since circles and room edges are enough.

## Always-on build

- `main` is always playable. `pnpm release` runs every check, then moves the live link to the new build in one step. A failed check leaves the old build live.
- Checks: types, simulation tests, a batch of bot runs in each arena, and one browser test with screenshots.
- The title screen shows the build and what's new. The options panel has a notes box that saves feedback with the seed and slider values.

## Splitting the work

One thread per job, in its own worktree, closed when the job is done. What must outlive a thread goes in this repo: decisions and direction here, working rules in AGENTS.md, player-visible changes in `news.ts`. At most three threads at once, because the VM is shared.

**Aidan sees it first.** They are often busy and don't want to come back to a lot of work in the wrong direction. So each job starts with something small to react to, such as a rough sheet, grey rooms or a one-page design, and stops there until they answer. New looks and new ways to play go on a preview link, and reach `main` once Aidan has said yes. Fixes, and work they have already described in detail, can go straight to the live build.

## Order

1. **One fun room.** Three enemies that fight back, one weapon, gun, dash, sound, live tuning sliders. *Played 2026-12-23 and enjoyed. Runs at 120 fps on the MacBook. Weapon classes and eight enemies are in. Now building the gear ladder's models.*
2. **Gear loop.** Drops, slots, looks, saving, codex. *Drops, the inventory and saving are built into the first dive: [docs/first-dive.md](docs/first-dive.md). So is the doorkeeper: [docs/doorkeeper.md](docs/doorkeeper.md). Ore is not.*
3. **Abilities.** The first spells, which bring in staffs, then the first two skills of each school.
4. **The Crypt as a region:** its camp, generated floors and one boss.
5. **Depth.** Modifiers, top-tier sets, more biomes.

Step 1 has to feel good to Aidan before step 2 starts.
