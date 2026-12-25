# Creatures: a region's own enemies

Each region has its own creatures, but the fights are written once. A **role** is a part in a fight: crowd, swarm, caster, heavy, charger, shield, bomb, protector. The Crypt's eight kinds are the roles, by name. A **creature** plays a role in another region, with a body, a walk and an attack of its own.

| What | Only owner | Readers |
| --- | --- | --- |
| How a role behaves and its usual numbers | Its row in `FOES` (`src/sim/foes.ts`) | A creature's row, which spreads it and changes what is its own |
| Whose part a creature plays | `PLAYS` in `foes.ts` | `castOf`, and the older sound styles. In the one that is played each has its own: `ATTACKS`, `MATERIALS` and `MADE_OF` in `combat/layered/table.ts` |
| Who lives in a region | `cast` in `regions.ts` | `spawn` in `horde.ts`, once, as a line-up sends somebody in, and the crowd, which only builds these |
| A creature's twist | A number in `FoeSpec` that any kind could have | The rule for it in `horde.ts`, the warning, the bots |
| What is left on the floor by a blow | `run.patches`, written by `src/sim/patches.ts` | The renderer, the bots |
| Its body and how it moves | One file in `src/render/foes/works/` | `crowd.ts` |

What must hold:

1. Line-ups name roles, or a creature that plays nobody's part, such as the hound. They never ask which region they are in.
2. Nothing shared asks for a creature by name. If one needs something new, it is a number in `FoeSpec`, or a file of its own that asks for that number.
3. A creature costs what its role costs, so line-ups weigh the same everywhere.
4. The red on the floor is drawn from the numbers that land the blow, and the bots dodge by the same function (`threatens`).

So another region is a list of creatures, their rows, and their models.

## The Overgrown Works

The forest's animals, grown through with the machines that died there. Verdigris, bone and dark iron with moss on their backs, and nothing warm but what burns inside them. The hero wears brown here, Leather and then Hound, and was lost among them when they were rust.

| Role | Creature | What it does |
| --- | --- | --- |
| Crowd | Briarling | A gear with a knot of thorn in it, rolling. Tips over and lashes a long thin whip: step aside, not back |
| Swarm | Rustwasps | Dive one after another, down through where the hero stands and up again behind them. They fly over bog |
| Caster | Lantern owl | Lobs a seed pod that leaves thorns where it lands |
| Heavy | Root bear | Rears up and slams, and roots come up in a ring with gaps |
| Charger | Stack boar | Charges, and turns once if it hits nothing |
| Shield | Boiler tortoise | Covered all round. Its head comes out to bite, and stays out a while. A blow that breaks shields turns it over |
| Bomb | Spore toad | Hops. Bursts into a cloud that lingers and hurts everyone in it |
| Protector | Moss doe | Protects through roots in the ground, which close round whoever it is |
| Hunter, new | Hounds | Circle in a pack, and one leaps when a back is turned |
