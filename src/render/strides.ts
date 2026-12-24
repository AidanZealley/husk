/**
 * What the body does over one stride, as plain numbers: the run of each set in `motions.ts`. A stride starts as the left
 * foot lands. Lengths are in legs, or in arms for a hand, and angles in radians. Only `stride.ts` reads these.
 */
export type Gait = {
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
export type Way = { walk: Gait; run: Gait }

/** An elbow-driven arm: how far it is swung forward from hanging, and how far the elbow is bent, both at sixteen moments. */
const arm = (swing: number[], bend: number[], across: number[]) => ({
  handX: across,
  handY: swing.map((s, i) => -0.5 * (Math.cos(s) + Math.cos(s + bend[i]))),
  handZ: swing.map((s, i) => 0.5 * (Math.sin(s) + Math.sin(s + bend[i]))),
})

/** A: by hand, from the four moments of a run: contact, down, passing and up. */
export const BY_HAND: Way = {
  run: {
    tall: 0.95, into: 0.3,
    // Sinks as the foot takes the weight, then is thrown up off it and hangs.
    hipY: [0.004, -0.048, -0.07, -0.05, -0.002, 0.046, 0.066, 0.05],
    lean: [0.02, 0.055, 0.045, 0, -0.04, -0.045, -0.025, 0],
    // Over the foot that is down, whose side of the hips stays up.
    hipX: [0.006, 0.022, 0.03, 0.026, 0.014, 0.004, -0.002, -0.005],
    tilt: [0.01, 0.06, 0.085, 0.06, 0.02, -0.005, -0.01, -0.01],
    hipYaw: [-0.24, -0.22, -0.14, -0.02, 0.1, 0.19, 0.24, 0.25],
    chestYaw: [0.4, 0.36, 0.24, 0.05, -0.14, -0.29, -0.38, -0.41],
    chestRoll: [0.02, -0.03, -0.06, -0.05, -0.02, 0, 0, -0.01],
    ...arm(
      [-0.95, -0.88, -0.7, -0.42, -0.08, 0.26, 0.52, 0.66, 0.7, 0.66, 0.5, 0.2, -0.16, -0.52, -0.8, -0.93],
      [1.5, 1.42, 1.32, 1.3, 1.4, 1.58, 1.74, 1.84, 1.86, 1.82, 1.72, 1.6, 1.52, 1.5, 1.52, 1.53],
      [0.3, 0.3, 0.29, 0.26, 0.2, 0.12, 0.05, 0.01, 0, 0.02, 0.08, 0.16, 0.23, 0.28, 0.3, 0.3],
    ),
    // Left behind, folded up under the body, then the knee drives through and the foot is already coming back as it lands.
    ahead: [0, -0.16, -0.1, 0.12, 0.44, 0.78, 1.03, 1.1, 1],
    lift: [0.02, 0.2, 0.36, 0.42, 0.37, 0.28, 0.2, 0.1, 0],
    heelOff: [0.95, 1.5, 1.6, 1.4, 0.95, 0.4, -0.05, -0.2, -0.1],
    heelOn: [-0.1, 0, 0, 0.02, 0.08, 0.2, 0.4, 0.66, 0.95],
  },
  walk: {
    tall: 1.0, into: 0.09,
    hipY: [-0.022, -0.03, -0.018, 0.006, 0.026, 0.028, 0.012, -0.008],
    lean: [0.012, 0.014, 0.004, -0.006, -0.012, -0.008, 0, 0.006],
    hipX: [-0.01, 0.012, 0.03, 0.04, 0.042, 0.036, 0.026, 0.01],
    tilt: [-0.01, 0.03, 0.055, 0.05, 0.03, 0.02, 0.015, 0.012],
    hipYaw: [-0.14, -0.13, -0.09, -0.03, 0.03, 0.08, 0.12, 0.14],
    chestYaw: [0.2, 0.18, 0.12, 0.04, -0.05, -0.12, -0.17, -0.2],
    chestRoll: [0, -0.02, -0.04, -0.035, -0.02, -0.01, 0, 0],
    ...arm(
      [-0.5, -0.47, -0.37, -0.22, -0.03, 0.15, 0.28, 0.35, 0.37, 0.34, 0.25, 0.11, -0.08, -0.26, -0.4, -0.48],
      [0.35, 0.34, 0.33, 0.36, 0.42, 0.52, 0.62, 0.7, 0.72, 0.68, 0.6, 0.5, 0.42, 0.38, 0.36, 0.35],
      [0.24, 0.24, 0.23, 0.22, 0.2, 0.17, 0.14, 0.12, 0.12, 0.13, 0.15, 0.18, 0.21, 0.23, 0.24, 0.24],
    ),
    ahead: [0, 0.01, 0.12, 0.3, 0.52, 0.74, 0.92, 1.01, 1],
    lift: [0.02, 0.09, 0.13, 0.13, 0.11, 0.1, 0.1, 0.07, 0],
    heelOff: [0.8, 1, 0.95, 0.7, 0.4, 0.1, -0.12, -0.24, -0.25],
    heelOn: [-0.25, -0.05, 0, 0, 0.02, 0.1, 0.28, 0.55, 0.8],
  },
}

/**
 * B: read by `tools/clip.mjs` from `Sprint_Loop` and `Walk_Loop` in the Universal Animation Library by Quaternius, which is public
 * domain (CC0 1.0): https://opengameart.org/content/universal-animation-library
 */
export const FROM_CLIPS: Way = {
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
