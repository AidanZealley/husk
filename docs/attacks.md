# The hero's attacks

A press cuts at once, and pressing again goes on with the chain. Another button is the weapon's **heavy attack**, which the code calls its **signature**. Dust pays for it: see [skills.md](skills.md) for the bar, the buttons and what each is worth.

Until 26 December 2026 it was gathered by holding the attack button. Aidan found that it left you standing in the open for too long and could be used without end, so now it is one press at full strength, and costs something.

Problem class: an action with an end, and blows that go on after the hand that struck them is done. Patterns: the **state machine the hero already has**, with a signature as one more value of `hero.action`, and a **list of timed strikes** beside the shots, which `step` alone moves on. So nobody can be striking and cutting at once, and nothing has to be kept in step. All numbers are in `src/sim/weapons.ts`.

| Weapon | Heavy attack | Lands after | What it is for |
| --- | --- | --- | --- |
| Worn sword | Clean Line | 0.12 s | Getting through a crowd. Its price is where you end up |
| Hookfang | Undertow | Pulls at 0.12 s, rips at 0.44 s | Bringing scattered enemies together |
| Oathbreaker | Oathwings | 0.14 s | Reaching the back of a line from a safe place |
| Houndstooth | Upheaval | 0.3 s | Breaking up a big group. The slowest, and the hardest blow there is |

## State

| State | Only writer | Readers |
| --- | --- | --- |
| `input.attack`, `input.heavy`: the button went down since the last step | Whoever plays: `Controls`, a bot, a tool | `step` |
| What the button went down for: walking, going up to an enemy, or striking. Only for click-to-move and fingers | `Press` in `press.ts` | Only itself |
| `hero.loadout.signature`: which one is in hand | The hero's own turn, from `input.equip`. `classesOf` works that out | The hero's own turn, bots, pictures |
| `hero.buffer`: a press that came a moment early | `remember` and the hero's own turn. A wound clears it | The hero's own turn |
| `hero.action`: `swing` with its place in the chain, `signature` with which one and how long ago | The hero's own turn. `hurtHero` puts them out of it | Everything that draws, plays sounds or gives inputs |
| `hero.combo`: which blow comes next, for half a second | The hero's own turn | The same |
| `run.strikes`: what outlives the hand. `cuts` that hang on whoever was run past, and a `front` that goes out along the floor | `signature` adds one. `moveStrikes` in `strikes.ts` alone moves them on, notes whom they have reached, and ends them | `signatures/view.ts` |

Worked out when asked, never stored: whether a wound would break it off (`isSteady`), whether they are safe because it has not landed yet (`isSure`), whether a hero is on the run of a Clean Line (`isRunning`), and all the light on the hero and the blade.

## What must always hold

1. A press is never late. A cut starts at once, and so does a heavy attack.
2. Nothing repeats by itself. One press is one blow.
3. A heavy attack is paid for as it begins, and nothing can hurt the hero until it lands. After that they can be hurt, and are open until its time is up.
4. The heavy sword's owner is `steady`: a wound hurts, and they go on with what they are doing.
5. A strike reaches each enemy once, never through a wall, and ends by itself, whatever becomes of the hero.
6. The same seed and inputs give the same run.

## Choices

- **Whoever a Clean Line cuts hangs still until it opens.** Otherwise they would hit back in the beat before, at a hero who has just run past them. A boss does not hang, and the hero slides off round it, because nobody may end up inside one.
- **Clean Line opens to both sides**, so a shield in front counts for as much as it does against a slam.
- **Undertow hardly hurts with its first turn.** All of it is in the second, so pulling a crowd together and missing it is worth nothing.
- **All of them cut thrown orbs out of the air**, as every swing does.
- **Each begins low**, because both swords are carried low. Upheaval is one long pull from the hip, over the head and down.
