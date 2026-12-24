// What each layer of combat is made from. tape.mjs says what the options mean, and what a layer is for is in src/app/combat/layered/table.ts.
const OLD = 'sound-sources/cc0', NEW = 'sound-sources-layered/clips'
const hit = (n) => `${NEW}/punches/hits/hit${String(n).padStart(2, '0')}.mp3.flac`
const splat = (n) => `${NEW}/wet/impsplat/impactsplat0${n}.mp3.flac`
const rattle = (n) => `${NEW}/bones-rattle/${n}.ogg`
const metal = (n) => `${OLD}/breaking/bfh1_metal_hit_0${n}.ogg`
const swish = (n) => `${NEW}/bamboo/swosh-${n}.flac`
const AIR = `${NEW}/whoosh/whoosh.wav`
const blade = (n) => `${OLD}/swords/sword - StarNinjas/sword.${n}.ogg`
const beast = (n) => `${OLD}/rpg/RPG Sound Pack/NPC/gutteral beast/mnstr${n}.wav`
const shade = (n) => `${OLD}/rpg/RPG Sound Pack/NPC/shade/shade${n}.wav`
const gear = (n) => `${OLD}/rpg/RPG Sound Pack/inventory/${n}.wav`
const gun = (f) => `${NEW}/firearms/Prepared SFX Library/${f}.wav`
const each = (list, make) => list.map(make)

/** The hump that makes a blow sound like wood. Turned down wherever a body is struck. */
const NO_WOOD = [650, -7, 0.7]

export const RECIPES = {
  // ------------------------------------------------------------------ weapons
  // A thin whistle of steel, and wind around it. The whistle alone would be a hoot.
  'sword-air': { crest: 0.085, len: 0.22, drive: 1, takes: each([[12, 1.7, 17], [16, 1.6, 20], [22, 1.8, 15], [17, 1.5, 11]], ([a, rate, b], i) => [
    [swish(a), { soft: true, rate, hp: 350 }],
    [swish(b), { soft: true, rate: rate * 2, db: -3, ms: 8, hp: 900 }],
    [AIR, { soft: true, from: 1.2 + i * 0.03, len: 0.2, rate: 1.4, db: -4, hp: 1500, lp: 9000, fade: 0.1 }],
  ]) },
  // The bite and a glint of the blade. Nothing low, because that is the weight's.
  'sword-edge': { len: 0.22, takes: each([[4, 8, 1.0], [6, 6, 0.9], [3, 5, 1.05], [2, 1, 1.1]], ([m, b, rate]) => [
    [metal(m), { rate, hp: 1100, lp: 11000, len: 0.12, fade: 0.09, drive: 1.6 }],
    [blade(b), { rate: 0.8 * rate, hp: 1800, lp: 9000, len: 0.2, fade: 0.17, db: -9 }],
  ]) },
  'sword-weight': { len: 0.2, takes: each([[14, 1], [17, 1], [10, 1.1], [15, 1]], ([n, rate]) => [
    [hit(n), { rate, hp: 75, lp: 700, len: 0.2, fade: 0.13, drive: 2.2, cut: [NO_WOOD, [150, 3, 0.8]] }],
  ]) },
  'heavy-air': { crest: 0.2, len: 0.5, drive: 1, takes: each([[34, 0.62, 12], [31, 0.58, 16], [38, 0.66, 17]], ([a, rate, b], i) => [
    [swish(a), { soft: true, rate, hp: 90, fade: 0.25 }],
    [swish(b), { soft: true, rate: rate * 1.5, db: -4, ms: 12, hp: 300, fade: 0.2 }],
    [AIR, { soft: true, from: 1.15 + i * 0.04, len: 0.4, rate: 0.8, db: -5, hp: 700, lp: 6000, fade: 0.3 }],
  ]) },
  // A chop: iron, slower and thicker than the sword's, and hardly any ring.
  'heavy-edge': { len: 0.32, takes: each([[5, 0.8, 4], [4, 0.72, 5], [3, 0.7, 6]], ([m, rate, b]) => [
    [metal(m), { rate, hp: 700, lp: 8000, len: 0.24, fade: 0.18, drive: 2.2 }],
    [blade(b), { rate: 0.55, hp: 1200, lp: 7000, len: 0.28, fade: 0.25, db: -10 }],
  ]) },
  'heavy-weight': { len: 0.42, drive: 2, takes: each([[5, 2, 0.8], [10, 4, 0.85], [26, 2, 0.74]], ([n, s, rate]) => [
    [hit(n), { rate, hp: 75, lp: 600, len: 0.4, fade: 0.26, drive: 2.6, cut: [NO_WOOD, [120, 3, 0.8]] }],
    [`${OLD}/sfx100/slam_0${s}.ogg`, { rate: rate * 0.95, hp: 75, lp: 900, len: 0.35, fade: 0.25, db: -4, cut: NO_WOOD }],
  ]) },
  // The crack of a real pistol, the body of a bigger gun, and a punch where a small speaker can still play it. Real guns ring at 600 to
  // 1200 Hz too, which is what sounded hollow, so that is turned down in all of them.
  'pistol-shot': { len: 0.36, drive: 2.2, takes: each([['1911/A_42P', 0.8, 0.5, 14, 1], ['1911/A_42P', 4.85, 4.0, 17, 0.95], ['Bersa/F_47P', 0.2, 0.5, 12, 1.04], ['Bersa/F_47P', 4.28, 4.0, 18, 0.98], ['1911/A_42P', 0.8, 4.0, 10, 1.08]], ([f, from, low, n, rate]) => [
    [gun(f), { from, rate: 1.15 * rate, hp: 1400, lp: 14000, len: 0.3, fade: 0.26, drive: 3, cut: [[900, -8, 0.8], [3500, 4, 0.7]] }],
    [gun('Model 1894/L_23P'), { from: low, rate: rate * 0.95, hp: 90, lp: 2500, len: 0.25, fade: 0.2, drive: 2, db: -5, cut: [800, -9, 0.7] }],
    [hit(n), { rate: 1.1 * rate, hp: 90, lp: 900, len: 0.18, fade: 0.13, drive: 2.5, db: -7, cut: NO_WOOD }],
  ]) },
  'pistol-edge': { len: 0.1, takes: each([12, 13, 16, 18], (n) => [[hit(n), { rate: 1.35, hp: 500, lp: 9000, len: 0.1, fade: 0.08, cut: NO_WOOD }]]) },

  // ------------------------------------------------------------------ what is struck
  // A slap on leather, meat under it, and something wet giving way just after.
  'hit-flesh': { len: 0.34, takes: each([[13, 3, 1.05, 2], [16, 4, 1, 2], [3, 5, 1.1, 1], [12, 3, 0.92, 1], [23, 8, 1, 2]], ([n, s, rate, m]) => [
    [hit(n), { rate, hp: 90, lp: 5000, len: 0.24, fade: 0.16, drive: 1.8, cut: [NO_WOOD, [200, 3, 0.9]] }],
    [`${NEW}/impact/qubodupImpact/qubodupImpactMeat0${m}.flac`, { rate, hp: 120, lp: 6000, len: 0.2, fade: 0.15, db: -3, cut: NO_WOOD }],
    [splat(s), { rate: rate * 0.95, hp: 200, lp: 6500, len: 0.3, fade: 0.2, db: -8, ms: 14, cut: NO_WOOD }],
  ]) },
  // A snap with nothing low in it, then loose pieces.
  'hit-bone': { len: 0.3, takes: each([[1, 2, 4], [2, 4, 0], [3, 2, 5], [5, 4, 2], [7, 2, 1]], ([e, w, r]) => [
    [`${OLD}/metalwood/wood_cracking_0${w}.ogg`, { rate: 1.1, hp: 700, lp: 11000, len: 0.1, fade: 0.08, drive: 2 }],
    [`${NEW}/eating/crunch.${e}.ogg`, { rate: 0.85, hp: 900, lp: 9000, len: 0.2, fade: 0.15, db: -3 }],
    [hit(16), { rate: 1.3, hp: 160, lp: 900, len: 0.1, fade: 0.08, db: -7, cut: NO_WOOD }],
    [rattle(r), { rate: 0.7, hp: 900, lp: 8000, db: -8, ms: 60 }],
    [rattle((r + 3) % 10), { rate: 0.8, hp: 900, lp: 8000, db: -12, ms: 125 }],
  ]) },
  // A dull clang over something hollow and heavy.
  'hit-iron': { len: 0.42, drive: 1.8, takes: each([[3, 5, 0.75], [4, 4, 0.8], [2, 6, 0.7], [5, 5, 0.85]], ([m, s, rate]) => [
    [metal(m), { rate, hp: 300, lp: 7000, len: 0.4, fade: 0.32, cut: [700, -4, 0.8] }],
    [`${OLD}/metalwood/metal_slam_01.ogg`, { rate: rate * 1.1, hp: 80, lp: 2500, len: 0.35, fade: 0.25, db: -3, cut: NO_WOOD }],
    [`${OLD}/metalwood/metal_sheet_0${s}.ogg`, { rate, hp: 1200, lp: 6000, len: 0.3, fade: 0.25, db: -9 }],
  ]) },
  'hit-stone': { len: 0.95, drive: 2.2, takes: each([[1, 1, 1], [3, 3, 0.94], [2, 2, 1.05]], ([a, b, rate]) => [
    [`${OLD}/bangs/cannon_02.ogg`, { rate: 0.62 * rate, hp: 60, lp: 3000, len: 0.7, fade: 0.45, cut: [420, -5, 0.8] }],
    [`${OLD}/sfx100/slam_07.ogg`, { rate: 0.75 * rate, hp: 70, lp: 7000, len: 0.6, fade: 0.4, db: -2 }],
    [`${OLD}/breaking/bfh1_rock_breaking_0${a}.ogg`, { rate: 0.75 * rate, hp: 300, lp: 8000, len: 0.8, fade: 0.5, db: -4, ms: 25 }],
    [`${OLD}/rpg80/stones_0${b}.ogg`, { rate: 0.8, hp: 500, lp: 7000, len: 0.6, fade: 0.4, db: -13, ms: 280 }],
  ]) },

  // ------------------------------------------------------------------ what is left of them
  // A dry throat, then a wet heap in its rags. It starts after the blow's first instant, which has to stay clear.
  'kill-flesh': { len: 0.62, takes: each([[3, 0.78, 4, 26], [8, 0.8, 5, 14], [1, 0.72, 3, 17], [12, 0.75, 4, 10]], ([v, rate, s, n]) => [
    [beast(v), { rate, hp: 140, lp: 3800, len: 0.4, fade: 0.25, ms: 30, cut: [900, -4, 0.8] }],
    [splat(s), { rate: 0.85, hp: 150, lp: 5000, len: 0.4, fade: 0.25, db: -4, ms: 110, cut: NO_WOOD }],
    [hit(n), { rate: 0.9, hp: 80, lp: 700, len: 0.25, fade: 0.18, db: -3, ms: 190, cut: NO_WOOD }],
    [gear('cloth-heavy'), { rate: 0.9, hp: 300, lp: 5000, db: -10, ms: 170, cut: NO_WOOD }],
  ]) },
  // It comes apart, and a breath leaves it.
  'kill-bone': { len: 0.6, takes: each([[0, 2, 1], [3, 4, 5], [5, 1, 15]], ([r, w, s]) => [
    [`${OLD}/metalwood/wood_breaking_0${(w % 2) + 1}.ogg`, { rate: 0.95, hp: 900, lp: 9000, len: 0.35, fade: 0.25, ms: 25 }],
    ...[60, 130, 185, 270, 380].map((ms, i) => [rattle((r + i * 3) % 10), { rate: 0.62 + (i % 3) * 0.1, hp: 700, lp: 8000, db: -4 - i * 2, ms }]),
    [shade(s), { rate: 0.8, hp: 300, lp: 5000, len: 0.5, fade: 0.35, db: -10, ms: 60 }],
  ]) },
  // A groan of iron, and plates hitting the floor.
  'kill-iron': { len: 0.85, drive: 1.8, takes: each([[1, 'creatures/grunt_01', 0.75], [2, 'creatures/monster_07', 0.9], [1, 'rpg80/creature_roar_02', 0.7]], ([m, v, rate], i) => [
    [`${OLD}/${v}.ogg`, { rate, hp: 80, lp: 2500, len: 0.7, fade: 0.4, ms: 40 }],
    [`${OLD}/breaking/bfh1_metal_falling_0${m}.ogg`, { rate: 0.7, hp: 250, lp: 7000, len: 0.8, fade: 0.4, db: -3, ms: 170 }],
    [`${OLD}/metalwood/metal_slam_01.ogg`, { rate: 0.65 + i * 0.05, hp: 70, lp: 2500, len: 0.5, fade: 0.35, db: -2, ms: 240, cut: NO_WOOD }],
    [gear('chainmail1'), { rate: 0.75, hp: 700, lp: 7000, db: -11, ms: 330 }],
  ]) },

  // ------------------------------------------------------------------ the rest
  // Steel on steel: bright, ringing, and no body behind it.
  shield: { len: 0.5, takes: each([['Axe Norse Sword Blade on Blade', 0, 0.9], ['Axe Norse Sword Blade on Blade', 2, 0.82], ['Mace Norse Sword Blade', 3.55, 0.78], ['Sabre Norse Sword Blade on Blade', 12.35, 0.75]], ([f, from, rate]) => [
    [`${NEW}/medieval/${f}.wav`, { from, rate, hp: 600, lp: 10000, len: 0.5, fade: 0.35 }],
    [`${NEW}/impact/qubodupImpact/qubodupImpactMetal.flac`, { rate, hp: 350, lp: 6000, len: 0.4, fade: 0.3, db: -7 }],
    [`${OLD}/rpg80/metal_02.ogg`, { rate: 0.62 * rate, hp: 700, lp: 8000, len: 0.5, fade: 0.3, db: -7 }],
  ]) },
  // Many bodies at once.
  heap: { len: 0.45, drive: 2.4, takes: each([[5, 26, 4], [10, 17, 5]], ([a, b, c]) => [
    [hit(a), { rate: 0.72, hp: 65, lp: 1500, len: 0.4, fade: 0.3, cut: [500, -4, 0.8] }],
    [hit(b), { rate: 0.8, hp: 65, lp: 3000, len: 0.35, fade: 0.25, ms: 45, db: -2, cut: [500, -4, 0.8] }],
    [splat(c), { rate: 0.7, hp: 250, lp: 4000, len: 0.4, fade: 0.3, ms: 30, db: -5 }],
  ]) },

  // ------------------------------------------------------------------ places. One take for each ear
  // Open ground: a few soft returns from far off, and air between.
  open: { echo: { seconds: 0.9, after: 0.03, wash: 0.1, bright: 6000, dull: 2500, returns: [[0.11, 0.5, 0.012], [0.21, 0.4, 0.02], [0.36, 0.28, 0.035], [0.55, 0.15, 0.05]] } },
  // Under stone: walls close by, then a long dark hall.
  deep: { echo: { seconds: 2.6, after: 0.035, wash: 0.42, bright: 4500, dull: 700, returns: [[0.018, 0.7, 0.002], [0.029, 0.6, 0.003], [0.043, 0.5, 0.004], [0.061, 0.4, 0.006]] } },
}
