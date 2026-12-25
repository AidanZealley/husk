# Spells

Status: agreed in outline with Aidan, 2026-12-25. The first three spells can be tried from the options, at any of five levels, with swords as they are. Nothing about them is found, owned or saved yet, and there are no staffs. There are no classes, and this builds on what is settled in [PLAN.md](../PLAN.md).

## How magic fits one hero

**The off hand holds either a gun or a spell.** A spell is a thing you own, as a gun is: you find it, and you make it stronger. So anybody can be a mage tonight and a gunner tomorrow, and no new menu, skill tree or mana bar is needed. Any sword goes with any spell.

| You carry | Left click | Right click |
| --- | --- | --- |
| A sword and a gun | The sword's chain, and its charge | Shoots |
| A sword and a spell | The same | Casts, also straight out of a cut, as a gun shoots now |
| A staff, in both hands, and a spell | The staff's chain, and its charge | Casts. Never while it is being swung: one or the other. The spell is stronger for it |

- **A staff needs both hands**, so whoever carries one has to stop swinging to cast. What they get for it is a wider and harder version of every spell.
- **Spells are attuned, not tempered.** Tempering is for metal. It is the same five levels, at the same places and prices, under another name.
- **It costs what bullets cost.** The same eight pips, filled by landing blows. Magic never replaces fighting up close: it is what fighting up close pays for.
- **Guns kill one, spells shape the floor.** A gun is quick, exact and best against a single dangerous enemy. A spell is slower, covers an area and is best against a crowd, or sets up a charged attack.
- **It is aimed like a charge.** Hold right click and its area is drawn on the floor in your own colour, let go and it is cast. One thing to learn, not two.
- **Never red.** Every spell has a colour of its own, away from the red of a warning.

## Six spells

| Spell | Pips | What it does | What it is for |
| --- | --- | --- | --- |
| **Arc Lash** | 2 | Lightning jumps from one enemy to the next, up to six | Thin crowds, and reaching a choir behind its ward |
| **Gyre** | 3 | A slow whirl drags everyone toward its middle for two seconds | Setting up a charge, or pulling bombs into a crowd |
| **Cinderfall** | 3 | A marked spot bursts after a beat. It stops attacks and lights bombs | A crowd you know will stand still, or one you lead there |
| **Rime** | 3 | A ring of cold slows everyone near for three seconds. The next heavy blow shatters whoever is weak enough | Making room when surrounded |
| **Choir's Shell** | 4 | The shell a choir gives, round you, until it has eaten one blow | Holding a charge through danger |
| **Overload** | All | Hold to feed it every pip you have, then let it all go around you | One huge moment |

**Built first: Arc Lash, Gyre and Cinderfall,** as Aidan agreed. They are the most different from each other and from guns, and each works together with something the game already has: wards, charges and bombs.

## The levels

Every level adds something you can see. 3 and 5 are the big ones: they change what the spell is for. The numbers are in one table, `SPELLS` in `src/sim/spells.ts`.

| | Arc Lash | Why |
| --- | --- | --- |
| 1 | Jumps through **four** | Enough to see what it is: a chain, not a shot |
| 2 | Jumps through **six**, and further between them | A loose crowd is a crowd too |
| **3** | It **comes back** the way it went, and strikes them again | The same cast is worth twice as much, but only with somebody to come back through |
| 4 | Whoever it meets last is **stunned** | It gets an end you can aim for: who will be left standing there? |
| **5** | It **forks**. Two run at once, and take ten between them | The whole room lights up, which is what the last level is for |

| | Gyre | Why |
| --- | --- | --- |
| 1 | Drags everyone within three metres together, for two seconds | It does no harm by itself. What you do next does |
| 2 | **Wider** | One whirl for a whole camp |
| **3** | It **shuts with a clap** that stops everyone in the middle, breaks guards and lights bombs | Now it ends in something, and there is a beat to strike on |
| 4 | It lasts a second longer, and **swallows what enemies throw** | It becomes a place to stand behind |
| **5** | Whoever is in the middle is **held there, helpless**, for the last second before it shuts, and it shuts harder | A sure charge, which is what it was always for |

| | Cinderfall | Why |
| --- | --- | --- |
| 1 | **One** falls where you marked, after a beat | Learn to lead them, or to catch them as they wind up |
| 2 | **Wider** | More forgiving, before there is more of it |
| **3** | **Three** fall, one after another, marching away from you | A spot becomes a line, so how you stand to them begins to matter |
| 4 | The floor **burns** where they fell | What it hits is hurt. Now it also keeps others out |
| **5** | The last of them is a **great one**, twice as wide | The march gets a last beat, and it is worth waiting for |

## How strong they are

At level 1 a spell is about as useful as the pistol, and at 5 about as strong as a tempered gun. These are median waves in the arenas, for a careful player and for a careless one, from `pnpm balance sword/lash3` and the like:

| | 1 | 3 | 5 |
| --- | --- | --- | --- |
| Pistol | 15 and 10 | 20 and 13 | 21 and 13 |
| Arc Lash | 14 and 9 | 16 and 11 | 24 and 13 |
| Gyre | 15 and 8 | 16 and 10 | 28 and 13 |
| Cinderfall | 15 and 10 | 19 and 8 | 27 and 10 |

Mortar and piercer at 5 are at 27 and 16, and 25 and 16. In whole dives (`pnpm survive spell=gyre5`), somebody who only mashes, in what they start with, lives through 8 to 25% of them with a spell at level 1, against 6% with the pistol and 22% with the mortar. At level 5 that is 28 to 50%, for clothes that nobody with a level 5 spell would still wear. Two numbers hold it there: a Gyre holds people only for its last second, because three whole ones made mashing safe again, and a Cinderfall takes most of a second to fall, so it misses for whoever does not think ahead.

## How it works

Before the code, who owns what. A spell is an **action with a hand in it, and then a thing in the world**, the same two halves as a signature.

| State | Written by | Read by |
| --- | --- | --- |
| `loadout.off`: `{ kind: 'gun', gun }` or `{ kind: 'spell', spell, level }` | `moveHero`, when the hero is free, from `input.equip` | `moveHero`, once, to know what a right click begins. Whoever draws, sounds or plays afterwards reads the action, the strike or the event, which say it themselves |
| `action: aim`: which spell, and the spot `at` it points to now | `moveHero`, `casting.ts` | The mark on the floor, the pose |
| `action: cast`: the spot, now fixed, and `t` | `casting.ts` | The pose |
| `run.strikes`: a `lash`, a `gyre` or a `cinder`, with its level and its age | `casting.ts` adds them as they leave the hand, and `moveStrikes` moves and ends them | What is drawn of it. Bots |
| Pips (`hero.ammo`) | Spent as it leaves the hand, and nowhere else | The bar |

**What must always hold**

- Nothing is paid before it leaves the hand. So a dash, a hit or a cut while aiming costs nothing, without anybody giving anything back.
- One press is one cast at most. `input.cast` is the press and `input.shoot` the button still being down, as `attack` and `hold` are for the other button. After a dash the button is still down, but it was not pressed again, so nothing begins.
- The mark is where it goes. The mark, the preview of whom Arc Lash will find and the spell itself ask the same functions (`spotFor`, `nextJump`, `fallsOf`).
- What has left the hand no longer needs it. It goes on whatever becomes of the hero.
- A spell hurts through `hurtFoe` alone, so wards, guards, bombs and bosses keep their rules. It gets two blows of its own: `zap`, which is light, and `burn`, which is too slight to make anyone flinch. Whatever bursts is a `blast`, which already stops, breaks and lights.

**What is heard.** `SPELLS` in `src/app/combat/layered/table.ts` has a line for each part. Nothing announces an aim: whoever draws the heroes looks at `action` and tells when one begins and when it is over (`src/render/spells/aiming.ts`), so its tone cannot outlast it, however it ends. A jump says its place in the path, whether it is the other end of a fork, and to whose place it has come back, and that place is its note. A whistle is loudest exactly as what it belongs to comes down, so it can be timed by ear. `pnpm sounds spells` says whether a spell hides any warning.

**Why not...** `charge` for aiming: that one is about power that grows, and hums, glows and is dropped in ways this is not. `run.patches` for the burning floor: those belong to enemies and hurt heroes. It is one more part of the strike that made it, so there is nothing to keep in step.

## What is left to do

- Staffs have a chain and poses already. They lack a charge of their own, better models and sounds, and what they do to a spell.
- Finding them: the first staff and spells belong to region 3, whose set would be the first made for magic. Then `loadout.off` comes from the profile, and the part of the options called "For trying spells" goes.

## Still open

- How much stronger a staff makes a spell. A first guess: half again the area, and a third more damage.
- What the word for it should be, if not "attune".
