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

Problem class: one enemy with several attacks. Pattern: the **state machine every enemy already has**, with the attack as part of the state. The boss is a `Foe` in `run.foes`, so blows, shots, pauses, finds, groups and doors treat it as they treat anyone. No second list, no boss object beside the run, and no flags.

`foe.action` is one value:

| State | What it is | Ends when |
| --- | --- | --- |
| `move` | **Choosing.** Walks at its hero and rests. Holds `last`, the attack it follows | It has rested, sees its hero and an attack fits |
| `windup` + `attack` | **Warning.** Follows its hero, then holds still for the last stretch | The time is up |
| `strike` + `attack` | **Landing.** The only state that hurts anyone | The time is up, or a charge hits a wall |
| `stuck` + `attack` | **Stuck.** Cannot move, turn or guard, and takes double harm | `time` is up |
| `recover` + `attack` | Gets the door back in hand | The time is up |
| `dying` | No health left. Can neither hurt nor be hurt, and still blocks | 1.9 s, and then it is gone from the run |

| State | Only writer | Readers |
| --- | --- | --- |
| `foe.action` | `moveFoes` in `horde.ts` moves it on, and `hurtFoe` in `harm.ts` starts `dying`. The same two as for every enemy | Harm, renderer, sound, bots |
| `foe.quarry`: whom it is after | `moveFoes` | Its own turn |
| `foe.hp` | `wound` in `harm.ts` | Health bar |
| Its group: asleep, awake or clear | `moveGroups`, and `startBossAgain` when everyone fell | Doors, finds, the fight |
| Heroes being pushed out of its body | `keepOut` in `step.ts`, once a step, after everything has moved | None |
| How it looks: pose, fade between poses, steps, burning away | `BossView` in `src/render/boss/view.ts` | Nobody else |

Worked out when asked, never stored:

- The numbers of the attack in hand: `specOf(foe)`. Everything that reads an enemy's numbers (the warning on the floor, the blow, dodging bots) is right for the boss without asking which attack it is.
- Where a blow falls: `middleOf(foe)`. It is ahead of the body for the wedge, and the body itself for everything else.
- Whether its front is up (`guarding`), what blocks heroes (`bodyOf`: its body, and the door while it is wedged in the floor), and whether the way out is open.

What must always hold:

1. What is red is what hurts. The warning, the blow and the bots' idea of it come from the same numbers, and nothing hurts outside `strike`.
2. A warning stops moving before it lands, for at least the last 0.27 s.
3. It is stuck, or open, after every attack. Being stuck always ends by itself.
4. Nobody is hurt by it once its health is gone, and it takes no more harm.
5. No hero who stands is left inside its body or the wedged door, and none is ever pushed into a wall.
6. The way out opens when it is gone, because its group is then clear. There is no other rule for it.
7. Nothing asks how many heroes there are.
8. A crowd never makes two of it: a partner doubles its health (as for elites) and not its number.

## Around the fight

- **It sleeps until its crowd is beaten.** It stands by the way out in plain sight and ignores the rabble. `after` on its group says whose death wakes it. Striking it wakes it early.
- **A lost fight starts again.** When everyone has fallen and someone stands up at the start, the boss is whole again and back at its place. Closing the page in the middle does the same.
- **It gives health back.** An orb falls from it at each quarter of its health lost, because nobody else is there to drop any.
- Its health is the large bar for elites at the top, first and a little bigger. Its name shows as it wakes.
- **Rams get stuck too.** An ordinary or crowned ram that charges into a wall or a pillar goes into the same `stuck` state, for as long and at the same double harm as the boss. `moveFoes` puts them there in one line for everyone who charges.
- It needs no sounds of its own yet: `voiceOf` in `src/app/combat/cues.ts` lends it a brute's and a ram's.

## How hard it is

From `pnpm pace 12 boss`. A bot is about 1.9 times as fast as Aidan, so times are given for him.

| | Time | Hits taken |
| --- | --- | --- |
| Everyday sword, usual gear | 1:56 to 2:02 | 2 for a careful bot, 3 or 4 for a middling one, 6 for a careless one |
| Everyday sword, good gear | 1:38 to 1:43 | 2, 3 and 5 |
| Heavy sword and piercing gun | 1:21 to 1:25 | 2, 4 and 7 |
| Two heroes, so twice the health | 2:04 to 2:08 | 8 to 10 between them |

In its first gear a careless bot loses one fight in four and a middling one hardly ever. In better gear every bot wins every time. The boss is stuck for about a fifth of the fight, and that is where about 40% of the harm is done.
