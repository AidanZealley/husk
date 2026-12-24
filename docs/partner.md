# Two heroes in one run

Status: prototype, not merged. It answers one question for Aidan: is fighting beside a friend fun, or just a mess? There is no networking. The second hero is a bot.

Problem class: a fixed-step simulation with several players. Pattern: **deterministic lockstep.** `step(run, inputs, tune)` takes one input for each hero, in the order of `run.heroes`, and is still the only writer. A bot, a friend on another machine and the player are the same thing to it: a source of inputs. This is what rollback needs later, because each machine can then run everything and send only inputs.

One hero is a list of one. Nothing in the simulation asks how many there are, or which is "ours". Which hero the player is belongs to the page: `ME` in `main.ts`, passed to whatever draws, listens or saves.

## State

| State | Only writer | Readers |
| --- | --- | --- |
| `run.heroes`: every hero, in an order that never changes. Its length is fixed before the first step, by `newRun` and `join` | `step` | Enemies, renderer, interface, bots |
| `hero.held`, `foe.held`: seconds of hit pause left for that body alone | `hold` in `harm.ts` starts one, and the body's own turn in `step` runs it down | The body's own turn, renderer |
| `hero.action`: up, or `dead` for `t` seconds. The time left is `backIn(hero, tune)`, worked out from the slider | The hero's own turn in `step`; `hurtHero` fells them and `getUp` in `step.ts` lifts them | Enemies, renderer, interface, bots |
| `hero.gathers`: whether finds come to this hero. Fixed at the start | Nobody | `finds.ts` |
| `foe.quarry`: which hero it is after | `moveFoes` in `horde.ts` | The enemy's own turn, the limit on attackers |
| `shot.by`: whose shot it is. Fixed when fired | `fire` | Damage, colour |
| `run.fight.heroes`: where each stood when the fight began and the least they have had since | `followFight` in `step.ts` | `mark` in `dive.ts` |
| Double monsters and tougher elites | Nobody: `together(tune)` works them out from the sliders, and the run only sees a `Tune` | `step` |
| What the partner means to do: who it is after, which attacks it has spotted, when it may strike again | The bot in `partner.ts` | Only itself. It reads the run and gives an input |
| Who plays which hero | `main.ts` | `main.ts` |

Worked out when asked, never stored: whether the delve is over (`allDown`: nobody is up), how long until someone is back up (`backIn`), whom the camera follows (the player, or whoever is left while they are down), whether the way down can be taken, and where the partner is on the screen.

## What must always hold

1. The same seed and the same inputs give the same run, however many heroes there are.
2. A run with one hero plays as it did before, apart from hit pauses. `test/partner.test.ts` compares it with the old code.
3. A hit pause holds only bodies in the clash. Time, shots, and everyone else go on.
4. Between attacks, every enemy is after somebody standing, if anybody is. One that has begun an attack finishes it.
5. The limit on attackers counts for each hero apart.
6. A red area hurts everyone in it, whoever the attack was meant for.
7. A fallen hero gets up when their time is up and somebody else is standing. The run is lost the moment nobody is. A lone hero never gets up by themselves, with no rule of its own for that. Nobody leaves an area while someone is down.
8. The partner never writes to the run. Taking it away leaves one hero's input missing and nothing else.

## The rules, in a sentence each

- **Whom an enemy chases:** the nearest hero, and it changes its mind only between attacks, when another is much nearer or its own has fallen.
- **Getting up:** stay alive for eight seconds after your friend falls and they get up where they lie, with half their health and room to breathe. If you fall first, it is over.
- **Health on the floor** goes to whoever is hurt.
- **Leaving:** one hero at an exit or a way down takes everyone, once nobody is down.
- **Hit pauses:** whoever struck, whoever was struck and nobody else stops for the moment of the blow.

## In this mode only

- The sliders under Partner: how many monsters (double), how tough elites are (double), how good the partner is, and how long a fall lasts. `together` folds the first two into the ordinary ones.
- The dungeon takes both down, with the partner as they were. That cost one argument to `delve`.
- Finds go to the player's bag. The partner hits and withstands as much as the player's gear allows.
- The dive is not kept. Closing the page ends it, and starting one gives up a dive left half way, as starting any dive does.
- `makePartner` is the partner and `makeBot` the stand-in player for tests. Both read the run and return an input.

## What rollback would trip over

Nothing here is fixed. It is a list for whoever adds the network.

1. **Arithmetic that browsers may round differently.** `Math.sin`, `cos`, `atan2`, `asin` and `hypot` are used in some fifty places in `src/sim/`, and the standard lets each engine round them its own way. Chrome and Safari could drift apart within seconds. Either everyone uses the same engine, or these need versions of our own in `math.ts`, where plain arithmetic and `Math.sqrt` are exact everywhere.
2. **Sliders.** `tune` is an argument of every step, so both machines need the same one. It has to be fixed when the dive begins, or travel with the inputs.
3. **What an input carries.** `equip` and `strength` come from each player's own profile. They are part of the input, so they must be sent too, at least when they change.
4. **Copying a run.** Rolling back means keeping copies. A run is plain data apart from `area`, which never changes and can be shared. `structuredClone` of one with 170 enemies takes about 0.4 ms on the VM, as long as a heavy step, so copying every step doubles the simulation's cost. Fewer copies or one written by hand would do.
5. **Doing the same step twice** gives its events again. Sound, sparks, camera shakes, finds and the page's own records are all driven by events, so they may only follow steps that are certain, or must be recognised as already shown.
6. **The renderer remembers bodies by id,** and starts afresh whenever it is given another run object. A rolled-back run has to be written into the same object.
7. **Bots remember things outside the run** (which attacks they noticed, when they last looked). Over a network a bot must run on one machine and send its inputs like anyone else.
8. **The profile and `Dive`** belong to one player. Who gets a find, and whether a friend's dive is saved, is undecided.
9. **Speed.** Rolling back eight frames runs sixteen steps at once. At the worst moment with double the monsters that is about 40 ms on Aidan's MacBook, if it is as slow as we think.

## What bots measured

Ten dives each, December 2026. Bots do not measure fun.

| Monsters | Player | Home | Time | Partner's kills | Falls, player and partner |
| --- | --- | --- | --- | --- | --- |
| normal | middling | 100% | 3:36 | 40% | 0.0 and 0.0 |
| double | careless | 90% | 4:18 | 39% | 0.5 and 0.3 |
| double | middling | 100% | 4:22 | 40% | 0.1 and 0.4 |
| double | careful | 100% | 4:29 | 42% | 0.2 and 0.3 |

With 25 or more enemies near, the partner lasts the eight seconds nearly always, whatever its skill: 100% with full health, 98 to 100% with half, 90 to 100% with a quarter (42 falls for each). A hero runs at 6.4 and most enemies at 2 to 3.5, so whoever only wants to stay alive can. The clock is a threat to someone who goes on fighting.

Alone, the hit pauses made the zone harder: before, everyone stood still for 18% of every fight. A careless bot now falls 0.6 times a dive instead of 0.2, a middling one 0.2 instead of 0.1, and a careful one no more than before.
