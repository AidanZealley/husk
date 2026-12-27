# The Nexus

Every delve ends here. The hero wakes by the tree, on the middle island. The smith works uphill to the west and the trader keeps the lower east bank. The teacher and three dummies share the south yard. The Crypt is north. Opening the Works lights the gate beyond the forge.

## State and ownership

This is a hub between runs. It uses the existing area and profile reducer. Walking around is an ordinary run. Trading, tempering and learning are profile events.

| State | Only writer | Readers |
| --- | --- | --- |
| Where the player is, including the existing camp value in profile.now | apply | Title, travel, shop rules |
| Regions in profile.open | apply when a region is beaten | campWith selects the exits. Scenery reads those exits for doors, lamps and the tree |
| Gear, skills, materials and the stall's seed and purchases | apply | Inventory, crafting, teacher, offersOf and gate readiness |
| Floor, walls, exits, yard and residents | camp.ts builds the area from one drawing | step, peopleIn, beside, the renderer and signs |
| Positions, actions and dust | step | Stage, prompts, controls and sound |
| Open screen and selection | setMode for the screen, each screen for its own selection | Input and portrait |
| Solo worlds for the Nexus and its gates | openWorld keeps one Stage per world | travel prepares both sides on first load, then Stage.present binds the destination to the pipeline |
| Time since waking after a fall | Stage | Passing, hero pose and the crystal's light |

Input and rendering run on the page. A screen pauses walking. The page records a purchase as one event, so paying and receiving cannot separate. A trial changes no gear or skill ownership. The teacher can also visit a cleared floor without becoming a resident there.

## Invariants

- A save at camp needs no location or layout version. On return the game makes a fresh run with the same open regions. Sealed doors have no exit.
- The drawing and collision footprint stay fixed as gates open. Both heroes fit beside the tree. Only dummies take blows here.
- Height is a pure function of the area and a point. No body stores it. The simulation still works in two dimensions. The ground, actors, effects, camera and pointer projection use the same steps. Areas without steps keep the flat projection.
- The world builds its materials and lights before the first frame of play. Unlocking a gate changes what is visible and how brightly it shines.
