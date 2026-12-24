# Two heroes in one run

Status: prototype, not merged. It answers one question for Aidan: is fighting beside a friend fun, or just a mess? There is no networking. The second hero is a bot.

Problem class: a fixed-step simulation with several players. Pattern: **deterministic lockstep.** `step(run, inputs, tune)` takes one input for each hero, in the order of `run.heroes`, and is still the only writer. A bot, a friend on another machine and the player are the same thing to it: a source of inputs. This is what rollback needs later, because each machine can then run everything and send only inputs.

One hero is a list of one. Nothing in the simulation asks how many there are, or which is "ours". Which hero the player is belongs to the page: `ME` in `main.ts`, passed to whatever draws, listens or saves.

## State

| State | Only writer | Readers |
| --- | --- | --- |
| `run.heroes`: every hero, in an order that never changes. Its length is fixed before the first step, by `newRun` and `join` | `step` | Enemies, renderer, interface, bots |
| `hero.held`, `foe.held`: seconds of hit pause left for that body alone | `hold` in `harm.ts` starts one, and the body's own turn in `step` runs it down | The body's own turn, renderer |
| `hero.action` when it is `dead`: `helped`, how long someone has stood close | `helpUp` in `step.ts` | Interface, bots |
| `hero.gathers`: whether finds come to this hero. Fixed at the start | Nobody | `finds.ts` |
| `foe.quarry`: which hero it is after | `moveFoes` in `horde.ts` | The enemy's own turn, the limit on attackers |
| `shot.by`: whose shot it is. Fixed when fired | `fire` | Damage, colour |
| `run.fight.heroes`: where each stood when the fight began and the least they have had since | `followFight` in `step.ts` | `mark` in `dive.ts` |
| Double monsters and tougher elites | Nobody: `together(tune)` works them out from the sliders, and the run only sees a `Tune` | `step` |
| What the partner means to do: who it is after, which attacks it has spotted, when it may strike again | The bot in `partner.ts` | Only itself. It reads the run and gives an input |
| Who plays which hero | `main.ts` | `main.ts` |

Worked out when asked, never stored: whether everyone is down (`allDown`), whether the way down can be taken, and where the partner is on the screen.

## What must always hold

1. The same seed and the same inputs give the same run, however many heroes there are.
2. A run with one hero plays as it did before, apart from hit pauses. `test/partner.test.ts` compares it with the old code.
3. A hit pause holds only bodies in the clash. Time, shots, and everyone else go on.
4. An enemy after a hero who falls, or is not there, is after somebody standing, if anybody is.
5. The limit on attackers counts for each hero apart.
6. A red area hurts everyone in it, whoever the attack was meant for.
7. The run is lost only when everyone is down at once. Nobody leaves an area while someone is down.
8. The partner never writes to the run. Taking it away leaves one hero's input missing and nothing else.

## The rules, in a sentence each

- **Whom an enemy chases:** the nearest hero, and it changes its mind only between attacks, when another is much nearer or its own has fallen.
- **Getting up:** stand by a fallen friend for two seconds and they rise with part of their health. Step away and it runs back.
- **Health on the floor** goes to whoever is hurt.
- **Leaving:** one hero at an exit or a way down takes everyone, once nobody is down.
