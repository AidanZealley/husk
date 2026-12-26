# Skills

Status: a plan, 26 December 2026. Nothing here is built. Where it disagrees with [spells.md](spells.md) (a gun or a spell, pips, five levels, "Overload") or [forge.md](forge.md) (the tabs for skills and spells, scrap for skills), this is newer. [attacks.md](attacks.md) stays true apart from the table that ties each attack to one sword.

## Dust: the state model

Written before the code, 26 December, after Aidan had played held attacks. Where the rest of this page says otherwise, this is newer.

**The game in one line:** the dead release dust, dust fills one bar, and the bar pays for a heavy attack (a quarter or half of it) or a spell (all of it).

**Class of problem:** one resource with several ways to earn it and several to spend it. **Pattern:** an account. One number, one place that adds to it, one that takes from it, and both refuse rather than go below nothing or above full. What it buys is the **state machine the hero already has**: `signature` and `cast` are values of `hero.action`, so a hero can't be doing both.

**What goes**

- Gathering: the `charge` action, `input.hold`, `GATHER`, every range from weak to full, `power` on strikes and events, the events `charge`, `charged` and `uncharge`, the hum, the light on the floor while gathering, and what a bot knew about holding on.
- Blows filling the bar: `fills` on each swing.
- `letDrop`, because there is no longer anything to drop.

**What is new**

| State | Only writer | Readers |
| --- | --- | --- |
| `hero.dust`, from 0 to `dustToFill` | `src/sim/dust.ts`: `release` adds, `pay` takes. A new area is given what was carried in | The hero's own turn, bots, the bar on the screen |
| `input.heavy`: pressed since the last step | Whoever plays | `step` |
| `hero.action: signature`, with only which one and for how long | The hero's own turn | Everything that draws, sounds or plays |
| `pad.loaded`: the trigger belongs to the spell until it is let go | `Pad`, as it is looked at | `padInput` |
| Where a spell would land | **Never stored.** Worked out by `whereTo` for each picture while LB is held, and again by the same function when it is cast | The mark on the floor |

How much dust someone still holds is not stored either: it follows from their health (`dustIn` in `dust.ts`). Someone ordinary lets go of all of it as they die. Elites and bosses let go of it piece by piece as their health goes, so the bar isn't dead in a fight with only one enemy.

**What must always hold**

1. Every enemy releases what it held once, however it dies: by a blow, a bomb, a burning floor or its boss.
2. Each hero has a bar of their own, and all of them get everything.
3. Nothing is paid without enough, and asking for it anyway breaks nothing off.
4. **What is paid for happens.** A heavy attack is paid for as it begins, and from then until it lands nothing can hurt the hero or put them out of it. A spell is paid for as it leaves the hand, a tenth of a second after the press, so whatever breaks it off before then costs nothing.
5. One press is one attack. Nothing repeats, and nothing is held.
6. LB alone changes nothing in the run. Only RT does, and a trigger that has cast never goes on to shoot until it is let go.
7. The mark is where it goes.
8. The simulation has the dust at once. Seeing it fly in is only a picture, so a press is never refused because of it.
9. Closing the page never gives more than playing on would. Until the save has a place for it (version 10), a dive opened again begins with an empty bar.

## For Aidan to decide

You can answer with the numbers alone, as in "yes to all but 3".

1. **How often should a spell be ready?** You fill it by landing sword blows, and it stays full until you use it. I suggest about once every two or three camps, and three or four times in a boss fight. *Recommended: that. It is one slider, so you can feel it out.*
2. **Which button casts?** On a controller you would hold LB, aim with the right stick and let go. On a keyboard it is E. LB dashes today, so dashing would be on A and LT only. *Recommended: yes.*
3. **Three levels for each skill, not five?** With five, some levels only make a spell a bit wider, and in tests they made no clear difference. With three, each one visibly changes what the skill does. *Recommended: three.*
4. **Drop hearts?** Skills bring a new material, "trophies", which would make five. A heart is only six core fragments in another shape, so the top temper could cost the fragments directly. Hearts you own would become six fragments each. *Recommended: drop them.*
5. **What do you start with?** A new character would know one held attack for quick swords, one for heavy swords, and no spell. A first dive pays for the first spell, unless you go home early. Your own character would keep all four held attacks. *Recommended: yes.*

## In short

- **Held attack:** you choose one for quick swords and one for heavy ones. The sword in your hand decides which you have.
- **Spell:** works with any sword, beside the gun. Landing blows charges it, and casting uses all of the charge.
- **The teacher**, new in the camp, teaches both and makes them better, for **trophies**. Elites and bosses leave those.
- **Levels change what a skill does. The sword's temper changes how hard it hits.** So nothing is paid for twice.

## Problem class and patterns

| Problem | Pattern |
| --- | --- |
| Learning and choosing | One event to the profile's **reducer** (`apply`), which checks, pays and gives, as tempering does |
| An attack that must fit the sword | **Worked out, never stored**: `loadoutOf(profile)` looks up the choice for the class in hand, so changing sword needs no second step |
| A charge that fills and is spent | **One number on the hero**, carried, saved and sent as pips are |
| Aiming and casting | The **state machine the hero has**: `aim`, `cast`, then a strike. Only what begins it and what it costs are new |
| Trying before paying | **The profile as it would be** (`trying`), as at the smith |

## State

```ts
type Kind = 'sword' | 'heavy'                 // quick and heavy
type Skill = SignatureId | SpellId            // each signature's row says which Kind it is for
type SkillLevel = 1 | 2 | 3
type Profile = { …
  known: Partial<Record<Skill, SkillLevel>>
  chosen: { sword: Held<'sword'>; heavy: Held<'heavy'>; spell: SpellId | null }
  trophies: number                            // hearts go
}
type Loadout = { weapon: WeaponId; gun: GunId
  signature: { id: SignatureId; level: SkillLevel }
  spell: { id: SpellId; level: SkillLevel } | null }
```

`Held<'heavy'>` is only the heavy attacks, so a choice that does not fit does not compile. `loadout.off` and pips for spells go.

| State | Where | Only writer | Readers |
| --- | --- | --- | --- |
| `known`, `chosen`, `trophies` | Profile | `apply` | `loadoutOf`, the teacher, the inventory |
| `hero.loadout` | Run | The hero's own turn, from `input.equip`, when free | As now |
| `hero.fill`, from 0 to full | Run | `earn` raises it and `casting` empties it, both inside `step` | The hero's own turn, the bar, bots |
| `hero.action`, `run.strikes`: now with the level of a signature too, as spells have | Run | As now | As now |
| `dive.fill`, and the least of it in `run.fight` | Dive | The same functions that keep `ammo` | `enter` |
| `lent`: what is being tried at the dummies, or null | Page, in the camp only | The teacher's screen sets it, leaving the camp clears it | The page's `loadout()` |

Two new events for `apply`:

| Event | Does | Refused |
| --- | --- | --- |
| `learn { skill, to }` | Teaches it, or raises it to `to`. A first spell is chosen by itself | Away from the camp, too little, or `to` is not the next step |
| `choose { skill }` | Puts it in use for its kind. Works anywhere, as `equip` does | It is not known |

**What must always hold**

1. Whatever is chosen is known and fits its kind. Both kinds always have one.
2. No event takes a skill or a level away.
3. The charge is spent as the spell leaves the hand, and nowhere else. A dash or a wound while aiming costs nothing.
4. One swing, or one held attack, fills it once, however many it hits. Bullets, spells and strikes on nobody never fill it.
5. A strike keeps the skill and level it was made with, even if the choice changes while it flies.
6. Closing the page never gives more charge than playing on would.
7. What is lent is never saved, and never leaves the camp.

**Online.** `fill`, the loadout and `input.aims` get a line in `wire.ts`, which does not compile without it. `readSay` refuses a signature that does not fit its sword. Trophies are finds, so both players get them, and each brings their own skills.

## Buttons

| | Today | With skills |
| --- | --- | --- |
| Controller | X, RB strike. Y, RT shoot. A, LB, LT dash. B talk or drop in | **LB is the spell.** The rest stays |
| Keys and mouse | Left strikes. Right or Q shoots. Space dashes. F talks | **E is the spell**, aimed with the cursor |
| Click to move | The same, and Shift strikes on the spot | **E**, and the hero keeps walking while they aim |
| Touch | One finger walks and strikes. A second one shoots where it is | **The charge in the corner is the button.** Slide from it to aim, as with a stick, and let go. A tap casts at whoever is ahead |

- **LB, because aiming needs the right thumb on the stick.** RB, RT and LT are taken, and the game only ever told players "A or LT" for the dash.
- Q keeps shooting, because holding a right click on a laptop's trackpad is hard.
- `input.cast` stays the press, and a new `input.aims` is the button being down. `shoot` is then only the gun.

## The charge

| | |
| --- | --- |
| Full at | **30**, a slider in `tune.ts` |
| Quick sword | 1, 1, and 2 for the slam |
| Heavy sword | 2, 2, 3, because it swings half as often |
| A held attack that lands | 3 |
| Missing | Nothing |
| Being hurt | Nothing. Health is the price already, and taking charge too would punish weaker players twice |
| Between camps, rooms and dungeons | Kept, for as long as you like. Never more than one spell's worth |
| A new dive | Begins empty |

A swing counts once, or a crowd would fill it in seconds and a boss alone never would.

Measured with a rough copy of the game, careful bots in the set the boss asks for, four dives each:

| Full at | Casts in the 23 fights before the boss | At the boss, one every |
| --- | --- | --- |
| 20 | 11 | 15 s |
| **30** | 7 to 10 | 18 to 21 s, so 3 or 4 in a fight |
| 40 | 7 | 27 s |

At 30, both swords and both regions came out alike. When it fills there is one sound, one knock in the hands and a ring at the hero's feet in the spell's colour, never red.

## Making spells worth it

**Why they are weak now:** a sword's blows and a gun's shots are multiplied by its temper, and a spell's are not (`casting.ts` passes 1). In Hound at 3 the sword does nearly four times its first damage, and the spell no more than on the first day.

Three changes:

1. **A spell is as strong as the sword that charged it**, through `strength.weapon`, as held attacks are.
2. **About four times today's damage at every level**, because it now comes about a dozen times in a dive and not every few seconds.
3. **Each does something to one enemy alone.** Arc Lash strikes somebody with nobody near three times. Gyre closes with its clap from level 1, where today it does no harm.

Tried on the stag in the same rough copy, with today's five levels: careful bot, Hound at 3, everyday sword and pistol, 32 fights each. Differences under about 12 points are noise.

| Wins, with the pistol as well | No spell | Lash 1, 5 | Gyre 1, 5 | Cinder 1, 5 |
| --- | --- | --- | --- | --- |
| Change 1 only | 66% | 66%, 69% | 66%, 59% | 72%, 63% |
| Changes 1 and 2 | 66% | 59%, 63% | 66%, 78% | 66%, 88% |

So the first change alone is not enough, the second makes levels count for two of them, and Arc Lash needs the third, which is not tried yet. **Aim for:** 5 to 10 points over no spell at level 1, and 15 to 20 at level 3.

**Mashing.** With four times the damage, somebody who only strikes lived through 8% of Crypt zones in nothing, and 21% without a spell (24 dives, so no real difference). In whole Leather at 1, a level 5 Cinderfall took them from 17% to 38%. Nobody has one that early, but `pnpm survive` has to be watched.

## Levels

Three for each skill, and none is only a wider version of the one before.

| | 1 | 2 | 3 |
| --- | --- | --- | --- |
| **Arc Lash** | Jumps through six | Comes back through them and stuns the last | Forks in two, through ten |
| **Gyre** | Drags them together, then claps | Swallows what they throw, and is wider | Holds them helpless before the clap |
| **Cinderfall** | One falls | Three, marching away from you | The last is huge, and the floor burns |
| **Clean Line** | As now | You can run back through within a second | A second line opens across the first |
| **Undertow** | As now | The first turn breaks guards | A third turn rips again |
| **Oathwings** | As now | The wings come back | A second pair flies out behind you |
| **Upheaval** | As now | Teeth come up all round you too | A second row follows the first |
| **Millstone** | Below | Each turn pulls them in | A fourth turn |
| **Headsman** | Below | The crack runs on, through whoever is behind | If it kills, you can gather again at once |

## The first skills

**To begin with:** three quick held attacks, three heavy ones, and three spells. Arc Lash, Gyre and Cinderfall come first because they are built, drawn and heard. Next are Choir's Shell, which helps against a boss, and Rime. **Overload goes:** using everything you have is now how every spell works.

Upheaval breaks up a big group in front of you. The two new ones do what it can't. All numbers are first guesses, in the terms of `SIGNATURES`.

### Millstone: when they are all round you

- **What you do:** let go, and the sword goes round three times with you in the middle. You steer, at half your walking speed.
- **How it moves:** low and level, leaning against the weight. The third turn is the widest and ends with the point in the floor.
- **Numbers:** turns land at 0.35, 0.8 and 1.25 s, and you are free at 1.8 s. It reaches 3.2 to 3.8 m. Damage is 1 to 2.5, the same again, then 2 to 5, against 5 to 12 for Upheaval.
- **Its price:** only the third turn stops an attack that shows red. The first two hurt and push, like any heavy cut. So at the wrong moment you are hit all the way round, and you can't dash out.

### Headsman: for one great enemy

- **What you do:** leap to a spot and bring the sword down on it. Gathering moves the spot further off, from 2 to 5 m.
- **How it moves:** the blade goes up over the back while you gather. Then one long leap, over whoever stands between, and a dead stop as it lands.
- **Numbers:** lands at 0.62 s, free at 1.3 s. Damage is 8 to 18, but only within 1.6 m. A boss's body stops the leap in front of it.
- **Its price:** the spot is fixed as you let go, and an enemy who steps aside is missed. You then stand beside something dangerous for two thirds of a second.
- **What it is for:** elites, brutes, and a boss that is stuck. If the heavy sword then beats the stag clearly more often than its 75% today, its damage comes down first.

## Trophies

| Material | From | For |
| --- | --- | --- |
| Ore | Every camp | Armour and swords |
| Scrap | Every camp | Guns |
| Core fragments | Elites, bosses, dungeons | The top two tempers, and the last level of a skill |
| ~~Hearts~~ | High dungeons, the Doorkeeper | Only the top temper. **Goes**: 9 fragments instead of 3 and a heart, and a prize of 6 where a heart was |
| **Trophies** | **1 from each elite, 4 from a boss**, and nowhere else | Skills and their levels, and nothing else |

- **The name** is plain and says why only the great ones leave them. "Fragment", "shard" and "crown" would touch the story.
- **The last level also takes one core fragment**, because the story has agreed that those improve spells. It is the only place where the two meet.
- **Elites in dungeons leave them too**, although a dungeon gives only its prize today. One who leaves nothing would look like a mistake.
- Scrap loses the second use it was meant for, and piles up from about the fourth dive. If hearts stay, question scrap next.

| | Learn it | To level 2 | To level 3 |
| --- | --- | --- | --- |
| Trophies | 2 | 6 | 12, and a core fragment |

**Learning is cheap and levels are not**, so you try many and commit to a few. I counted elites and bosses in `pnpm climb` (7 careful and 4 middling players). A dive has two elites in the open and two in the low dungeon, so it brings **4 trophies**, or 2 for whoever stays out of the dungeon, and 4 more if the boss falls.

| By then | Dives, careful | Trophies in all | Which pays for, as an example |
| --- | --- | --- | --- |
| The first dive | 1 | 2 to 4 | A first spell |
| Doorkeeper beaten | 4 | 20 | A spell and two attacks learned, two of them at 2 |
| Hound whole | 7 | 32 | The spell at 3, one attack at 2, and three more learned |
| Every skill at 3 | About 40 | 176 | |

A middling player needs two to three times as many dives for the Doorkeeper, so they arrive with more skills.

## The teacher

**Where:** a third person in both camps, in sight of where you wake, with open floor beside them.

**Teaching: three dummies, not one.** One was the first idea, and trying is the right way to teach. But Undertow, Gyre and Arc Lash do nothing worth seeing to one enemy alone.

- **Try it** closes the screen, and the skill is in your hands. The spell is always ready there. Try as long as you like and walk back to the teacher, who is still on the same skill. Walking out of the gate ends it.
- For an attack of the other kind, you are lent a plain sword to go with it.
- Dummies are enemies to `step`, so every blow, sound and number is the real one. They have no group, so no fight begins, nothing is paid, and nothing waits for them. They can't be felled and never strike.

**The screen** is the layout chosen for the inventory (A1), worked by the same counting and tiles.

- **Teacher:** the hero stays on the left, with three places beside them: quick, heavy, spell. The grid shows every skill for that place, unknown ones dark. Below it are the name, three marks for the level, what the next one adds, and its price. A learns or improves, X tries, B goes back.
- **Inventory:** the last two places in the right column are the held attack for the sword in hand, and the spell. Opening one lists what you know, and A chooses it.
- **Smith:** both empty tabs go, and with them the row of tabs.

## Saves

Version 8 becomes version 9:

- **All four held attacks are known at 1.** The options let anyone use any of them today, so nobody loses one, whatever swords they own. Upheaval on a quick sword, or a quick attack on a heavy one, does end, because an attack now belongs to its kind of sword.
- The attack of the sword in hand is chosen for its kind. The other kind gets Clean Line or Upheaval.
- **No spell is known,** because none was ever owned, only tried in the options. Two trophies come with the save, which is one lesson.
- Each heart becomes six core fragments.
- A dive in progress goes on, with an empty charge. Trophies come last in the list of what an area leaves, because a saved dive counts by that order.

Hookfang and Oathbreaker lose what made them special, but neither can be found yet.

## In what order

Each step goes on a preview link first.

| | What | To play | To check | Risk |
| --- | --- | --- | --- | --- |
| 1 | The gun and a spell together: the charge, the buttons, three stronger levels. The spell still comes from the options | A dive with each spell | `spells.test.ts`, `survive`, `pace boss works spells`, `online` | **The biggest.** It may not feel earned, or make mashing safe. If so, stop here. A charge is not kept when the page closes until step 2, so no save has changed |
| 2 | Skills in the profile, held attacks by kind of sword, the two places in the inventory. Smith's tabs go | Change swords and attacks | `save.test.ts`, `saves`, `online` | Old saves. It needs the new inventory first, which another thread has |
| 3 | Trophies, the teacher, the dummies. Hearts go, and so do the options for trying | From nothing to a first spell | `climb`, taught to shop for skills, `drops`, `camp.test.ts` | The pace, and dummies being the first enemies with no group |
| 4 | Millstone and Headsman | At the dummies, then the stag | `attacks.test.ts`, `balance`, `pace boss works arms`, `poses` | Poses take longest. Headsman may be too good at bosses |
| 5 | Levels 2 and 3 of the held attacks | Each at the dummies | The same, and `sounds layers` | Twelve small things to draw and hear. Can be done a few at a time |
| 6 | Choir's Shell and Rime | A boss with the Shell | As for step 1 | The Shell could make a boss harmless |

Until step 5 the teacher sells only the first level of held attacks.

**Left out:** staffs, which would be a third kind beside quick and heavy, and skills that a boss teaches.
