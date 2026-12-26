# The hero's attacks

A press cuts at once, and pressing again goes on with the chain. Another button is the weapon's **heavy attack**, which the code calls its **signature**. Dust pays for it: see [skills.md](skills.md) for the bar, the buttons and what each is worth.

Until 26 December 2026 it was gathered by holding the attack button. Aidan found that it left you standing in the open for too long and could be used without end, so now it is always at full strength, and costs something. Later that day they missed being able to aim it, so it goes off when its button is let go: a tap goes at whoever is ahead, and holding on aims it. Holding makes nothing stronger.

Problem class: an action with an end, and blows that go on after the hand that struck them is done. Patterns: the **state machine the hero already has**, with a signature as one more value of `hero.action`, and a **list of timed strikes** beside the shots, which `step` alone moves on. So nobody can be striking and cutting at once, and nothing has to be kept in step. All numbers are in `src/sim/weapons.ts`.

| Weapon | Heavy attack | Lands after | What it is for |
| --- | --- | --- | --- |
| Worn sword | Clean Line | 0.12 s | Getting through a crowd. Its price is where you end up |
| Hookfang | Undertow | Pulls at 0.12 s, rips at 0.44 s | Bringing scattered enemies together |
| Oathbreaker | Oathwings | 0.14 s | Reaching the back of a line from a safe place |
| Houndstooth | Upheaval | 0.3 s | Breaking up a big group |
| Any heavy sword | Millstone | Turns at 0.3, 0.65 and 1.0 s | A crowd that has closed in on every side. You can walk with it |
| Any heavy sword | Headsman | 0.36 s | One great enemy. The hardest blow there is, and hardly anything to a crowd |

## State

| State | Only writer | Readers |
| --- | --- | --- |
| `input.attack`, `input.heavy`: one was asked for since the last step. `input.readies`: a heavy attack is being aimed | Whoever plays: `Controls`, a bot, a tool | `step` |
| Whether the heavy attack's button is up, down since when, or let go | `Draw` in `draw.ts` | Only itself |
| `hero.readies`: where they are aiming one, if they are free and have the dust. They turn to `aim` and walk slowly | The hero's own turn | `reach.ts`, the pose, the light on the blade |
| What the button went down for: walking, going up to an enemy, or striking. Only for click-to-move and fingers | `Press` in `press.ts` | Only itself |
| `hero.loadout.signature`: which one is in hand | The hero's own turn, from `input.equip`. `classesOf` works that out | The hero's own turn, bots, pictures |
| `hero.buffer`: a press that came a moment early | `remember` and the hero's own turn. A wound clears it | The hero's own turn |
| `hero.action`: `swing` with its place in the chain, `signature` with which one and how long ago | The hero's own turn. `hurtHero` puts them out of it | Everything that draws, plays sounds or gives inputs |
| `hero.combo`: which blow comes next, for half a second | The hero's own turn | The same |
| `run.strikes`: what outlives the hand. `cuts` that hang on whoever was run past, a `front` that goes out along the floor, and one that does the end of it `again`. A higher level is only more of these: `as` says which one a front is | `signature` adds one. `moveStrikes` in `strikes.ts` alone moves them on, notes whom they have reached, and ends them | `signatures/view.ts` |

Worked out when asked, never stored: whether a wound would break it off (`isSteady`), whether they are safe because it has not landed yet (`isSure`), whether a hero is on the run of a Clean Line (`isRunning`), and all the light on the hero and the blade.

## What must always hold

1. A press is never late. A cut starts at once, and a heavy attack as its button is let go.
2. Nothing repeats by itself. One press is one blow.
3. A heavy attack is paid for as it begins, and nothing can hurt the hero until it lands. After that they can be hurt, and are open until its time is up.
4. The heavy sword's owner is `steady`: a wound hurts, and they go on with what they are doing.
5. A strike reaches each enemy once, never through a wall, and ends by itself, whatever becomes of the hero.
6. The same seed and inputs give the same run.

## Choices

- **Only the attack itself stops what shows red**, breaks a shield and gives the gun its charge. What comes of itself after it, at levels 2 and 3, and the second turn of a Millstone, only hurt and push. The blow is called an `echo`.
- **A Headsman that was tapped picks who it goes to, and one that was held goes where it was pointed.** `unleash` knows which by `hero.readies`, which still stands in the step the button is let go.
- **On a controller the left stick aims a heavy attack**, because the thumb that holds Y is the one the right stick needs. It looks for no target then, and stays where it was pointed until the attack is over, even if the stick is let go with the button.
- **A dash calls it off**, and nothing is paid until it goes. A cut or a shot in between does not: it goes on being aimed after.
- **What it would reach is drawn on the floor** by `reach.ts`, from `floorOf` in `signatures.ts`. A test holds that against who is really struck. The floor does what the attack is about to do, each in its own way, and never with a clean outline: Aidan chose that over a brushed and a burning edge. A new kind of heavy attack has to say its shape there before it compiles.
- **Whoever a Clean Line cuts hangs still until it opens.** Otherwise they would hit back in the beat before, at a hero who has just run past them. A boss does not hang, and the hero slides off round it, because nobody may end up inside one.
- **Clean Line opens to both sides**, so a shield in front counts for as much as it does against a slam.
- **Undertow hardly hurts with its first turn.** All of it is in the second, so pulling a crowd together and missing it is worth nothing.
- **All of them cut thrown orbs out of the air**, as every swing does.
- **Each begins low**, because both swords are carried low. Upheaval is one long pull from the hip, over the head and down.
