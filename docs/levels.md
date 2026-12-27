# Ground on two levels

Aidan chose this on the 27th of December 2026: height only where it changes a fight, no ledges for their own sake, and a fall that hurts instead of killing. It is being tried in one arena, the Terrace, before the generator learns it.

Problem class: movement on a height field. Pattern: **height as a pure function of the place**, as in the Nexus, so that no body has a level that could disagree with where it stands. An edge is a wall from both sides to whoever walks, and a drop to whoever is thrown over it.

| What | Its one writer | Readers |
| --- | --- | --- |
| Which cells are raised, and which are stairs (`Plan.level`) | The drawing, read by `levelled` | `space.ts`, `levels.ts`, the picture |
| Which barriers are broken (`run.broken`) | `levels.ts` | `goesOver`, the picture |
| Who is falling | Nobody. A fall is over in one step, and the picture lets the body down at the speed of a fall (`settle`) | |

1. Everyone finds their way by the stairs, also around broken barriers. Nobody jumps down on purpose but the player, with a dash.
2. A barrier stops walking and dashing. A strong blow breaks what is behind whoever it hits, also if it kills them, and so does a charge. Broken ones are built again in the longer lull before each round (`rounds.ts`). `run.broken` says which are broken, and `render/barriers.ts` alone knows how the stones fall and climb back.
3. A fall takes 40% from an enemy, at least what a small one has, and leaves the rest helpless for 1.7 seconds. From a hero it takes about one light blow, and never the last of their health.
4. No hand reaches across a drop. Shots, spells and heavy attacks do, because sight does.
5. Every flight is two cells wide, three long and has a wall on either side. That is what makes a crowd come in a line.
6. Whoever strikes from afar begins on high ground.

Not done: scenery of its own, the random maps, and playing it online with a friend, for which only the reading of `run.broken` is ready.
