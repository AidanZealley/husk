# Inventory and crafting

Status: built in December 2026, for what Aidan asked for on the 26th. Where it disagrees with [upgrades.md](upgrades.md) or [camps.md](camps.md), this is newer.

- **Things are single items.** Each find stays a thing of its own until it is dismantled. Nothing merges or melts by itself.
- **What is worn is what counts**, for armour, damage and a set's gift. A set gives its gift when all of it is worn.
- **The inventory** opens anywhere, also on a dive. It compares, equips and dismantles.
- **Crafting** makes one thing better, at the camp's smith and nowhere else. One press, one upgrade.

## Problem class and patterns

| Problem | Pattern | Why |
| --- | --- | --- |
| Things that are worn, carried or gone | **Every thing is in exactly one container.** `worn` holds the thing itself and not a pointer to it. Equipping swaps two things | A thing can't be worn twice or worn and dismantled, and no pointer can lead to something gone. The hands can't be empty, because their type has no null |
| Spending materials | **One event that checks, pays and gives** in the same step of the reducer | Nothing to give back, nothing half done |
| "What would this change?" | **Compare two profiles**: the one there is, and the one there would be | One function answers for equipping, for taking off and for tempering. The words can never disagree with the rules |
| The show at the smith | **A timeline worked out from one number**, started after the event | It can be skipped at any moment, because nothing waits for it |
| Moving about with a controller | **Lists and a grid moved through by counting**, and one button for each action | Nothing is guessed from where something is on the screen |
| A camera, a filter and words that must agree on what is looked at | **One value that says where the player is**, and everything else worked out from it every frame | Nothing has to be told to follow, so a press half way through a move only changes where it ends |

## State

```ts
type Thing = { id: number; kind: Item; temper: Level; fresh?: true }
type Profile = {
  worn: Record<Slot, Thing | null> & Record<Hand, Thing>
  carried: readonly Thing[]
  made: number            // how many things there have been, which numbers the next one
  ore, scrap, cores: number
  now, past, stall, open  // as they are
}
```

`owned`, `shown`, `gift` and `bag` go. Things of one kind can differ later by a new field on `Thing`.

| State | Only writer | Readers |
| --- | --- | --- |
| `worn`, `carried`, `made` | `apply` | `equipped` (look, arms, strength), both screens, the trader |
| `ore`, `scrap`, `cores` | `apply` | Crafting, the trader |
| `now`: `away`, `camp`, or the `dive` with what was found on it | `apply` | `temper` and `buy`, which are refused anywhere but `camp`. The title |
| `Inventory.view`: the `whole` hero, one place `open` (which, what it was opened from, and whether it is asked about dismantling), or `clearing` the bag out, with the `marks` of what would go. `Inventory.at`: what is looked at, a carried thing by its number or a place | `Inventory` | Its page, and through `place` and `trying` the camera and the hero |
| `Portrait`: what the camera is on, how far the hero was dragged round, and what they have on of what is looked at | `Portrait` | The stage, which draws one view and glides to it from wherever it was |
| `Crafting.view`: the `whole` of it, or one place `open`, and what was `made` there, if it is still being shown, and for how long. `Crafting.at`, as in the inventory | `Crafting` | Its page, the anvil and the camera on it, the smith, the hero |

Worked out when asked, never stored: the stacks of the bag, what is spare and why, armour, damage, which gift is in use, what is better or weaker, what something dismantles into, what can be paid for.

### Events

| Event | Does | Refused |
| --- | --- | --- |
| `find` | Makes a thing, or adds a material. It puts itself on if that place is bare and nothing is carried for it. The back of a suit made to have no cloak stays bare, so `?practice=` keeps its suit | Twice for one find |
| `equip { id }` | Swaps it with what is worn there | It isn't carried |
| `takeOff { place }` | Moves it to what is carried | A hand, or a bare place |
| `dismantle { ids }` | Takes all of them out of what is carried, and pays once | Any of them isn't carried. Then nothing happens at all |
| `temper { id, to }` | Raises something worn or carried | Away from the camp, too little, or `to` isn't its next step |
| `buy` | As now | Away from the camp, or too little |
| `seen { id }` | It is no longer new | |

### Must always hold

1. A thing is in one place, once. Its number is never used again.
2. Only `dismantle` makes a thing go away, and it can't reach anything worn.
3. Both hands always hold something.
4. Tempering and trading happen only at the camp. `apply` asks `now`, not which screen is open.
5. Whatever is drawn after a press can be skipped, and changes nothing that is owned.
6. Going round always loses: buying or tempering something and then dismantling it never brings back what it cost.

### What runs at the same time

The page steps the run or shows a screen, never both. With a friend the run goes on under the inventory, so a find can arrive while it is open. Both screens ask for the profile every frame, and each names things by their number, so nothing that arrives moves what is looked at. What arrives while the bag is being cleared out is never marked, so nothing goes that was not seen. A friend who starts a dive while somebody is at the smith closes that screen. Everything there was paid for in one step or not at all.

A dive that waits is never ended without a word. **Single player** on the title says where each saved game is and goes on with it, and **Multiplayer** says that starting there ends it. A save closed at the camp opens as `away`.

## Inventory

Aidan chose this layout from drawings on the 26th of December 2026. The hero stands in the place they are in and fills the left half, with what they wear in two columns beside them. The bag is a grid on the right half. What is looked at is described under it, in few words.

**The whole view** shows all of that. **An open place** is close up: the camera goes to that part of the body, the bag shows only what fits there, and the room it leaves sets what is looked at beside what is worn. It says one name, one number against another, and one line of what that means in a fight. A set's gift that is won or lost goes before anything else in that line, because nothing else there would tell of it. No line or arrow leads from the gear to the body.

| | Controller | Keys | Pointer |
| --- | --- | --- | --- |
| Move | Stick or pad. From the left column to the right one, to the bag, and back | Arrows, WASD | Press it |
| Open a place | A on what is worn, which goes to the best there is to put there. A on something in the bag opens its place and stays on it | Enter | Press either |
| In an open place: wear it, or take it off if it is what is worn | A | Enter | Its button, or press it again |
| Dismantle one | X | X | Its button |
| The next place | LB, RB | Q, E | The two buttons over the bag |
| Clear out the bag, in the whole view, and once more to do it | Y, Y | G, G | Its button |
| While clearing out: keep it, or don't | A | Enter | Its button, or press it again |
| Back | B | Esc | Its button |

- **Copies are one tile with how many there are.** `stacksOf` in `src/profile/stacks.ts` works that out from the single things of the profile. What is stronger than what is worn comes first, with an arrow, and then the strongest. New things have a dot until they were looked at.
- **The look stays with the thing.** Once worn it is looked at where it is worn, so the same button takes it off again. A hand can only swap what it holds, so there the button is not shown for what is in it.
- **X takes one of a stack**, and the look stays there. What is spare goes at once. It asks about what is worth keeping, and says why it is.
- **Empty slots** fill up four rows of the bag, so that it reads as one. It holds any number of things, and scrolls.
- **The hero tries on what is looked at**, once no direction is held, the look has rested for 0.15 s and the camera is there. Cutting them anew costs a slow machine a tenth of a second, which would be seen in anything that moves.

### Clearing out

Aidan found marking things by hand fiddly, and could not tell what was safe to dismantle. So **the game sorts and the player checks**. `src/profile/spare.ts` has the one rule: a thing is spare when something else that is owned does its job. That is something for the same place that fights in the same way, is at least as good now, and would be at least as good with every temper on both. Of two that are just as good, what is worn stays, and then the oldest.

- Clearing out therefore always leaves something for each thing that is no worse, now or later. A test holds that for hundreds of bags.
- The best sword and gun of each way of fighting always stay. So does the first of a better kind, however little it is tempered.
- Owning a whole set in the bag means nothing. Only wearing it does.

The button in the whole view says how many things are spare and what they give, before it is pressed. Pressed, it shows those already marked, above what is worth keeping. That view is the question, so the same button does it. The name, the temper, the number and one line of why are there for whatever is looked at. **A** changes one mind and leaves everything where it is, so A again takes it back. The reason is worked out beside all that stays, so marking the one thing that made another spare turns that other's line into a warning. Something tempered that would go has a `!` on it, and the heading counts them.

As worth is counted now, the first temper of a kind is as good as the last of the kind before it (Hound at 1 has 5 armour, and so has Leather at 5). So a better kind is never weaker, only as good at worst. The rule and its words don't depend on that.

### The camera

`SHOTS` in `src/app/portrait.ts` has a line for each place: how far round the hero is turned, and how much is in sight round it. Where it is comes from the hero's own joints (`spots` in `hero.ts`), and for a sword or a gun from its two ends, so any stance, weapon and body is framed by the same line. The back turns them round. Dragging turns them by hand until another place is opened.

### The layout, for whatever comes next

`.stand` in `style.css` is the hero's side, the columns, the bag and the words. Everything in it is as large as in the drawings, 1440 by 810, in one unit `--u` that grows and shrinks with the window, so it fits any window of that shape without rules of its own. An upright phone has a drawing of its own, with the hero above and the bag below. `COLUMNS` in `inventory.ts` says which place is where. The right one has room for two more, a skill and a spell. The smith can take over `.stand`, `Tiles`, `stacksOf` and `Portrait.show` as they are.

## Crafting

Laid out as the inventory is, so that whoever knows one knows the other. Aidan chose it from drawings on the 26th of December 2026, for now. Skills and spells will have a teacher of their own.

**The whole view** has the anvil where the hero stands in the inventory, with what is looked at on it, what is worn on both sides and what is carried in the grid. A green arrow is on everything there is enough for, except what is spare. It opens on the best of those, what is worn first. Under the grid is a name, its temper, and one line: ready, what it is short of, or as good as it gets.

**An open place** is close up: everything there is for that place, with what is worn first and a line under it. Beside it are how much better the next temper makes it, what that means in a fight, and what it will look like. In front of the anvil lies what it takes, as a heap with a number under it. As much of the heap is grey as is missing and its number is gold and says how much, as in "25 more", and where to find it takes the place of the look. **Forge** is dim then.

The piece is shown as it is. The next temper is told in words, because side by side 2 is hard to tell from 1, and what 5 looks like is worth finding out.

| | Controller | Keys | Pointer |
| --- | --- | --- | --- |
| Open a place, on what is looked at | A | Enter | Press it |
| Forge it | A | Enter | Its button only, because it costs something |
| The next place there is anything for | LB, RB | Q, E | The two buttons over the grid |
| Back, and out | B | Esc | Its button |

After the press the materials fly onto the anvil, the smith strikes once for each temper above the first, and the hero turns once with it on. Any press skips to the end, and until it is over no press buys anything.

| Reaching | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- |
| About | 2.5 s | 3.5 s | 4.5 s | 7 s, with the dark before the light and the bell |

## What is heard

Nothing waits for a sound, and what is heard is worked out from the same show and the same events. Every sound is in `SCREENS` and `FINDS` of `src/app/combat/layered/table.ts`.

- **The smith**: the materials run in, each blow is a little higher, and the last blow is the piece itself. 2 is a clean ring, 3 has chimes running down it, 4 a core that hums on, and at 5 the room is drawn empty for as long as the dark lasts, until the light. All of it is one voice, so whatever comes next lets go of what still rings. A press that skips goes straight to the last sound, and at 5 to the light.
- **Gear**: leather, plate, a blade and a gun each go on their own way. Dismantling is metal, or a screw and a light going out for a gun, and many at once is one bigger sound of each.
- **Moving about** is a fingertip on wood, softer still while the stick is held. "Not enough" is two soft knocks.
- **Finds** land and go in as what they are. A prize that is held up has three notes that lead into its chord.

## Materials

A sword is compared with another kind of sword by what each does swung without a pause, because one blow of a slow weapon proves nothing. Another kind of gun is only said to be different.

**Ore** for armour and swords. **Scrap** for guns, and later for skills and spells. **Core fragments** are the rare one. Every number is in one table, `ECONOMY`, in `src/profile/economy.ts`. What fights leave is part of the simulation and stays in `PAYS`.

| | |
| --- | --- |
| Reaching 2, 3, 4, 5 | 10, 40, 60 and a core fragment, 150 and 9 core fragments. In ore or scrap, by what it is made of |
| Dismantling something as made | 15 of what it is made of. At the 10 that a copy used to be worth, everything from Leather at 3 on came a dive later, because a copied gun no longer gives ore |
| Dismantling something tempered | The same, and half of what its tempers cost, rounded down |
| A camp | The ore it gave before, and `PAYS.scrap` scrap |

`pnpm climb` measures the pace. Dives until each step, for the middle one of 20 careful players and of 24 middling ones, in December 2026:

| | Leather whole | All of it at 3 | Doorkeeper beaten | Hound whole |
| --- | --- | --- | --- | --- |
| Careful, before all this | 2 | 3 | 4 | 7 |
| Careful, now | 2 | 3 | 4 | 7 |
| Middling, before | 2 | 4 | 9 | 12 |
| Middling, now | 2 | 3 | 9 | 12 |

Nine core fragments in place of three and a heart changed none of these, because no step here asks for temper 5.

One scrap a camp brings the gun to temper 2 after the first dive. From about the fourth dive on scrap is left over, which is what skills and spells are to be made with.

## Several saved games

Aidan asked for these on the 27th of December 2026, to play in another style or with other people. Problem class: files, of which one is open. Pattern: **a fixed set of places and one pointer**. Nothing is copied or moved when another is played, so nothing can be lost by it.

| What | Its one writer | Readers |
| --- | --- | --- |
| Each saved game, and when it was last played | The `Save` of the page that plays it | The list on the title (`Save.all`) |
| Which one is played (`husk.slot`) | `Save.choose` and `Save.remove` | The next `Save`, when the page loads |
| What the page was loaded again for (`husk.next`) | `become` in `main.ts` | The same file, once, and then it is gone |
| Which page of the title is open | `Front` | The styles |

1. A `Save` is one game for as long as its page lives. After `choose` it writes nothing more, whatever the page still does on its way out.
2. One tab holds the lock for all of them, so two tabs never play two games at once. That could change if anyone needs it.
3. A new game only goes where nothing is written. With all four taken there is no New game until one is deleted.
4. The list never draws a place. It says where a dive was left, and only playing it finds out whether it can go on.
5. One that cannot be read is not in the list, and its place counts as taken.

The one saved game there used to be is the first place, and the one that starting over set aside is the second, so both are simply there. **Multiplayer** shows whom you bring, and pressing that opens the same list.

## Saves from before

Version 8 becomes version 9. Each heart becomes the six core fragments it was made of. One found on a dive that goes on counts as the prize that is there now, so it can't be taken twice.

Version 7 becomes version 8. Everything owned and everything in the bag becomes a thing at its temper. In each place the strongest is put on. In the hands it is what was held, unless there is a stronger one that fights in the same way. Nothing is dismantled. A dive in progress goes on.

**One thing is lost:** the tenth that pieces lying about used to add. For whoever has all of Hound at 1 and Leather at 4, blows hurt about 10% more than before.
