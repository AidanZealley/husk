/**
 * What the body does over one stride, as plain numbers. A stride starts as the left
 * foot lands. Lengths are in legs, or in arms for a hand, and angles in radians. Only `stride.ts` reads these.
 */
type Gait = {
  /** How high the hips are carried, in the hero's own units, and how far the body leans into it. */
  tall: number
  into: number
  /** Eight moments of the half that starts as the left foot lands. The other half is the same, or its mirror image. */
  hipY: number[]
  lean: number[]
  hipX: number[]
  hipYaw: number[]
  tilt: number[]
  chestYaw: number[]
  chestRoll: number[]
  /** Where the left hand is from its shoulder, turning with the chest: across, up and ahead, at sixteen moments of the whole stride. */
  handX: number[]
  handY: number[]
  handZ: number[]
  /** The left foot in the air, from leaving the floor to landing: how far through its swing, how high, and how far the heel is up. */
  ahead: number[]
  lift: number[]
  heelOff: number[]
  /** The heel while the foot is down. */
  heelOn: number[]
}

/**
 * Read by `tools/clip.mjs` from `Sprint_Loop` and `Walk_Loop` in the Universal Animation Library by Quaternius, which is public
 * domain (CC0 1.0): https://opengameart.org/content/universal-animation-library
 */
export const GAITS: { walk: Gait; run: Gait } = {
  run: {
    tall: 0.955, into: 0.45,
    hipY: [.014, -.039, -.072, -.068, -.032, .038, .088, .071],
    hipX: [.022, .017, .011, .006, .001, -.006, -.015, -.02],
    hipYaw: [-.035, -.028, -.018, -.01, -.002, .01, .025, .033],
    tilt: [.085, .067, .042, .023, .005, -.024, -.06, -.079],
    lean: [-.059, -.036, .01, .044, .051, .035, -.005, -.04],
    chestYaw: [.621, .538, .334, .077, -.159, -.366, -.543, -.611],
    chestRoll: [.446, .377, .214, .019, -.146, -.284, -.398, -.44],
    handX: [.404, .417, .424, .429, .436, .447, .457, .46, .459, .412, .297, .164, .094, .108, .207, .327],
    handY: [-.648, -.625, -.597, -.563, -.527, -.482, -.394, -.297, -.246, -.287, -.381, -.475, -.532, -.573, -.635, -.659],
    handZ: [.117, .154, .212, .259, .291, .316, .37, .421, .442, .463, .482, .462, .418, .367, .267, .164],
    ahead: [0, -.205, -.18, -.042, .231, .692, 1.082, 1.102, 1],
    lift: [.036, .315, .43, .457, .378, .221, .278, .225, .108],
    heelOff: [.845, 1.479, 1.679, 1.728, 1.527, .705, -.117, -.444, -.484],
    heelOn: [-.484, -.205, .115, .251, .388, .525, .616, .679, .845],
  },
  walk: {
    tall: 0.985, into: 0.05,
    hipY: [-.016, -.03, -.026, -.007, .016, .03, .026, .007],
    hipX: [-.033, -.02, -.004, .012, .026, .037, .043, .04],
    hipYaw: [.031, .034, .032, .025, .014, .001, -.012, -.023],
    tilt: [-.042, -.042, -.035, -.023, -.008, .008, .023, .035],
    lean: [-.008, -.004, .003, .008, .008, .004, -.003, -.008],
    chestYaw: [.147, .174, .167, .129, .076, .016, -.045, -.102],
    chestRoll: [-.044, -.044, -.035, -.023, -.008, .008, .024, .037],
    handX: [.191, .194, .198, .205, .214, .225, .237, .25, .261, .267, .258, .229, .203, .191, .188, .189],
    handY: [-.94, -.941, -.941, -.938, -.932, -.916, -.888, -.851, -.814, -.793, -.807, -.856, -.899, -.921, -.932, -.938],
    handZ: [-.017, -.035, -.041, -.011, .054, .142, .238, .326, .392, .424, .4, .305, .19, .103, .045, .008],
    ahead: [0, -.015, .045, .168, .358, .605, .821, .944, 1],
    lift: [.039, .108, .176, .206, .176, .129, .117, .111, .095],
    heelOff: [.803, 1.133, 1.368, 1.452, 1.254, .757, .204, -.204, -.416],
    heelOn: [-.416, -.301, -.005, 0, .132, .372, .577, .618, .803],
  },
}
