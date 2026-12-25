# The hero's attacks

A press cuts at once, and pressing again goes on with the chain. Its last blow is a light one that goes all round. Holding the button gathers instead, and letting go is a leaping slam, as strong as it was gathered.

Problem class: one button with a tap and a hold. Pattern: the **state machine the hero already has**. Gathering and the slam are two more values of `hero.action`, so nothing can be gathering and cutting at once, and nothing has to be kept in step. All numbers are in `src/sim/weapons.ts`.

## State

| State | Only writer | Readers |
| --- | --- | --- |
| `input.attack`: the button went down since the last step. `input.hold`: it is still down | Whoever plays: `Controls`, a bot, a tool | `step` |
| What the left button went down for: walking, going for an enemy, or striking. Only for click-to-move and fingers | `Controls` in `input.ts` | Only itself |
| `hero.buffer`: a press that came a moment early | `remember` and the hero's own turn. A wound clears it | The hero's own turn |
| `hero.action`: `swing` with its place in the chain, `charge` with how long it has been gathered, `slam` with how strong it was let go | The hero's own turn in `step.ts`. `hurtHero` puts them out of it | Everything that draws, plays sounds or gives inputs |
| `hero.combo`: which blow comes next, for half a second | The hero's own turn | The same |

Worked out when asked, never stored: how strong a gathering is (`powerAt`), the numbers of the blow in hand (`blowOf`), whether a wound would break it off (`isSteady`), and all the light on the hero, which is read from the action for every picture.

```
free ──press──▶ swing ──press──▶ swing ──▶ …
                  │ still held when it could chain
                  ▼
               charge ──let go──▶ slam ──its time is up──▶ free
                  │ let go too soon, a dash, a wound, leaving
                  ▼
             free, with the chain where it was / dash / hurt
```

## What must always hold

1. A press is never late. The cut it starts does not wait to see whether the button stays down.
2. Nothing repeats by itself. One press is one cut, however long it is held.
3. A press that is waiting goes before a hold, so someone who presses fast never gathers by accident.
4. Every `charge` event is followed by exactly one end, because a held hum plays between the two: `swing` with `n: 'slam'` when it is let go, `down` or `dead` when they fall, and `uncharge` for everything else, leaving the area with it too. `charged` comes at most once in between.
5. The slam cannot be left once it is let go. Being open after it is what it costs.
6. The heavy sword's owner is `steady`: a wound hurts, and they go on gathering, swinging or slamming.
7. The same seed and inputs give the same run. The held button is part of the input, and never read anywhere else.

## Choices

- **Letting go too soon does nothing**, and the next press goes on with the chain. A slow tap must not turn into a blow that nobody asked for.
- **What a hold means with click-to-move, and for a finger:** the press decides, once, what the button is for until it is let go. On the floor it is for walking, and the hero follows. On an enemy, or with Shift, it is for striking: they cut, and holding on gathers, facing wherever the cursor goes. On an enemy too far off they walk there first, cut once, and then gather. So a hero on their way never starts to gather because an enemy came under the cursor.
- **No dash out of a slam.** Until it is let go a dash is free, and drops everything that was gathered.
