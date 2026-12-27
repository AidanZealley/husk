# Skills

Status, 26 December 2026: **steps 1 to 5 are built**: the bar, six heavy attacks, three spells, learning them from the teacher for trophies, and three levels of each. Whether Headsman stays is for Aidan to say. Until then no region teaches it, so only `?everything=1` to `5` has it. To bring it in, add it to `teaches` of the Works in `regions.ts` and take it out of `WAITING` in `skills.test.ts`. Where this disagrees with [spells.md](spells.md) or [forge.md](forge.md), this is newer.

**The game in one line:** the dead release dust, dust fills one bar, and the bar pays for heavy attacks (a quarter or half of it) or a spell (all of it).

## In short

- **Dust** flies in by itself. Whoever was tougher held more. About two camps fill the bar.
- **A heavy attack** is one press, or a hold to aim it, and lands almost at once when the button is let go. A quick sword's costs a quarter of the bar, a heavy sword's costs half and is bigger.
- **A spell** is a heavy attack from further off. It takes the whole bar. You have one beside your gun.
- **Skills are different, not better.** All of one kind are worth about the same dust, and differ in how they are played. A new zone adds choices. Levels are how a skill you like gets better.
- **The teacher**, new in the camp, teaches them and raises their levels for **trophies**, which elites and bosses leave.
- The sword's temper still says how hard everything hits, so nothing is paid for twice.

## Dust: the state model

**Class of problem:** one resource, earned in one way and spent in several. **Pattern:** an account. One number, one place that adds, one that takes, and it never goes below nothing or above full. What it buys is the **state machine the hero has**: `signature` and `cast` are values of `hero.action`, so nobody does both. In the code a heavy attack is called a signature.

| State | Only writer | Readers |
| --- | --- | --- |
| `hero.dust`, a share of a full bar, from 0 to 1 | `src/sim/dust.ts`: `release` adds, `pay` takes. A new area is given what was carried in | The hero's own turn, bots, the bar on the screen |
| `input.heavy`, `input.cast`: pressed since the last step | Whoever plays | `step` |
| `hero.action: signature`, with only which one and for how long | The hero's own turn | Everything that draws, sounds or plays |
| `pad.loaded`: the trigger belongs to the spell until it is let go | `Pad`, as it is looked at | `padInput` |
| `run.strikes`: what goes on after the hand is done | The attack or spell adds one, `moveStrikes` moves and ends it | What is drawn of it, bots |

Two things are worked out when asked and never stored: where a spell would land (`whereTo`, for the mark on the floor and again for the cast), and how much dust somebody still holds (`dustIn`).

**What an enemy holds is its health** in the table in `foes.ts`, times `dust` in its line. That is 1 for everybody but the two bosses, whose numbers bring them to about four bars. The one slider is `healthToFill`: how much health the dead had between them for a full bar, 180. So one that is made tougher by a slider, a region or a friend gives no more dust than before.

| Holds | Share of a bar |
| --- | --- |
| Husk, briarling, acolyte, owl | 1/60 |
| Mite, wasp | 1/360 |
| Bloat, toad, hound, choir, doe | about 1/40 |
| Shield, tortoise, charger, boar | about 1/20 |
| Brute, bear | 1/11 |
| An elite | 2.2 times its kind, so about a fifth for a brute |
| Doorkeeper, Iron Stag | 4 whole bars |

**Everyone lets go of it as they die, and only a boss with every blow**, in proportion to the health it took. So going in to strike a boss pays at once, and the bar isn't dead in a fight with only one enemy.

**What must always hold**

1. Every enemy gives what it held once, however it dies: by a blow, a bomb, a burning floor or its boss.
2. Each hero has a bar of their own, and all of them get everything.
3. Nothing is paid without enough. Asking anyway makes a soft sound and breaks nothing off.
4. **What is paid for happens.** A heavy attack is paid for as it begins, and from then until it lands nothing can hurt the hero or put them out of it. A spell is paid for as it leaves the hand, a tenth of a second after the press, so whatever breaks it off before then costs nothing.
5. One press is one attack. Nothing repeats, and holding makes nothing stronger. A held heavy attack is only aimed: see `attacks.md`.
6. LB alone changes nothing in the run. Only RT does, and a trigger that has cast never goes on to shoot until it is let go.
7. The mark is where it goes.
8. The simulation has the dust at once. Seeing it fly in is only a picture, so a press is never refused because of it.
9. Closing the page never gives more than playing on would. The save keeps the least dust there was since the fight began, as it does with health.

A dive begins with half a bar, so there is something to press in the first camp.

## Buttons

| | Heavy attack | Spell | Gun | Dash |
| --- | --- | --- | --- | --- |
| Controller | Y | Hold LB, right stick, RT | Right stick, RT | A, LT |
| Keys and mouse | E, at the cursor | R, at the cursor | Right click, Q | Space |
| Touch | Its button | Its button, at whoever is ahead | A second finger | As before |

While LB is held a mark on the floor shows where the spell would go, dim if there is too little dust. Letting go of LB does nothing and costs nothing. With no spell, LB does nothing. A press for either waits up to 0.4 s for the hand to be free.

## What a whole bar buys

Built: four quick heavy attacks, two heavy ones, or one spell. `pnpm worth` spends a bar on people who stand still, and counts the harm in plain cuts.

| | How it is played | One alone | 12 close | 12 all round | 12 in a line |
| --- | --- | --- | --- | --- | --- |
| 4 × Clean Line | You run through them | 16 | 73 | 44 | 82 |
| 4 × Undertow | Pulls them together | 16 | 64 | 74 | 52 |
| 4 × Oathwings | From a little way off | 16 | 65 | 53 | 69 |
| 2 × Upheaval | A widening row ahead of you | 16 | 134 | 84 | 140 |
| Arc Lash, level 1 | Loose crowds, and one alone | 30 | 150 | 150 | 150 |
| Gyre, level 1 | Drags them together, then shuts | 17 | 204 | 204 | 204 |
| Cinderfall, level 1 | One spot, a beat later | 17 | 204 | 153 | 204 |

**A heavy attack does all its harm only to the nearest few** (`full` in `weapons.ts`: 5 or 6 for a quick sword, 8 for a heavy one). Everyone past them is thrown as before and takes a quarter (`pastTargets`). Aidan played the Works with an Upheaval that killed tens at once, for half of what an Arc Lash cost that struck six, so saving up for a spell made no sense. Such a kill also paid for the next one. Each skill has sliders for its harm, its cost and how many it strikes, and what they say is what the simulation reads.

Bots through the Works as far as the stag with the heavy sword, 32 dives each, good to about 9 either way (`pnpm survive works leather4 hound1 weapon=heavy signature=upheaval`, with `spell=lash1 spends=spell` for the last):

| | Leather at 4, mashes | careful | Hound at 1, mashes | careful |
| --- | --- | --- | --- | --- |
| Upheaval, before | 25% | 81% | 81% | 97% |
| Upheaval now | 13% | 66% | 56% | 97% |
| Only Arc Lash now | 9% | 50% | 84% | 94% |

The two tables below are from before this.

What counts is whether it helps somebody live. Bots played 48 zones from a seed up to the Doorkeeper, with nothing on (`pnpm survive new`). The numbers are how many got there, and are good to about 7 either way.

| Dust goes into | Careful | Mashes, and presses it whenever it is lit |
| --- | --- | --- |
| Nothing | 42% | 10% |
| Clean Line | 77% | 31% |
| Undertow | 79% | 27% |
| Oathwings | 79% | 35% |
| Upheaval, with a heavy sword | 69% | 23% |
| Arc Lash 1 | 60% | 6% |
| Gyre 1 | 56% | 21% |
| Cinderfall 1 | 67% | 6% |

- **Spending dust well is worth about 35 points**, and which attack you like hardly matters.
- **A spell is worth a little less**, for being safe at a distance.
- **A masher still loses** two times in three. Before dust it was four in five.
- For that, enemies hit harder: `enemyDamage` went from 1.3 to 1.5. Whoever never uses a heavy attack notices it: 42% now, 77% before.
- A bar fills about every two camps, with either sword.
- **With both to spend on, bots hardly ever cast.** Heavy attacks take the bar down a quarter at a time, so it is seldom full. Somebody who wants a spell has to save up for it. Whether that is a good choice to have, or means a spell is never chosen, only playing will tell.

### Bosses

Careful bots, 48 fights each (`pnpm pace boss`). A masher never beats the Doorkeeper.

| Gear, at temper | Wins before dust | Wins now | A win takes |
| --- | --- | --- | --- |
| Doorkeeper, Leather at 2, 3, 4 | 31, 69, 81% | 27, 69, 94% | 0:36 at 3, before 0:57 |
| The same at 3, heavy sword | 81% | 65% | 0:34 |
| Iron Stag, Hound at 2, 3, 4 | 27, 60, 92% | 23, 79, 100% | 0:43 at 3, before 0:54 |
| The same at 3, heavy sword | 75% | 69% | 0:37 |

- **A slow sword earns as much dust as a quick one:** 7.0 and 6.5 bars a minute from the Doorkeeper, 6.5 and 6.0 from the stag. They do about the same harm.
- **Spells are good against a boss.** At level 1, Arc Lash wins 88% against the Doorkeeper and 92% against the stag, Gyre 67 and 63%, Cinderfall 71 and 67%. At level 3 all are between 79 and 100% (24 fights each). If Arc Lash feels like the only answer to a boss, its harm comes down first.

### Whole careers

Bots who use heavy attacks beat the Doorkeeper on their 4th dive if they are careful and on their 5th if they are middling (`pnpm climb 6`). It was meant to be about 5 and 8, so for them the game is not harder now, in spite of the harder blows.

### In better gear

Mashing pays more in armour, now as before. 32 zones each, as far as the boss:

| | Mashes, before | Mashes now | Careful, before | Careful now |
| --- | --- | --- | --- | --- |
| Crypt, Leather at 1 | 53% | 59% | 91% | 91% |
| Works, Leather at 4 | 3% | 9% | 50% | 72% |
| Works, Hound at 1 | 34% | 56% | 75% | 97% |

## Levels

Three for each skill, and none is only a wider version of the one before. All are built.

| | 1 | 2 | 3 |
| --- | --- | --- | --- |
| **Arc Lash** | Strikes ten times | Comes back through them and stuns the last | Forks in two, through sixteen |
| **Gyre** | Drags them together, then claps | Swallows what they throw, and is wider | Holds them helpless before the clap |
| **Cinderfall** | One falls | Three, marching away from you | The last is huge, and the floor burns |
| **Clean Line** | Every cut opens at once | Your shadow runs back through them | A last cut crosses the first |
| **Undertow** | Hooks them in, then rips | Reaches further, and stuns whoever is left | The tide comes in again by itself |
| **Oathwings** | One pair flies out | They turn, and fly back to you | A second pair flies out behind you, and comes back as well |
| **Upheaval** | One row of teeth | Teeth come up all round you too | A second row follows the first |
| **Millstone** | Three turns, each wider | Each turn pulls them in for the next | The blade's light goes round once more, wider still |
| **Headsman** | One great blow | The floor cracks on, through whoever is behind | If it kills, half of its dust comes back |

**What a level adds to a heavy attack happens by itself**, after the hand is done, so nothing about the press, its length or when you are safe changes with it. That is why it is a shadow that runs back and not you: running back yourself was the plan, but it needed a press of its own with a time to it. Each is a `Strike` that follows the first, with a share of its harm (`then` in `weapons.ts`), and only the attack itself gives the gun its charge, breaks a shield or stops an attack that shows red. What follows did all that too at first, and a masher in the Works then lived three to seven times as often. The floor shows what the attack itself will reach while it is aimed, and not what follows.

## Which skills, and where

A new zone adds one or two choices, and may favour another kind than the last. It never adds a better one, and nothing learned before is wasted.

| | Quick swords | Heavy swords | Spells |
| --- | --- | --- | --- |
| **Known from the start** | Clean Line | Upheaval | None |
| **Crypt**: crowds that come up close | Undertow | Millstone | Arc Lash, Gyre |
| **Overgrown Works**: open country and great beasts | Oathwings | Headsman | Cinderfall |

The teacher has a card for everything from the start, and those of a zone you haven't reached are dark and only say where they are taught. Later: Choir's Shell, which helps against a boss, and Rime. Both have to be worth a whole bar.

### Millstone: when they are all round you

- **What you do:** press, and the sword goes round three times with you in the middle. You steer, at half your walking speed.
- **How it moves:** low and level, hanging back against the weight. The third turn is the widest and ends with the point in the floor.
- **Numbers:** turns land at 0.3, 0.65 and 1.0 s, and you are free at 1.4 s. They reach 3.6, 3.8 and 4.2 m. All three together do what one Upheaval does. The first two hardly push anyone, so that they are still there for the last.
- **Its price:** you are safe only until the first turn lands, as with every heavy attack. After that a wound hurts and doesn't stop you. The first turn and the third stop an attack that shows red. The second only hurts and pushes.

### Headsman: for one great enemy

It was made around gathering, which moved the spot further off. Now a tap finds its own spot, and holding points at one. **Aidan wants to try it before saying yes.**

- **What you do:** tap, and you leap up to 5 m at the nearest great enemy that way, over whoever stands between, or at whoever is nearest to where you point. Hold to choose the spot yourself, and it goes exactly there. On a controller that is as far as it goes, the way you point.
- **How it moves:** the blade goes up over the back as you leave the floor. One long leap, and a dead stop as it lands.
- **Numbers:** lands at 0.36 s, free at 1.1 s. Half as much harm again as an Upheaval, but only within 1.1 m. Everyone else within 3 m is thrown back and hardly hurt, so that you have room to get away. A boss's body stops the leap in front of it.
- **Its price:** you end up beside something dangerous, in the open, for most of a second. A miss costs half a bar.
- **What to watch:** it is the only one that is worth more on one enemy than the rest. At 14 it beat the stag a fifth quicker than Upheaval, and even mashing won now and then. At 12 it is a tenth quicker and wins no more often. Judge it by `pnpm pace boss works heavies`.

## Skills in the profile

`src/sim/skills.ts` says what a skill is, over the tables that say what each does: `SIGNATURES` and `SPELLS`. `known` in the profile has the level of each that was learned, `chosen` one for each kind (`sword`, `heavy` and `spell`), and `trophies` is a count like ore. `src/profile/skills.ts` works out the rest: what the teacher shows, what the next level costs, what is in use. A save can name a skill that this build does not have. It is kept, and what everybody starts with is used in its place.

| Problem | Pattern |
| --- | --- |
| Learning and choosing | One event to the profile's **reducer** (`apply`), which checks, pays and gives, as tempering does |
| An attack that must fit the sword | **Worked out, never stored**: `loadoutOf(profile)` looks up the choice for the class in hand, so changing sword needs no second step |
| Trying before paying | **The profile as it would be** (`lent`), as at the smith |

| State | Where | Only writer | Readers |
| --- | --- | --- | --- |
| `known`, `chosen`, `trophies` | Profile | `apply` | `loadoutOf`, the teacher, the inventory |
| `hero.loadout` | Run | The hero's own turn, from `input.equip`, when free | As now |
| `dive.dust`, and the least of it in `run.fight` | Dive | The same functions that keep `ammo` | `enter` |
| `trial`: what is being tried at the dummies, or null | Page, in the camp only | The teacher's screen sets it. Going anywhere, talking to the teacher or changing anything clears it | `gear()` in `main.ts`, the words in the corner |

| New event | Does | Refused |
| --- | --- | --- |
| `learn { skill, to }` | Teaches it, or raises it to `to`. A first spell is chosen by itself | Away from the camp, too little, not reached yet, or `to` is not the next step |
| `choose { skill }` | Puts it in use for its kind. Works anywhere, as `equip` does | It is not known |

**What must always hold:** whatever is chosen is known and fits its kind, and both kinds always have one. No event takes a skill or a level away. A strike keeps the skill and level it was made with. What is lent is never saved, and never leaves the camp.

**Online:** each brings their own skills. `readSay` refuses an attack that does not fit its sword. Trophies are finds, so both players get them.

## Trophies

| Material | From | For |
| --- | --- | --- |
| Ore | Every camp | Armour and swords |
| Scrap | Every camp | Guns |
| Core fragments | Elites, bosses, dungeons | The top tempers, and the last level of a skill |
| **Trophies** | **1 from each elite, 4 from a boss**, and nowhere else | Skills and their levels, and nothing else |

- **The name** is plain and says why only the great ones leave them. "Fragment", "shard" and "crown" would touch the story.
- **The last level also takes one core fragment**, because the story has agreed that those improve spells.
- **Elites in dungeons leave them too**, beside the dungeon's one prize. One who leaves nothing would look like a mistake.

| | Learn it | To level 2 | To level 3 |
| --- | --- | --- | --- |
| Trophies | 2 | 6 | 12, and a core fragment |

**Learning is cheap and levels are not**, so you try many and commit to a few. A dive through all three floors of the Crypt brings about **16 trophies** without its dungeons, and the first floor alone none ([floors.md](floors.md)). Level 3 also takes a splinter, which only the hardest dungeon has. `pnpm climb` has bots shop at the teacher, and says what they have as they set out for the second region: after about ten dives, not all of them to the bottom, 59 trophies.

## The teacher

**Where:** a third person in both camps, in sight of where you wake, with open floor beside them.

**Teaching: three dummies, not one.** Undertow, Gyre and Arc Lash do nothing worth seeing to one enemy alone.

- **Try it** closes the screen, and the skill is in your hands with the bar always full. Try as long as you like and walk back to the teacher, who is still on the same skill. Walking out of the gate ends it.
- For an attack of the other kind, you are lent a plain sword to go with it.
- Dummies are enemies to `step`, so every blow, sound and number is the real one. They have no group, so no fight begins and nothing is paid. They can't be felled and never strike.

**A skill is a card**, not a thing in the bag. A heavy attack is a forged plate and a spell a window in its own colour. `src/app/cards.ts` and `cards.css` alone say how one looks. The pictures and how to get more of them are in [cards.md](cards.md).

- **Teacher** (`src/app/teaching.ts`): every card there is, in a column for each kind, and the one you look at large, with what it does, what each level adds and what the next one takes. A learns or raises it, X tries it, Y uses it, B closes.
- **Inventory:** the last two places in the right column are small cards: the heavy attack for the sword in hand, and the spell. Opening one shows the cards you know where the bag is, and A uses one.

## Saves

Version 9 became version 10:

- **All four heavy attacks built today are known at 1.** The options had let anyone use any of them, so nobody loses one. Upheaval on a quick sword, or a quick attack on a heavy one, does end, because an attack now belongs to its kind of sword.
- The attack of the sword in hand is chosen for its kind. The other kind gets Clean Line or Upheaval.
- **No spell is known,** because none was ever owned, only tried in the options. Two trophies come with the save, which is one lesson.
- A dive in progress goes on, and keeps its dust from then on. Trophies come last in the list of what an area leaves, because a saved dive counts by that order.

## In what order

| | What | To play | To check | Risk |
| --- | --- | --- | --- | --- |
| **1, built** | Dust, the heavy attacks at a press, a gun and a spell together, the buttons. The options still choose what is tried | A dive with each sword and spell | `dust.test.ts`, `survive`, `worth`, `pace boss`, `online` | It may not feel earned, or be too hard for whoever never presses Y |
| **2, built** | Skills in the profile, heavy attacks by kind of sword, two places in the inventory, dust kept in the save | Change swords and attacks | `save.test.ts`, `saves`, `online` | Old saves |
| **3, built** | Trophies, the teacher, the dummies. The options for trying are gone | From nothing to a first spell | `climb`, taught to shop for skills, `drops`, `camp.test.ts` | The pace, and dummies being the first enemies with no group |
| **4, built** | Levels 2 and 3 of the heavy attacks | Each at the dummies | The same, and `sounds layers` | Twelve small things to draw and hear. Can be done a few at a time |
| **5, built** | Millstone and Headsman | At the dummies, then the stag | `attacks.test.ts`, `worth`, `pace boss works arms`, `poses` | Poses take longest. Headsman may be too good at bosses |
| 6 | Choir's Shell and Rime | A boss with the Shell | As for step 1 | The Shell could make a boss harmless |

**Left out:** staffs, which would be a third kind beside quick and heavy, and skills that a boss teaches.

## Decided on the way, and why

- **Safe from the press until it lands.** Tried without: careful bots lost everything that heavy attacks had gained them. It is what makes them dependable, and it is a tenth of a second for a quick sword.
- **Cost belongs to the attack**, not the sword, so the number is in one table.
- **`cost` in the enemy table is left alone.** It decides how large a wave is.
- **Y no longer shoots, and LB no longer dashes.**
- **What fills it was tried at 90, 180 and 270 health.** At 90 somebody who mashes and presses Y wins 88% of zones. At 270 a careful player has one bar for three camps.
- **Clean Line runs 4.8 m, not 6.** Further, it was also a way out of every crowd, and mashers lived on it.
