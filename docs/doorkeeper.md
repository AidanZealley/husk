# The Doorkeeper

The boss at the end of a dive. Aidan picked the Doorkeeper. It wears look A, the Gatebull, until he confirms one.

- Looks: `src/render/boss/`, one file each. A is the Gatebull, B the Knocker, C the Turnkey. `SHOWN` in `index.ts` says which one the game draws, beside the stag's. Only A has finished attack poses.
- Numbers: `BOSS` and `ATTACKS` in `src/sim/foes.ts`. How it chooses: `src/sim/boss.ts`. Its warnings and poses take their timing from there.
- To fight it at once, open the game with `/?boss` and start either dive, alone or with a partner. Its crowd is already beaten. You own everything at temper 1, or at another with `/?boss&everything=3`, and nothing is saved. `/?boss=2` starts with it at half its health, so the first thing it does is break its door.
- `pnpm pace boss` has bots fight it, and `pnpm pace boss quick` only with the everyday sword. `pnpm doorkeeper <folder>` films a whole fight and lays out each attack, `pnpm doorkeeper <folder> moves [attack,attack]` draws attacks frame by frame, and `pnpm doorkeeper <folder> looks` puts the three looks side by side. None needs playing by hand or a build. `test/boss.test.ts` holds what must always be true.

## The attacks

Times are in seconds from the start of the warning, before the `warning` slider (0.9) shortens them. Damage is before `enemyDamage` (1.3) and armour.

**Stage 1, behind the door**

| Attack | The player sees | Lands at | Damage | Answer |
| --- | --- | --- | --- | --- |
| Stomp | It lifts a hoof. A small red ring at its feet, 3.1 m | 0.74 | 17, and thrown clear | Dash out, any way |
| Sweep | It winds the door up flat behind it. A red fan ahead of it, 4.2 m | 1 | 16, and thrown clear | Step back, or round behind |
| Knock | It lifts the door overhead. A red ring, 4.4 m | 1.2 | 20, and thrown clear | Dash out, or strike its open belly and then dash out |
| Charge | It squares up behind the door and rakes the floor. A red lane, 10 m by 3 m | 1.14 | 21 | Step sideways, then hit it from behind |
| Wedge | It swings the door up like an axe. A red circle, 2.1 m, that follows and then stops | 1.36 | 23 | Step out, then hit it while the door is stuck |

**Shatter**, once, at half health: it roars the door up and breaks it on the floor. A red ring of 5.2 m for 1.8 seconds, then everyone near is thrown clear, pieces of door fly, every fire in the hall is blown down, and the first shockwave rolls out.

**Stage 2, with what is left of the post.** It has no guard any more, walks 1.6 times as fast and rests less.

| Attack | The player sees | Lands at | Damage | Answer |
| --- | --- | --- | --- | --- |
| Stamp | The hoof again, and then a shockwave | 0.7 | 17 | Dash out, then through the wave or into a gap |
| Cleave | It comes after you with the post drawn back. A red fan, 4.4 m | 0.86 | 16 | Back or behind it, once it has stopped |
| Backhand | The same from the other side, at once | 0.66 | 16 | The same again |
| Quake | It lifts the post in both hands and buries it. A red circle, 2.2 m, then two shockwaves | 1.04 | 23 | Step out, get past the waves, then hit it while the post is stuck |
| Gore | Head down. A red lane, 13 m. Often straight after a cleave, for whoever stepped back | 0.92 | 21 | Step sideways |

**Shockwaves** are red rings that roll out across the floor from a blow, 14 damage each. They hurt where they are red and only there. Each has three gaps, marked by the red stopping. Dash through one, or stand in a gap. The first sets off a moment after its blow, so whoever dashed out of the blow can dash again, and the gaps of a second one lie between those of the first.

**What comes next** is a move from `MOVES` in `boss.ts`: one attack, or two or three with no rest between them. It never starts with what it did last. Only after the last attack of a move is it open, so the player has to wait for the end. Which moves fit depends on how far off its hero is.

**Standing at its feet is the wrong place.** Closer than 3.2 m its patience runs out twice as fast, and the stomp and the stamp are for whoever stands there, whoever's turn it is. The stomp is often followed by the sweep. Someone who only holds the button down is hit about every three seconds. The way to fight it is to come in when it is open and be out again before it moves.

**Whom it goes for, with two heroes: they take turns.** After each move it turns to the next hero who is standing and in sight, so the other one always gets its back. It never changes its mind during a move.

**Its front**, in stage 1: the door takes blows while it walks, stomps and charges, as a bulwark's shield does, and nothing knocks the door aside. Strong blows get half through. While the door is overhead or stuck, the front is open.

## State model

Problem class: one enemy with several attacks, in two stages. Pattern: the **state machine every enemy already has**, with the attack as part of the state, and tables of data for what each attack is and what can follow it. The boss is a `Foe` in `run.foes`, so blows, shots, pauses, finds, groups and doors treat it as they treat anyone. No boss object beside the run, and no flags.

`foe.action` is one value:

| State | What it is | Ends when |
| --- | --- | --- |
| `move` | **Choosing.** Walks at its hero and rests. Holds `last`, the attack it did last | It has rested, sees its hero and a move fits. Or at once, when it is time to break the door |
| `windup` + `attack` + `then` | **Warning.** Follows its hero, then holds still for the last stretch. `then` is what is still to come of this move | The time is up |
| `strike` + `attack` + `then` | **Landing** | The time is up, or a charge hits a wall. Goes straight on to the warning of the next in `then`, if there is one |
| `stuck` + `attack` | **Stuck.** Cannot move, turn or guard, and takes double harm | `time` is up |
| `recover` + `attack` | Gets itself back in hand, and is open | The time is up |
| `dying` | No health left. Can neither hurt nor be hurt, and still blocks | 1.9 s, and then it is gone from the run |

`foe.stage` is 1 or 2, and only a boss has one. It is stored and not worked out from its health, because the two part ways for a while: health passes half in the middle of an opening, and the door breaks when that opening is over.

`run.shocks` are the shockwaves on the floor. They are in the run and not in the boss's action, because one is still rolling when the boss has gone on to something else.

| State | Only writer | Readers |
| --- | --- | --- |
| `foe.action` | `moveFoes` in `horde.ts` moves it on, and `hurtFoe` in `harm.ts` starts `dying`. The same two as for every enemy | Harm, renderer, sound, bots |
| `foe.stage` | `moveFoes`, at the instant `shatter` lands | `specOf` (guard, pace, numbers), `nextMove` (what it can do), `BossView` (door or post) |
| `run.shocks` | `src/sim/shocks.ts`: `loose` starts them as an attack lands, `moveShocks` rolls them on and ends them | The renderer, bots |
| `foe.quarry`: whom it is after | `moveFoes` | Its own turn |
| `foe.hp` | `wound` in `harm.ts` | Health bar, and when the door breaks |
| Its group: asleep, awake or clear | `moveGroups`, and `startBossAgain` when everyone fell | Doors, finds, the fight |
| Heroes being pushed out of its body | `keepOut` in `step.ts`, once a step, after everything has moved | None |
| How far the view has gone over to it, and its lean | `Framing` in `src/render/framing.ts`, one for each stage and a new one for each run | `Stage.draw` |
| How it looks: pose, fade between poses, steps, burning away | `BossView` in `src/render/boss/view.ts` | Nobody else |

Worked out when asked, never stored:

- The numbers of the attack in hand: `specOf(foe)`. Everything that reads an enemy's numbers (the warning on the floor, the blow, dodging bots) is right for the boss without asking which attack or stage it is.
- Where a blow falls: `middleOf(foe)`. It is ahead of the body for the wedge and the quake, and the body itself for everything else.
- Whether its front is up (`guarding`), what blocks heroes (`bodyOf`: its body, and whatever is wedged in the floor), and whether the way out is open.
- Where the gaps in a shockwave are, and whether it is over somebody (`covers`).

What must always hold:

1. What is red is what hurts. The warning, the blow and the bots' idea of it come from the same numbers. The only two things that hurt are a `strike` and a shockwave, and a shockwave is red for as long as it does.
2. A warning stops moving before it lands, for at least the last 0.25 s. That goes for each attack of a chain.
3. It is stuck, or open, after every move, however many attacks the move had. Being stuck always ends by itself.
4. Nobody is hurt by it once its health is gone, not even by a shockwave that was already rolling, and it takes no more harm.
5. No hero who stands is left inside its body or whatever is wedged in the floor, and none is ever pushed into a wall.
6. The way out opens when it is gone, because its group is then clear. There is no other rule for it.
7. Nothing asks how many heroes there are.
8. A crowd never makes two of it: a partner doubles its health (as for elites) and not its number.
9. **It goes from stage 1 to 2 once, and never back.** The only way is `shatter`, which it can only begin from `move`, in stage 1, at half health or less. So it never happens while it is stuck, or in the middle of a chain: whoever earned an opening gets all of it. Nothing else can be begun while it is due.
10. A lost fight is a new boss, so it starts whole and in stage 1, with no shockwaves.
11. Each attack belongs to one stage, so nothing is ever drawn with a door that is gone.

Decided: harm is never held back. Someone who could take the second half of its health in one opening would beat it in stage 1. Nobody can yet.

## Around the fight

- **It sleeps until its crowd is beaten.** It stands by the way out in plain sight and ignores the rabble. `after` on its group says whose death wakes it. Striking it wakes it early.
- **A lost fight starts again.** When everyone has fallen and someone stands up at the start, the boss is whole again and back at its place. Closing the page in the middle does the same.
- **It gives health back once**, an orb as it reaches half its health. It gave three before, and a masher in the best gear lived off them.
- Its health is the large bar for elites at the top, first and a little bigger. Its name shows as it wakes.
- **Rams get stuck too.** An ordinary or crowned ram that charges into a wall or a pillar goes into the same `stuck` state, for as long and at the same double harm as the boss. `moveFoes` puts them there in one line for everyone who charges.
- **A shockwave is loudest as it reaches you.** It rolls at a steady pace, so `notesOf` in `src/app/combat/layered/table.ts` works out when from where you stand as it sets off. Its build-up always ends the same way, so a dash can be timed by ear. It is right for whoever stands still, and a dash into it meets it about 0.15 seconds sooner.
- **The room answers** as the door breaks and as the post is buried: `gustOf(run)` in `src/render/boss/view.ts` says how hard the fires are blown down.

## Keeping it in view

The raised door is 7 m up the screen from its feet, which is over half of what play shows. So while it is awake and near, `Framing` moves the view, and nothing else does. The angle never changes.

- **It widens once**, from 13 m to 14.5 (`bossView` in `tune.ts`), over 1.6 seconds, and comes back the same way. It stays at that one height for the whole fight, because any change of height draws every pixel afresh and blurs the edges for as long as it lasts.
- **It leans** a third of the way to the boss, by 2.5 m at most. The lean comes round slowly, so a charge past the hero does not swing the view.
- **Then it slides** the least it takes to have the whole boss in view, under its health bar. How much room it asks for (`COVERS`) covers every attack from every side, so the view does not move with each swing. It asks for less height in a charge and from far off, where the door stays down.
- **The player's own hero comes last, and so always wins**: standing or down, they are in view wherever the boss or a partner is. Someone who runs 18 m away gets the ordinary view back.

`pnpm doorkeeper <folder> framing` plays four fights and says how often anything is cut off. Add `was` for how it was before, and `pair` for two heroes. `compare` draws both beside each other. After a change to the boss's poses, look at the reach it prints against `COVERS`.

## How hard it is

From `pnpm pace 32 boss`, all with nobody standing up again. A bot is about 1.9 times as fast as Aidan, so times are given for him. The masher walks up, holds the button down and never dodges. A careful bot dodges nine attacks in ten, a middling one six and a careless one two or three.

| | Masher wins | Careless | Middling | Careful | Careful takes | Hits it took |
| --- | --- | --- | --- | --- | --- | --- |
| Starting gear | 0% | 0% | 6% | 94% | 1:45 | 3 |
| Everything at temper 1 | 0% | 0% | 53% | 100% | 1:44 | 3 |
| Everything at temper 5 | 3% | 41% | 100% | 100% | 1:20 | 2 |
| Heavy sword and piercing gun, temper 1 | 0% | 28% | 84% | 100% | 1:22 | 2 |
| Everyday sword and mortar, temper 1 | 0% | 0% | 47% | 100% | 2:01 | 3 |
| In the rooms, temper 1 | 0% | 0% | 38% | 100% | 1:47 | 3 |
| Two heroes, temper 1, twice the health | | 66% | 81% | 100% | 1:50 | 10 between them |

It is stuck for about a seventh of the fight, and that is where a third of the harm is done. The second stage begins about two thirds of the way through.
