# Spells

Status: agreed in outline with Aidan, 2026-12-25. Nothing is built. There are no classes, and this builds on what is settled in [PLAN.md](../PLAN.md).

## How magic fits one hero

**The off hand holds either a gun or a spell.** A spell is a thing you own, as a gun is: you find it, and you make it stronger. So anybody can be a mage tonight and a gunner tomorrow, and no new menu, skill tree or mana bar is needed. Any sword goes with any spell.

| You carry | Left click | Right click |
| --- | --- | --- |
| A sword and a gun | The sword's chain, and its charge | Shoots |
| A sword and a spell | The same | Casts, also straight out of a cut, as a gun shoots now |
| A staff, in both hands, and a spell | The staff's chain, and its charge | Casts. Never while it is being swung: one or the other. The spell is stronger for it |

- **A staff needs both hands**, so whoever carries one has to stop swinging to cast. What they get for it is a wider and harder version of every spell.
- **Spells are attuned, not tempered.** Tempering is for metal. It is the same five levels, at the same places and prices, under another name.
- **It costs what bullets cost.** The same eight pips, filled by landing blows. Magic never replaces fighting up close: it is what fighting up close pays for.
- **Guns kill one, spells shape the floor.** A gun is quick, exact and best against a single dangerous enemy. A spell is slower, covers an area and is best against a crowd, or sets up a charged attack.
- **It is aimed like a charge.** Hold right click and its area is drawn on the floor in your own colour, let go and it is cast. One thing to learn, not two.
- **Never red.** Every spell has a colour of its own, away from the red of a warning.

## Six spells

| Spell | Pips | What it does | What it is for |
| --- | --- | --- | --- |
| **Arc Lash** | 2 | Lightning jumps from one enemy to the next, up to six | Thin crowds, and reaching a choir behind its ward |
| **Gyre** | 3 | A slow whirl drags everyone toward its middle for two seconds | Setting up a charge, or pulling bombs into a crowd |
| **Cinderfall** | 3 | A marked spot bursts after a beat. It stops attacks and lights bombs | A crowd you know will stand still, or one you lead there |
| **Rime** | 3 | A ring of cold slows everyone near for three seconds. The next heavy blow shatters whoever is weak enough | Making room when surrounded |
| **Choir's Shell** | 4 | The shell a choir gives, round you, until it has eaten one blow | Holding a charge through danger |
| **Overload** | All | Hold to feed it every pip you have, then let it all go around you | One huge moment |

**Built first: Arc Lash, Gyre and Cinderfall,** as Aidan agreed. They are the most different from each other and from guns, and each works together with something the game already has: wards, charges and bombs.

## What it would take

- `step.ts` has one place where right click will branch, and holding is already a hero action (`charge`). Casting is a second use of the same machinery.
- Spells that stay in the world, as Gyre does, go in the list that already holds flying wings and rising teeth (`run.strikes`).
- Staffs have a chain and poses already. They lack a charge of their own, better models and sounds.
- Finding them: the first staff and spells belong to region 3, whose set would be the first made for magic. To try them earlier, an option can put any spell in any hand, as "Charged attack" does.

## Still open

- How much stronger a staff makes a spell. A first guess: half again the area, and a third more damage.
- What the word for it should be, if not "attune".
