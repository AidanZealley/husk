# Spells

Status: **how a spell is paid for, aimed and carried, and its levels, are in [skills.md](skills.md) now.** A spell is beside the gun and not in place of it, takes a whole bar of dust, is one press, and has three levels. What is below is still true of staffs, of the ideas for later spells and of how a spell works once it has left the hand.

## Rules for every spell

- **It is a heavy attack from further off**, and is worth a little less for the dust, because it is safer.
- **It shapes the floor.** A gun is quick, exact and best against one dangerous enemy. A spell covers an area, and is best against a crowd.
- **Never red.** Every spell has a colour of its own, away from the red of a warning.
- **Staffs**, for later: one needs both hands, so whoever carries one has to stop swinging to cast, and gets a wider and harder version of every spell for it.

## Five spells

| Spell | What it does | What it is for |
| --- | --- | --- |
| **Arc Lash** | Lightning jumps from one enemy to the next, up to six | Thin crowds, and reaching a choir behind its ward |
| **Gyre** | A slow whirl drags everyone toward its middle, then shuts | Setting up a heavy attack, or pulling bombs into a crowd |
| **Cinderfall** | A marked spot bursts after a beat. It stops attacks and lights bombs | A crowd you know will stand still, or one you lead there |
| **Rime** | A ring of cold slows everyone near for three seconds. The next heavy blow shatters whoever is weak enough | Making room when surrounded |
| **Choir's Shell** | The shell a choir gives, round you, until it has eaten one blow | Getting through danger |

**Built first: Arc Lash, Gyre and Cinderfall,** as Aidan agreed. They are the most different from each other and from guns, and each works together with something the game already has: wards, charges and bombs.

## How it works

Before the code, who owns what. A spell is an **action with a hand in it, and then a thing in the world**, the same two halves as a signature.

| State | Written by | Read by |
| --- | --- | --- |
| `loadout.spell`: which and how good, or null | `moveHero`, when the hero is free, from `input.equip` | The hero's own turn. Whoever draws, sounds or plays afterwards reads the action, the strike or the event, which say it themselves |
| `action: cast`: the spot it goes to, and `t` | `casting.ts` | The pose |
| `run.strikes`: a `lash`, a `gyre` or a `cinder`, with its level and its age | `casting.ts` adds them as they leave the hand, and `moveStrikes` moves and ends them | What is drawn of it. Bots |

**What must always hold**

- Nothing is paid before it leaves the hand. So a dash, a hit or a cut before then costs nothing, without anybody giving anything back.
- The mark is where it goes. The mark and the spell itself ask the same functions (`whereTo`, `nextJump`, `fallsOf`).
- What has left the hand no longer needs it. It goes on whatever becomes of the hero.
- A spell hurts through `hurtFoe` alone, so wards, guards, bombs and bosses keep their rules. It gets two blows of its own: `zap`, which is light, and `burn`, which is too slight to make anyone flinch. Whatever bursts is a `blast`, which already stops, breaks and lights.

**What is heard.** `SPELLS` in `src/app/combat/layered/table.ts` has a line for each part. A jump says its place in the path, whether it is the other end of a fork, and to whose place it has come back, and that place is its note. A whistle is loudest exactly as what it belongs to comes down, so it can be timed by ear. `pnpm sounds spells` says whether a spell hides any warning.

**Why not...** `run.patches` for the burning floor: those belong to enemies and hurt heroes. It is one more part of the strike that made it, so there is nothing to keep in step.

## What is left to do

- Staffs have a chain and poses already. They lack a heavy attack of their own, better models and sounds, and what they do to a spell.

## Still open

- How much stronger a staff makes a spell. A first guess: half again the area, and a third more damage.
- What the word for it should be, if not "attune".
