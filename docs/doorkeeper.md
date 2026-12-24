# The Doorkeeper

The boss at the end of a dive. Aidan picked the Doorkeeper. It wears look A, the Gatebull, until he confirms one.

- Looks: `src/render/boss/`, one file each. A is the Gatebull, B the Knocker, C the Turnkey. `SHOWN` in `index.ts` says which one the game draws. Only A has finished attack poses.
- Numbers: `BOSS` and `ATTACKS` in `src/sim/foes.ts`. How it chooses: `src/sim/boss.ts`. Its warnings and poses take their timing from there.
- To fight it at once, open the game with `/?boss` and start either dive, alone or with a partner. Its crowd is already beaten. You own everything at temper 1, or at another with `/?boss&everything=3`, and nothing is saved.
- `pnpm pace boss` has bots fight it. `pnpm doorkeeper <folder>` films a whole fight and lays out each attack, and `pnpm doorkeeper <folder> looks` puts the three looks side by side. None needs playing by hand or a build. `test/boss.test.ts` holds what must always be true.

## The attacks

Times are in seconds from the start of the warning, before the `warning` slider (0.9) shortens them.

| Attack | The player sees | Lands at | Answer | Opening |
| --- | --- | --- | --- | --- |
| Knock | It lifts the door overhead. A red ring, 4.6 m round it | 1.2 | Dash out, or strike its open belly and then dash out | Until 2.5 |
| Charge | It squares up behind the door and rakes the floor. A red lane, 10 m by 3 m, that stops turning at 0.84 | 1.14 | Step sideways, then hit it from behind | Its back, until 3.1. Longer if it ran into a wall |
| Wedge | It swings the door up like an axe. A red circle, 2.1 m, that follows until 0.8 | 1.36 | Step out, then hit it while the door is stuck | Stuck, until 3.5 |

**Which one comes next** depends on how far off the hero is and on what it did last. It never does the same thing twice running. Up close all three fit, from further off only the wedge and the charge, and beyond 7.5 m only the charge. So whoever only ever shoots from afar sees the same two, one after the other.

**Whom it goes for, with two heroes: they take turns.** After each attack it turns to the next hero who is standing and in sight, so the other one always gets its back. It never changes its mind during an attack.

**Its front:** the door takes blows while it walks and charges, as a bulwark's shield does, and nothing knocks the door aside. Strong blows get half through. While the door is overhead or stuck, the front is open.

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
- **It gives health back.** An orb falls from it at each quarter of its health lost, because nobody else is there to drop any.
- Its health is the large bar for elites at the top, first and a little bigger. Its name shows as it wakes.
- **Rams get stuck too.** An ordinary or crowned ram that charges into a wall or a pillar goes into the same `stuck` state, for as long and at the same double harm as the boss. `moveFoes` puts them there in one line for everyone who charges.
- It needs no sounds of its own yet: `voiceOf` in `src/app/combat/cues.ts` lends it a brute's and a ram's.

## Keeping it in view

The raised door is 7 m up the screen from its feet, which is over half of what play shows. So while it is awake and near, `Framing` moves the view, and nothing else does. The angle never changes.

- **It widens once**, from 13 m to 14.5 (`bossView` in `tune.ts`), over 1.6 seconds, and comes back the same way. It stays at that one height for the whole fight, because any change of height draws every pixel afresh and blurs the edges for as long as it lasts.
- **It leans** a third of the way to the boss, by 2.5 m at most. The lean comes round slowly, so a charge past the hero does not swing the view.
- **Then it slides** the least it takes to have the whole boss in view, under its health bar. How much room it asks for (`BOSS_COVER`) covers every attack from every side, so the view does not move with each swing. It asks for less height in a charge and from far off, where the door stays down.
- **The player's own hero comes last, and so always wins**: standing or down, they are in view wherever the boss or a partner is. Someone who runs 18 m away gets the ordinary view back.

`pnpm doorkeeper <folder> framing` plays four fights and says how often anything is cut off. Add `was` for how it was before, and `pair` for two heroes. `compare` draws both beside each other. After a change to the boss's poses, look at the reach it prints against `BOSS_COVER`.

## How hard it is

From `pnpm pace 12 boss`. A bot is about 1.9 times as fast as Aidan, so times are given for him.

| | Time | Hits taken |
| --- | --- | --- |
| Everyday sword, usual gear | 1:56 to 2:02 | 2 for a careful bot, 3 or 4 for a middling one, 6 for a careless one |
| Everyday sword, good gear | 1:38 to 1:43 | 2, 3 and 5 |
| Heavy sword and piercing gun | 1:21 to 1:25 | 2, 4 and 7 |
| Two heroes, so twice the health | 2:04 to 2:08 | 8 to 10 between them |

In its first gear a careless bot loses one fight in four and a middling one hardly ever. In better gear every bot wins every time. The boss is stuck for about a fifth of the fight, and that is where about 40% of the harm is done.
