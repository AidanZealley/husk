# The Iron Stag

The boss of the Overgrown Works. It lies in the last hall and its dungeon is the inside of it. Pictures of the plan are in `sheets/stag-*.png`. It shares everything with [the Doorkeeper](doorkeeper.md) that is not named here.

The Doorkeeper asks **when** to strike. The stag asks **where**.

## The fight

**Stage 1, held by the hill.** Only its head, neck and forelegs are free. It cannot walk, and turns only as far as the hill lets it.

| Attack | The player sees | Answer |
| --- | --- | --- |
| Rake | It lays its antlers on the ground. A wide red band with a bare middle | Back, or in under its chin. Then an antler sticks: strike the head |
| Roots, then sprouts | Both hooves up. Five red lines, and sometimes six more between them | Stand between, and move over once |
| Paw | One hoof up. A small red circle under its chin | Out from under it |
| Call | It bellows. A few hounds or briarlings rise. Never while any are left | Deal with them, or fight on among them |

**Uproot**, once, at half health: a long red ring, everyone near is thrown clear, and it steps out of the hill.

**Stage 2, free.**

| Attack | The player sees | Answer |
| --- | --- | --- |
| Run | Head down. A lane as wide as it is, most of the hall long. Sometimes twice | Aside. If it meets a wall it hangs there with its ribs open |
| Rear | It stands up and its heart is bare. A red ring fills | Strike the heart and get out before it comes down, or stay out |
| Toss | Antlers low. A red fan ahead of it | Back, or round to its side |
| Kick | A red circle behind it | Away from its heels |

**The end.** Its heart slows and stops, its eyes go out, it lies down and stays there, and flowers open on it. Whoever it called goes with it.

## State model

Problem class: a second boss. Pattern: the same **state machine and tables of data** as the Doorkeeper. What differs from boss to boss is one row of `BOSSES` in `foes.ts`, its rows of `ATTACKS`, and its rows of `MOVES` in `boss.ts`. The simulation never asks which boss it is.

Nothing new is stored. `foe.action`, `foe.stage`, `foe.quarry` and its group mean what they do for the Doorkeeper, with the same writers.

Worked out when asked:

- **Where it can be hit, and what that counts for**: `partsOf(foe)`, circles that follow from its stage and what it is doing. A blow counts by the best part it touches (`struckAt`). Everyone else is one circle that counts for 1. The solid ones are what nobody can walk through.
- **How far it can turn and where home is**: `bound` in its numbers, and `denOf(area)`. While bound no wall moves it, because it lies in one.
- **Whom it called**: whoever else is of its group.
- **That it lies there dead**: its group is clear, and there is no boss.

What must always hold, besides the Doorkeeper's list:

1. What is red is what hurts, so a safe middle (`hole`) and several lines at once (`lanes`) are in the numbers that both the warning and the blow read.
2. The way out opens only when it and everyone it called are gone, because they are one group, and they go when it does.
3. A lost fight takes back whoever it called as well.
4. Only while it rears, or hangs in a wall, does its heart count.
