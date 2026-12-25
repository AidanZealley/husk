# Two heroes in one run

Status: prototype, not merged. It answers one question for Aidan: is fighting beside a friend fun, or just a mess? There is no networking. The second hero is a bot.

Problem class: a fixed-step simulation with several players. Pattern: **deterministic lockstep.** `step(run, inputs, tune)` takes one input for each hero, in the order of `run.heroes`, and is still the only writer. A bot, a friend on another machine and the player are the same thing to it: a source of inputs. This is what rollback needs later, because each machine can then run everything and send only inputs.

One hero is a list of one. Nothing in the simulation asks how many there are, or which is "ours". Which hero the player is belongs to the page: `ME` in `main.ts`, passed to whatever draws, listens or saves.

## State

| State | Only writer | Readers |
| --- | --- | --- |
| `run.heroes`: every hero, in an order that never changes. Its length is fixed before the first step, by `newRun` and `join` | `step` | Enemies, renderer, interface, bots |
| `hero.held`, `foe.held`: seconds of hit pause left for that body alone | `hold` in `harm.ts` starts one, and the body's own turn in `step` runs it down | The body's own turn, renderer |
| `hero.action`: one value that says how they are. Standing (`free`, `swing` and so on), `down` for `t` seconds with `done` of the `need` that saves them, or `dead` for `t` seconds | `step`. The hero's own turn runs the time, `hurtHero` fells them, `wound` in `harm.ts` fills `done`, and `returnFallen` in `step.ts` gets them up or lets them die | Enemies, renderer, interface, bots |
| `run.lives`: how many deaths there may still be, shared by everyone | `returnFallen` | `isOver`, interface |
| `run.fight.falls`: how many times someone went down in this fight. Gone with the fight, so a new one starts afresh | `followFight`, from the step's own events | `hurtHero`, which fixes `need` at the moment of the fall |
| `hero.gathers`: whether finds come to this hero. Fixed at the start | Nobody | `finds.ts` |
| `foe.quarry`: which hero it is after | `moveFoes` in `horde.ts` | The enemy's own turn, the limit on attackers |
| `shot.by`: whose shot it is. Fixed when fired | `fire` | Damage, colour |
| `run.fight.heroes`: where each stood when the fight began and the least they have had since | `followFight` in `step.ts` | `mark` in `dive.ts` |
| Double monsters and tougher elites | Nobody: `together(tune)` works them out from the sliders, and the run only sees a `Tune` | `step` |
| What the partner means to do: who it is after, which attacks it has spotted, when it may strike again | The bot in `partner.ts` | Only itself. It reads the run and gives an input |
| Who plays which hero | `main.ts` | `main.ts` |

Worked out when asked, never stored: whether the delve is over (`isOver`: no lives, or nobody standing), whether someone stands (`stands`), how long they can still be saved or are still gone (`secondsLeft`), whom the camera follows (the player, or whoever is left while they are down or dead), whether the way down can be taken, and where the partner is on the screen.

## What must always hold

1. The same seed and the same inputs give the same run, however many heroes there are.
2. A run with one hero plays as it did before, apart from hit pauses. `test/partner.test.ts` compares it with the old code.
3. A hit pause holds only bodies in the clash. Time, shots, and everyone else go on.
4. Between attacks, every enemy is after somebody standing, if anybody is. One that has begun an attack finishes it.
5. The limit on attackers counts for each hero apart.
6. A red area hurts everyone in it, whoever the attack was meant for.
7. Someone is only ever `down` while somebody else is awake to fight and somebody else stands. A blow that fells the last one standing leaves them `dead`, so a lone hero falls exactly as before, with no rule of its own for that, and never costs a life.
8. The partner never writes to the run. Taking it away leaves one hero's input missing and nothing else.

## The rules, in a sentence each

- **Whom an enemy chases:** the nearest hero, and it changes its mind only between attacks, when another is much nearer or its own has fallen.
- **Health on the floor** goes to whoever is hurt.
- **Leaving:** one hero at an exit or a way down takes everyone, once nobody is down. The dead come along, with their time as it was.
- **Hit pauses:** whoever was struck stops for as long as the blow is heavy. Whoever struck stops for one short beat as the blade first bites, once for each swing, however many it hits or kills. Nobody else stops, and shots never stop whoever fired them.

## Falling

Settled by Aidan on 2026-12-24. You save a friend by fighting.

1. **Down.** A fallen hero has 20 seconds. Every hit their partner lands fills a meter, from anywhere on the map. If it fills in time they get up where they fell, with half their health, two seconds of safety and a push that clears a little space. If nothing is left awake to fight, they get up at once.
2. **Dead.** If the time runs out, the team loses one of its three shared lives. The dead hero comes back beside their partner after 5 seconds, with half their health. This is a plain wait, the same everywhere, and never depends on a room or a camp being cleared.
3. **The delve ends for both** when the third life is lost, or when neither hero is standing. Everything found is kept.

The details:

- The meter counts harm done, but no more than the health an enemy had left. Harm to an elite counts five times (`PRIZED`). Without that a crowd filled the meter five times as fast as a lone elite, and no one size suited both.
- Each fall in the same fight, by either hero, makes the next meter half as big again (`HARDER`).
- Enemies ignore anyone down or dead, and neither wakes a sleeping group. The limit on attackers stays what it was for whoever is left.
- **Nobody leaves an area while someone is down.** Aidan's rule was to take them along with their time as it was. But beyond a door nothing is awake, and with nothing left to fight they would get up at once, so walking out would be the best way to save anyone. It holds a door shut for 20 seconds at most.
- On screen, time is always a number, and on the floor a thin white ring that runs out. The meter is always a bar, and on the floor a disc that grows until it meets the ring. None of it is red.

## In this mode only

- The sliders under Partner: how many monsters (double), how tough elites are (double), how good the partner is, the seconds down, the harm it takes to save someone, the seconds dead and the lives. `together` folds the first two into the ordinary ones.
- The dungeon takes both down, with the partner as they were. `carry` in `run.ts` brings everyone's health, the lives and the wait of the dead into the next area.
- Finds go to the player's bag. The partner hits and withstands as much as the player's gear allows.
- The dive is not kept. Closing the page ends it, and starting one gives up a dive left half way, as starting any dive does.
- `makePartner` is the partner and `makeBot` the stand-in player for tests. Both read the run and return an input.

## What rollback would trip over

Playing online was built since, in another way: see [online.md](online.md). It sends the whole run instead of relying on both machines agreeing, so most of this list no longer matters.

Nothing here is fixed. It is a list for whoever adds the network.

1. **Arithmetic that browsers may round differently.** `Math.sin`, `cos`, `atan2`, `asin` and `hypot` are used in some fifty places in `src/sim/`, and the standard lets each engine round them its own way. Chrome and Safari could drift apart within seconds. Either everyone uses the same engine, or these need versions of our own in `math.ts`, where plain arithmetic and `Math.sqrt` are exact everywhere.
2. **Sliders.** `tune` is an argument of every step, so both machines need the same one. It has to be fixed when the dive begins, or travel with the inputs. The sword trial (`trial.feel` in `weapons.ts`) is a setting the simulation reads from outside the run, and needs the same.
3. **What an input carries.** `equip` and `strength` come from each player's own profile. They are part of the input, so they must be sent too, at least when they change.
4. **Copying a run.** Rolling back means keeping copies. A run is plain data apart from `area`, which never changes and can be shared. `structuredClone` of one with 170 enemies takes about 0.4 ms on the VM, as long as a heavy step, so copying every step doubles the simulation's cost. Fewer copies or one written by hand would do.
5. **Doing the same step twice** gives its events again. Sound, sparks, camera shakes, finds and the page's own records are all driven by events, so they may only follow steps that are certain, or must be recognised as already shown.
6. **The renderer remembers bodies by id,** and starts afresh whenever it is given another run object. A rolled-back run has to be written into the same object.
7. **Bots remember things outside the run** (which attacks they noticed, when they last looked). Over a network a bot must run on one machine and send its inputs like anyone else.
8. **The profile and `Dive`** belong to one player. Who gets a find, and whether a friend's dive is saved, is undecided.
9. **Speed.** Rolling back eight frames runs sixteen steps at once. At the worst moment with double the monsters that is about 40 ms on Aidan's MacBook, if it is as slow as we think.

## What bots measured

December 2026, `pnpm pace partner` and `pnpm pace alone`. Bots do not measure fun.

**Falls in a big crowd.** The player is felled with at least 25 enemies near, and the partner starts with all, half or a quarter of its health. 36 falls for each row, played on until the player stands or the delve is over.

| Partner's skill | What it does | Saved | Seconds until saved, half / nine in ten | Dies and comes back | Delve over |
| --- | --- | --- | --- | --- | --- |
| 0.25 | fights | 92% | 6.7 / 10.9 | 6% | 3% |
| 0.55 | fights | 92% | 5.9 / 7.9 | 6% | 3% |
| 0.9 | fights | 92% | 7.1 / 10.2 | 8% | 0% |
| 0.55 | circles, and shoots when there is room | 6% | 20.2 | 56% | 39% |
| 0.55 | only circles | 0% | | 39% | 61% |

Beside one lone elite with double health the player is always saved: half the time within 6 to 10 seconds, and nine times in ten within 13.

**Whole dives in the zone,** with double the monsters. 48 for each skill, shared between careless, middling and careful players.

| Partner's skill | Ended early | Player's falls that were saved |
| --- | --- | --- |
| 0.25 | 17% | about half |
| 0.55 | 4% | all, of about eight |
| 0.9 | 4% | about seven in ten |

A dive takes about 4:20, the partner has about 40% of the kills, and nobody waited longer than 50 seconds, which was 20 down and 30 dead. (These numbers were measured with 30 seconds dead. Aidan found that too long, so it is now 5.) In whole dives saving someone takes longer, 8 to 14 seconds for half of them. A doubled camp melts within seconds, so most falls come late, when only a few tough enemies are left to hit.

Alone, the hit pauses made the zone harder: before, everyone stood still for 18% of every fight. A careless bot now falls 0.6 times a dive instead of 0.2, a middling one 0.2 instead of 0.1, and a careful one no more than before.
