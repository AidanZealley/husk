# The wardrobe and the forge

Status: asked for by Aidan on 2026-12-26, in place of the bag, which did both and explained neither. Prices, what a temper is worth and the balance are as they were ([upgrades.md](upgrades.md)).

- **The wardrobe** answers one question: what am I wearing? It opens anywhere. It spends nothing.
- **The forge** makes one thing better, at the camp's smith and nowhere else. It takes a held button, so that nobody tempers by accident and everybody sees what it took.

## Problem class and patterns

| Problem | Pattern | Why |
| --- | --- | --- |
| Spending things with a held button that may be let go | **A single commit point.** The hold is a preview that belongs to the screen. One event to the profile's reducer pays and raises in the same step, when the last material is in | Nothing has to be given back, because nothing was taken. No refund can be forgotten |
| What the forge is doing | **State machine**, one value with a `kind` | Filling, striking and wearing can never be true together |
| What is on the screen | **A view worked out from the profile and what is chosen**, painted again only when one of them changed | No screen keeps a copy of what is owned |
| Moving about with a controller | **A cross of two lists.** Up and down change the place, left and right what is in it | Every direction means one thing, so nothing is guessed from where buttons are |

The hold is not a new state in the profile and not an event with a beginning and an end. Two events would have needed a third for every way a hold can break off.

## State

| State | Only writer | Readers |
| --- | --- | --- |
| `profile.now`: where the character is. `away` (title, end screens, arena), `camp`, or `dive` with how far it got and what was found. **One value, so nobody is at the camp and on a dive at once** | `apply`: `begin`, `enter` and `find` in a dive, `end`, `camp`, `leave` | `temper`, `heart` and `buy`, which are refused anywhere but `camp`. The title. The page, when it makes the run |
| `profile.owned`, `ore`, `cores`, `hearts` | `apply` | Both screens, the trader, `equipped` |
| `profile.fresh`: things owned and not looked at yet | `apply`: `find` adds the first of a kind, `seen` takes away | The marks in the wardrobe, the number on its button |
| `gain`, beside each find of a dive: what it did for its kind | `apply`, in `find` | The line when it is picked up, the end of the dive |
| `place` and `item`, what is being looked at | The screen itself, `Wardrobe` or `Forge` | What the hero tries on, or what lies on the anvil |
| `Forge.work`, what the forge is doing | `Forge` | The moulds, the anvil, the smith, the hero |
| `Controls.grip`: what holds the button on the screen, if anything: a pointer, a key or the controller's A | `Controls`. A fresh press begins it. Letting go, a lost window, a lost controller and leaving the screen end it | `Forge.tick`, once a frame |
| What is on the anvil: two shapes and the light of each | `Bench` in the renderer, from what `Forge` shows | The pipeline |

Worked out when asked, never stored: whether something can be paid for, what is still missing, what a temper changes, what the smith could do now (`forgeable`), which piece protects.

### `Forge.work`

```
choosing { load }          0 is empty moulds, 1 is all in
   │  held: load rises. let go: it falls back, faster. Choosing something else empties it
   │  load reaches 1  →  THE COMMIT: one `temper` or `heart` event
   ▼
striking { made, t }       one blow for each temper reached. Only drawn
   ▼
wearing { made, t }        the hero turns once with it on, and numbers count up. Only drawn
   ▼
choosing { load: 0 }
```

`made` is what the event did: the thing, and the profile before it. Any fresh press while striking or wearing goes straight to `choosing`. A heart has no `wearing`.

### When materials are spent

At one instant: the frame in which `load` reaches 1. `apply` checks the place, the cost and the step, pays and raises, and `Save` writes that to storage before the frame goes on.

| What happens | During the hold | After it |
| --- | --- | --- |
| The page is closed or crashes | Nothing was spent | The temper is saved. Only the show is lost |
| The window loses focus | `grip` ends. The page stands still, and what was in runs out again when it is back. It takes a new press to go on | The show waits, and goes on |
| The controller drops out or runs flat | `grip` ends in the next frame, and what was in runs out | The show goes on |
| Another thing is chosen, or the screen is left | The moulds are empty at once | Any press ends the show |
| Storage is full | As ever | It counts, and is written with the next change that fits (`behind`) |

Must always hold:

1. **Nothing is spent until the last of it is in**, and then all of it at once. The numbers that fall during a hold are only shown.
2. **Only at the camp.** `apply` asks `profile.now` and not which screen is open. The title is not the camp, and neither is a dive.
3. **One hold, one temper.** The event names the step it is for (`to`), so one that comes twice changes nothing the second time. The next needs a new press.
4. **Whatever is drawn can be skipped** and changes nothing about what is owned.
5. **A find is owned from the moment it is picked up.** No event leaves one waiting, so none can be forgotten.
6. No event lowers a temper or takes away anything owned.
7. **Nothing at the forge is red**, and nothing in it makes a shader: both shapes on the anvil are made with the stage and use the hero's own material.

### What runs at the same time

The page's frame loop steps the run or a screen, never both. With a friend the shared run goes on under the wardrobe, and what they find may change the profile. Both screens ask for the profile each frame, so they see it.

## Saves from before

A save with things still in its bag loses nothing: they are kept in the order they were found, by the same rules as pressing Keep all. Copies raise to temper 2, and melt into 10 ore after that. The first of each kind is marked as new.

Loose copies no longer exist, so the trader has no spares to buy. They fetched exactly what melting gives.

## The wardrobe

| | Controller | Keys | Pointer |
| --- | --- | --- | --- |
| Change the place | Up, down | Up, down, W, S | Press it |
| Look at a piece | Left, right | Left, right, A, D | Press it |
| Wear it | A | Enter, Space | Press it again, or its button |
| Wear all there is of its set | X | X | Its button |
| Use its set's gift | Y | G | Its button |
| Leave | B, View | Esc, Tab | Done |

What it says of a piece is always against what is worn there now. **Your best piece for each place protects you, whatever you show**, so for armour that is nearly always "only looks change", and it says which piece protects.

## The forge

The same cross, so there is one thing to learn. The list has one more line, **a heart**, which is made of six cores with the same hold. Improving spells can be another line one day.

| Reaching temper | Hold | Then | In all |
| --- | --- | --- | --- |
| 2 | 1.2 s | 2 blows and a turn | About 4 s |
| 3 | 1.8 s | 3 blows | About 5 s |
| 4 | 2.4 s | 4 blows | About 6.5 s |
| 5 | 3 s | 5 blows, the dark before the light, and the bell | About 9 s |
| A heart | 1.8 s | 1 blow | About 2.5 s |

## Sounds to be made

It uses what there is: ore and cores as they are picked up, the smith's hammer, the bell of a dungeon's prize. These would be better, in order:

1. **Ore pouring** into a mould for as long as it is held, held by a voice, so that letting go stops it. It should rise as the mould fills.
2. **A core locking in**: a short heavy click with a note, one step higher for each.
3. **A heart lighting**: a breath in and a low hum that stays until the first blow.
4. **All of it running back** when let go: short and soft, never a failure.
5. **The smith's blow**, large and near, in five strengths. The one there is was made to be heard from across the camp.
6. **The last blow at 5**, before the bell.
