# The hero's attacks

A press cuts at once, and pressing again goes on with the chain. Holding the button gathers instead, and letting go is the weapon's **signature**, as strong as it was gathered.

Problem class: one button with a tap and a hold, and blows that go on after the hand that struck them is done. Patterns: the **state machine the hero already has**, with gathering and signatures as two more values of `hero.action`, and a **list of timed strikes** beside the shots, which `step` alone moves on. So nothing can be gathering and cutting at once, and nothing has to be kept in step. All numbers are in `src/sim/weapons.ts`.

| Weapon | Signature | What it is for |
| --- | --- | --- |
| Worn sword | Clean Line | Getting through or out of a crowd. Its price is where they end up |
| Hookfang | Undertow | Bringing scattered enemies together |
| Oathbreaker | Oathwings | Reaching the back of a line from a safe place |
| Houndstooth | Upheaval | Breaking up a big group. The slowest, and the hardest blow there is |

## State

| State | Only writer | Readers |
| --- | --- | --- |
| `input.attack`: the button went down since the last step. `input.hold`: it is still down | Whoever plays: `Controls`, a bot, a tool | `step` |
| What the button went down for: walking, going up to an enemy, or striking. Only for click-to-move and fingers | `Press` in `press.ts` | Only itself |
| `hero.loadout.signature`: which one is in hand | The hero's own turn, from `input.equip`. `classesOf` works that out | The hero's own turn, bots, pictures |
| `hero.buffer`: a press that came a moment early | `remember` and the hero's own turn. A wound clears it | The hero's own turn |
| `hero.action`: `swing` with its place in the chain, `charge` with how long it has been gathered, `signature` with how strong it was let go and how long ago | The hero's own turn. `hurtHero` puts them out of it | Everything that draws, plays sounds or gives inputs |
| `hero.combo`: which blow comes next, for half a second | The hero's own turn | The same |
| `run.strikes`: what outlives the hand. `cuts` that hang on whoever was run past, and a `front` that goes out along the floor | `signature` adds one, as it is let go. `moveStrikes` in `strikes.ts` alone moves them on, notes whom they have reached, and ends them | `signatures/view.ts` |

Worked out when asked, never stored: how strong a gathering is (`powerAt`), whether a wound would break it off (`isSteady`), whether a hero is on the run of a Clean Line (`isRunning`), and all the light on the hero and the blade, which is read from the action for every picture.

```
free ──press──▶ swing ──press──▶ swing ──▶ …
                  │ still held when it could chain
                  ▼
               charge ──let go──▶ signature ──its time is up──▶ free
                  │                   └──▶ a strike, which goes on by itself
                  │ let go too soon, a dash, a wound, leaving
                  ▼
             free, with the chain where it was / dash / hurt
```

## What must always hold

1. A press is never late. The cut it starts does not wait to see whether the button stays down.
2. Nothing repeats by itself. One press is one cut, however long it is held.
3. A press that is waiting goes before a hold, so someone who presses fast never gathers by accident.
4. Every `charge` event is followed by exactly one end, because a held hum plays between the two: `signature` when it is let go, `down` or `dead` when they fall, and `uncharge` for everything else, leaving the area with it too. `charged` comes at most once in between.
5. A signature cannot be left once it is let go, and the hero can be hurt all through it. Being open for half a second after it is what it costs.
6. The heavy sword's owner is `steady`: a wound hurts, and they go on gathering, swinging or letting go.
7. A strike reaches each enemy once, never through a wall, and ends by itself, whatever becomes of the hero.
8. The chain is what it was. Nothing here changes a number, a pose or an effect of it.
9. The same seed and inputs give the same run. The held button is part of the input, and never read anywhere else.

## Choices

- **Letting go too soon does nothing**, and the next press goes on with the chain. A slow tap must not turn into a blow that nobody asked for.
- **What a hold means with click-to-move, and for a finger:** the press decides, once, what the button is for until it is let go. On the floor it is for walking, and the hero follows. On an enemy, or with Shift, it is for striking: they cut, and holding on gathers, facing wherever the cursor goes. On an enemy too far off they walk there first, cut once, and then gather. So a hero on their way never starts to gather because an enemy came under the cursor.
- **Whoever a Clean Line cuts hangs still until it opens.** Otherwise they would hit back in the beat before, at a hero who has just run past them. A boss does not hang, and the hero slides off round it, because nobody may end up inside one.
- **Clean Line opens to both sides**, so a shield in front counts for as much as it does against a slam.
- **Undertow hardly hurts with its first turn.** All of it is in the second, so gathering a crowd and missing it is worth nothing.
- **All of them cut thrown orbs out of the air**, as every swing does.
