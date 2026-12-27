// What each layer of combat is made from. tape.mjs says what the options mean, and what a layer is for is in src/app/combat/layered/table.ts.
import { gyreAt } from '../src/sim/spells.ts'

const OLD = 'sound-sources/cc0', NEW = 'sound-sources-layered/clips', MORE = 'sound-sources-layered/clips2', RUNG = 'sound-sources-layered/clips3', WILD = 'sound-sources-layered/clips4', CAST = 'sound-sources-layered/clips5', HORN = 'sound-sources-layered/clips6', BENCH = 'sound-sources-layered/clips7'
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
const voice = (f) => `${OLD}/creatures/${f}.ogg`
const npc = (f) => `${OLD}/rpg/RPG Sound Pack/NPC/${f}.wav`
const sfx = (f) => `${OLD}/sfx100/${f}.ogg`
const rpg = (f) => `${OLD}/rpg80/${f}.ogg`
const fall = (f) => `${OLD}/breaking/bfh1_${f}.ogg`
const iron = (f) => `${OLD}/metalwood/${f}.ogg`
const bang = (f) => `${OLD}/bangs/${f}.ogg`
const blades = (f) => `${NEW}/medieval/${f}.wav`
/** A singing bowl, a cymbal played with a bow, and two wine glasses rubbed at the rim. The bowl and the glasses are given as the note wanted, in hertz. */
const BOWL = `${RUNG}/202004.mp3`, bowl = (...hz) => hz.map((f) => f / 318), CYMBAL = `${RUNG}/333063.mp3`
const GLASS = `${RUNG}/256251.mp3`, glass = (hz) => hz / 1478, THIN = `${RUNG}/338730.mp3`, thin = (hz) => hz / 1667
const wild = (n) => `${WILD}/${n}.mp3`
const cast = (n) => `${CAST}/${n}.mp3`
const horn = (n) => `${HORN}/${n}.mp3`
const bench = (n) => `${BENCH}/${n}.mp3`
const drawn = (n) => `${OLD}/rpg/RPG Sound Pack/battle/sword-unsheathe${n}.wav`
/** The plain notes everything that is picked up has always had. */
const notes = (hz, ms, apart, o = {}) => hz.map((hz, i) => ['tone', { hz, len: 0.34, ms: ms + i * apart, ...o }])
const each = (list, make) => list.map(make)

/** Cold iron struck clean: the anvil, and the piece on it ringing in E. For `len` seconds. */
const RING = (len) => [
  [`${BENCH}/270588.mp3`, { from: 0.4, rate: 1, hp: 400, lp: 10000, len: 0.45, fade: 0.36 }],
  [hit(14), { rate: 0.8, hp: 75, lp: 700, len: 0.22, fade: 0.16, db: -3, drive: 2, cut: [650, -7, 0.7] }],
  [gear('metal-ringing'), { rate: 1319 / 3513, hp: 500, lp: 9000, len, fade: len * 0.85, db: -5 }],
  [sfx('gong_01'), { rate: 659 / 1010, hp: 400, lp: 8000, len, fade: len * 0.85, db: -8 }],
]
/** Small chimes running down, and a bowed edge of light behind them. */
const SHIMMER = (db) => [
  [`${BENCH}/796546.mp3`, { voice: true, rate: 0.95, hp: 2000, lp: 12000, len: 1.7, fade: 1, db, ms: 70 }],
  [CYMBAL, { voice: true, from: 1, rate: 1.3, hp: 2500, lp: 10000, len: 1.7, grow: 0.4, fade: 1.1, db: db - 4, ms: 80 }],
]
/** A core that is awake: a low fifth of the drone's own note, with a slow beat in it. */
const HUM = (len, db) => [
  ...[[82.4, 0], [83.6, -2], [164.8, -2], [166.2, -4], [247, -9]].map(([hz, d]) => ['tone', { hz, len, wave: 'sine', db: db + d, ms: 30 }]),
  [BOWL, { voice: true, from: 9, rate: bowl(165)[0], hp: 100, len, grow: 0.5, fade: len * 0.6, db: db - 3 }],
]

/** The hump that makes a blow sound like wood. Turned down wherever a body is struck. */
const NO_WOOD = [650, -7, 0.7]

export const RECIPES = {
  // ------------------------------------------------------------------ weapons
  // The heavy sword's little brother: the same kind of swing about an octave above it, a single swell, and a hint of steel. What is bright
  // is shorter than the body, so that the last thing heard is low and not a hiss. There, back, and the bigger swing of the leap.
  'sword-air': { crest: 0.075, len: 0.2, drive: 1, takes: each([[34, 1.3, 12], [31, 1.22, 20], [36, 1.28, 17]], ([a, rate, b]) => [
    [swish(a), { soft: true, rate: [rate * 1.08, rate * 0.92], hp: 180, fade: 0.1 }],
    [swish(b), { soft: true, rate: rate * 1.5, db: -3, hp: 350, lp: 4500, len: 0.12, fade: 0.08 }],
    [AIR, { soft: true, from: 1.2, rate: 1.1, db: -5, hp: 900, lp: 5000, len: 0.13, fade: 0.09 }],
    [blade(8), { soft: true, rate: [0.62, 0.52], hp: 1800, lp: 5500, len: 0.15, fade: 0.11, db: -9 }],
  ]) },
  'sword-back': { crest: 0.075, len: 0.2, drive: 1, takes: each([[29, 1.45, 15], [33, 1.36, 22], [42, 1.42, 16]], ([a, rate, b]) => [
    [swish(a), { soft: true, rate: [rate * 0.95, rate * 1.05], hp: 200, fade: 0.09 }],
    [swish(b), { soft: true, rate: rate * 1.4, db: -3, hp: 400, lp: 5000, len: 0.11, fade: 0.07 }],
    [AIR, { soft: true, from: 1.24, rate: 1.2, db: -5, hp: 1000, lp: 5500, len: 0.12, fade: 0.08 }],
    [blade(8), { soft: true, rate: [0.6, 0.68], hp: 1900, lp: 6000, len: 0.14, fade: 0.1, db: -9 }],
  ]) },
  'sword-leap': { crest: 0.2, len: 0.42, drive: 1, takes: each([[37, 1, 34], [41, 0.95, 31]], ([a, rate, b]) => [
    [swish(a), { soft: true, rate: [rate * 1.05, rate * 0.85], hp: 120, fade: 0.2 }],
    [swish(b), { soft: true, rate: rate * 1.5, db: -3, hp: 300, lp: 3000, len: 0.25, fade: 0.15 }],
    [AIR, { soft: true, from: 1.15, rate: 0.9, db: -4, hp: 700, lp: 5000, len: 0.28, fade: 0.2 }],
    [blade(8), { soft: true, rate: [0.52, 0.42], hp: 1400, lp: 5000, len: 0.3, fade: 0.22, db: -8 }],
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
    [hit(n), { rate, hp: 85, lp: 1000, len: 0.36, fade: 0.24, drive: 3.4, cut: [NO_WOOD, [230, 6, 0.8]] }],
    [`${OLD}/sfx100/slam_0${s}.ogg`, { rate: rate * 0.95, hp: 90, lp: 1400, len: 0.35, fade: 0.25, db: -3, drive: 2, cut: [NO_WOOD, [240, 5, 0.8]] }],
  ]) },
  // The crack of a real pistol, the body of a bigger gun, and a punch where a small speaker can still play it. Real guns ring at 600 to
  // 1200 Hz too, which is what sounded hollow, so that is turned down in all of them.
  'pistol-shot': { len: 0.36, drive: 2.2, takes: each([['1911/A_42P', 0.8, 0.5, 14, 1], ['1911/A_42P', 4.85, 4.0, 17, 0.95], ['Bersa/F_47P', 0.2, 0.5, 12, 1.04], ['Bersa/F_47P', 4.28, 4.0, 18, 0.98], ['1911/A_42P', 0.8, 4.0, 10, 1.08]], ([f, from, low, n, rate]) => [
    [gun(f), { from, rate: 1.15 * rate, hp: 1400, lp: 14000, len: 0.3, fade: 0.26, drive: 3, cut: [[900, -8, 0.8], [3500, 4, 0.7]] }],
    [gun('Model 1894/L_23P'), { from: low, rate: rate * 0.95, hp: 90, lp: 2500, len: 0.25, fade: 0.2, drive: 2, db: -5, cut: [800, -9, 0.7] }],
    [hit(n), { rate: 1.1 * rate, hp: 90, lp: 900, len: 0.18, fade: 0.13, drive: 2.5, db: -7, cut: NO_WOOD }],
  ]) },
  'pistol-edge': { len: 0.1, takes: each([12, 13, 16, 18], (n) => [[hit(n), { rate: 1.35, hp: 500, lp: 9000, len: 0.1, fade: 0.08, cut: NO_WOOD }]]) },

  // A rifle: a whip of a crack, and a body tighter and lower than the pistol's.
  'piercer-shot': { len: 0.5, drive: 2.4, takes: each([['Mosin Nagant/M_21P', 1.0, 0.5, 14, 1], ['Mosin Nagant/M_21P', 4.99, 4.0, 5, 0.95], ['Mosin Nagant/M_21P', 9.13, 0.5, 17, 1.05]], ([f, from, low, n, rate]) => [
    [gun(f), { from, rate: 1.25 * rate, hp: 1500, db: 3, lp: 15000, len: 0.4, fade: 0.34, drive: 4, cut: [[900, -8, 0.8], [4500, 5, 0.7]] }],
    [gun('Model 1894/L_23P'), { from: low, rate: rate * 0.8, hp: 85, lp: 2200, len: 0.32, fade: 0.25, drive: 2.4, db: -3, cut: [800, -9, 0.7] }],
    [hit(n), { rate: 0.9 * rate, hp: 85, lp: 800, len: 0.22, fade: 0.16, drive: 2.5, db: -5, cut: NO_WOOD }],
    [AIR, { rate: [2.6, 1.8], from: 1.1, len: 0.3, hp: 2500, db: -16, ms: 30, fade: 0.25 }],
  ]) },
  // Clean through, and on.
  'piercer-edge': { len: 0.2, takes: each([[4, 12], [6, 13], [3, 18]], ([m, n]) => [
    [metal(m), { rate: 1.5, hp: 2200, lp: 13000, len: 0.18, fade: 0.15 }],
    [hit(n), { rate: 1.1, hp: 200, lp: 5000, len: 0.12, fade: 0.09, db: -3, cut: NO_WOOD }],
  ]) },
  // A thump out of a wide barrel, and the shell going up.
  'mortar-shot': { len: 0.7, drive: 2, takes: each([[1, 5, 1], [3, 10, 0.94], [1, 26, 1.05]], ([c, n, rate], i) => [
    [bang('bang_03'), { rate: 0.72 * rate, hp: 65, lp: 1400, len: 0.4, fade: 0.28, drive: 2.4, cut: [450, -5, 0.8] }],
    [bang(`cannon_0${c}`), { rate: 0.9 * rate, hp: 90, lp: 5000, len: 0.3, fade: 0.24, db: -6, cut: NO_WOOD }],
    [hit(n), { rate: 0.7 * rate, hp: 65, lp: 700, len: 0.25, fade: 0.18, db: -3, drive: 2, cut: NO_WOOD }],
    [AIR, { rate: [1.1, 2.4], from: 1.1 + i * 0.05, len: 0.55, hp: 900, lp: 8000, db: -12, ms: 90, fade: 0.4 }],
  ]) },
  // Long and thin, so it hisses more than it whistles.
  'staff-air': { crest: 0.12, len: 0.34, drive: 1, takes: each([[12, 1.05, 20], [22, 1.15, 17], [16, 1, 15]], ([a, rate, b], i) => [
    [swish(a), { soft: true, rate, hp: 250, fade: 0.14 }],
    [swish(b), { soft: true, rate: rate * 1.8, db: -5, ms: 14, hp: 800, fade: 0.12 }],
    [AIR, { soft: true, from: 1.2 + i * 0.03, len: 0.3, rate: 1.1, db: -2, hp: 1100, lp: 8000, fade: 0.2 }],
  ]) },
  // The iron at the end of it.
  'staff-edge': { len: 0.24, takes: each([[0, 5], [0.42, 3], [3.05, 6]], ([from, m]) => [
    [blades('Dagger Spear Blade on Blade'), { from, rate: 0.8, hp: 1500, lp: 10000, len: 0.2, fade: 0.17, db: -4 }],
    [metal(m), { rate: 0.95, hp: 900, lp: 9000, len: 0.14, fade: 0.11, drive: 1.6 }],
  ]) },
  'staff-weight': { len: 0.24, takes: each([[14, 0.92], [17, 0.9], [15, 0.88]], ([n, rate]) => [
    [hit(n), { rate, hp: 75, lp: 750, len: 0.24, fade: 0.17, drive: 2.2, cut: [NO_WOOD, [150, 3, 0.8]] }],
  ]) },

  // ------------------------------------------------------------------ dust, and what it pays for
  // A breath of fine sand going past, and nothing that rings.
  dust: { len: 0.3, drive: 1, takes: each([['L2', 1.5, 1.2], ['R1', 1.7, 1.5], ['L2', 1.9, 0.9]], ([f, rate, air]) => [
    [`${MORE}/fantozzi/Fantozzi-footsteps/flac/Fantozzi-Sand${f}.flac`, { rate, hp: 1400, lp: 9000, len: 0.22, fade: 0.17 }],
    [AIR, { voice: true, from: air, rate: [0.8, 1.7], hp: 1200, lp: 8000, len: 0.28, grow: 0.1, fade: 0.12, db: -4 }],
  ]) },
  // Enough for one more: a short clear note, with a knock under it so that it is felt as well.
  enough: { len: 0.42, drive: 1, takes: [[
    ['tone', { hz: 659, len: 0.38 }],
    [THIN, { voice: true, from: 5, rate: thin(1318.5), hp: 600, len: 0.38, fade: 0.35, db: -8 }],
    [gear('metal-ringing'), { rate: 1319 / 3513, hp: 900, lp: 9000, len: 0.34, fade: 0.3, db: -9 }],
    [hit(16), { rate: 1.1, hp: 110, lp: 900, len: 0.1, fade: 0.08, db: -12, cut: NO_WOOD }],
  ]] },

  // ------------------------------------------------------------------ heavy attacks, all of them in E like the drone. How long each takes is in src/sim/weapons.ts
  // Clean Line. The note is drawn up and out of the way by a blade at a run, a quarter of a second in all.
  'line-go': { crest: 0.17, len: 0.42, drive: 1.1, takes: each([[29, 1.5, ''], [33, 1.4, '3']], ([a, rate, s]) => [
    [BOWL, { voice: true, from: 10, rate: bowl(330, 740), hp: 150, len: 0.3, fade: 0.18, db: -5 }],
    [swish(a), { soft: true, rate: [rate * 1.1, rate * 0.8], hp: 200, fade: 0.16 }],
    [AIR, { soft: true, from: 1.15, rate: [0.9, 1.6], hp: 600, lp: 8000, len: 0.36, fade: 0.2, db: -2 }],
    [`${OLD}/rpg/RPG Sound Pack/battle/sword-unsheathe${s}.wav`, { voice: true, rate: [0.9, 1.3], hp: 2200, lp: 11000, len: 0.3, fade: 0.15, grow: 0.3, db: -8 }],
  ]) },
  // Everything stands still. A boot on stone, and the thinnest ring, going up.
  'line-stop': { len: 0.24, drive: 1, takes: each([['L2', 1], ['R1', 0.95]], ([f, rate]) => [
    [`${MORE}/fantozzi/Fantozzi-footsteps/flac/Fantozzi-Sand${f}.flac`, { rate: 0.8 * rate, hp: 250, lp: 6000, len: 0.16, fade: 0.1, db: -3 }],
    [THIN, { voice: true, from: 3, rate: [thin(1976), thin(2637)], hp: 900, len: 0.22, grow: 0.15, fade: 0.03, db: -4 }],
    [GLASS, { voice: true, from: 2, rate: [glass(988), glass(1318.5)], hp: 500, len: 0.22, grow: 0.1, fade: 0.03, db: -8 }],
  ]) },
  // Six cuts inside a tenth of a second, one deep blow under them, and the note of the hum ringing in steel as they fall apart.
  'line-open': { len: 1.25, drive: 1.9, takes: each([[[4, 6, 3, 2, 5, 4], 5, 1], [[3, 5, 4, 6, 2, 3], 26, 0.96]], ([cuts, low, rate]) => [
    ...cuts.flatMap((m, i) => [
      [metal(m), { rate: (1.05 + i * 0.07) * rate, hp: 900, lp: 12000, len: 0.13, fade: 0.1, drive: 1.8, db: -Math.abs(i - 1) * 0.8, ms: [0, 16, 34, 55, 79, 108][i] }],
      [swish(29 + i), { rate: 2.1 + i * 0.12, hp: 900, lp: 9000, len: 0.09, fade: 0.06, db: -8, ms: [0, 16, 34, 55, 79, 108][i] }],
    ]),
    [hit(low), { rate: 0.86, hp: 100, lp: 1600, len: 0.34, fade: 0.25, drive: 3.4, db: -1, cut: [NO_WOOD, [220, 5, 0.8]] }],
    [splat(4), { rate: 0.7, hp: 150, lp: 5000, len: 0.4, fade: 0.3, db: -7, ms: 60, cut: NO_WOOD }],
    [gear('metal-ringing'), { rate: 2637 / 3513, hp: 1200, lp: 12000, len: 0.62, fade: 0.55, db: -8, ms: 20 }],
    [GLASS, { voice: true, from: 4, rate: glass(1318.5), hp: 500, len: 1.15, fade: 1.05, db: -10, ms: 60 }],
    [BOWL, { voice: true, from: 12, rate: bowl(659)[0], hp: 200, len: 1.15, fade: 1.05, db: -9, ms: 40 }],
  ]) },
  // Its shadow runs back: the same rush the other way round, thinner, with three light cuts in it and no weight.
  'line-back': { len: 0.6, drive: 1.3, takes: each([[31, [5, 3, 6]], [35, [4, 6, 2]]], ([a, cuts]) => [
    [swish(a), { rate: [1.5, 1.05], hp: 300, lp: 8000, len: 0.3, fade: 0.18, db: -2 }],
    [AIR, { from: 1.15, rate: [1.5, 0.8], hp: 500, lp: 7000, len: 0.26, fade: 0.18, db: -6 }],
    ...cuts.map((m, i) => [metal(m), { rate: 1.35 - i * 0.08, hp: 1200, lp: 12000, len: 0.1, fade: 0.08, db: -5 - i, ms: 20 + i * 55 }]),
    [GLASS, { voice: true, from: 4, rate: glass(988), hp: 500, len: 0.5, fade: 0.42, db: -13, ms: 30 }],
  ]) },
  // The last cut, across all of it: one long clean stroke, and the note above the one before.
  'line-across': { len: 1, drive: 1.6, takes: each([[33, 4, 1], [37, 6, 0.97]], ([a, m, rate]) => [
    [swish(a), { rate: [1.9 * rate, 1.2], hp: 400, lp: 9000, len: 0.26, fade: 0.16, db: -1 }],
    [metal(m), { rate: 1.15 * rate, hp: 900, lp: 12000, len: 0.2, fade: 0.16, drive: 1.8, db: -2, ms: 24 }],
    [hit(5), { rate: 0.9, hp: 100, lp: 1500, len: 0.26, fade: 0.2, drive: 2.6, db: -5, cut: NO_WOOD, ms: 20 }],
    [GLASS, { voice: true, from: 4, rate: glass(1976), hp: 500, len: 0.9, fade: 0.8, db: -10, ms: 30 }],
  ]) },
  // Undertow. The note sinks as the hook goes round, with its chain behind it.
  'undertow-go': { crest: 0.18, len: 0.42, drive: 1.1, takes: each([[34, 0.95, 1], [37, 0.9, 2]], ([a, rate, c]) => [
    [BOWL, { voice: true, from: 10, rate: bowl(330, 147), hp: 80, len: 0.4, fade: 0.2, db: -2 }],
    [swish(a), { soft: true, rate: [rate * 1.1, rate * 0.75], hp: 100, fade: 0.2 }],
    [rpg(`chain_0${c}`), { rate: 0.9, hp: 900, lp: 8000, len: 0.36, fade: 0.2, db: -7 }],
  ]) },
  // The hooks bite, then the whole floor is dragged one way: it swells until the rip cuts it off, 0.32 s later.
  'undertow-pull': { len: 0.4, drive: 1.5, takes: each([[3, 1.3, 2.4], [5, 1.4, 2.2]], ([m, air, stone]) => [
    [metal(m), { rate: 0.7, hp: 500, lp: 7000, len: 0.14, fade: 0.11, db: -5 }],
    [rpg('chain_03'), { rate: 0.8, hp: 700, lp: 8000, len: 0.3, fade: 0.2, db: -7, ms: 30 }],
    [AIR, { voice: true, from: air, rate: [0.45, 1.5], hp: 120, lp: 5000, len: 0.38, grow: 0.05, bend: 1.8, fade: 0.05, db: 2 }],
    [`${MORE}/stonedoor/stone_door.ogg`, { voice: true, rate: [stone * 0.6, stone], hp: 180, lp: 6000, len: 0.38, grow: 0.1, bend: 1.5, fade: 0.05, db: -3 }],
    [CYMBAL, { voice: true, from: 1, rate: [0.5, 1.1], hp: 200, lp: 4000, len: 0.38, grow: 0, bend: 2, fade: 0.05, db: -4 }],
  ]) },
  // It breaks: cloth, meat and iron torn across, the weight of a wave under them, and the wash of it running out.
  'undertow-rip': { len: 1.35, drive: 2.3, takes: each([[4, 6, 5, 1], [5, 3, 26, 0.94]], ([s, m, low, rate]) => [
    [hit(low), { rate: 0.74 * rate, hp: 90, lp: 1700, len: 0.42, fade: 0.3, drive: 3.8, db: -1, cut: [NO_WOOD, [220, 5, 0.8]] }],
    [bang('cannon_02'), { rate: 0.8 * rate, hp: 95, lp: 2200, len: 0.55, fade: 0.4, db: -3, cut: [420, -4, 0.8] }],
    [metal(m), { rate: 0.62 * rate, hp: 500, lp: 8000, len: 0.32, fade: 0.26, drive: 2.4, db: -2 }],
    ...[0, 45, 95, 150].map((ms, i) => [splat(3 + (s + i) % 6), { rate: 1.25 - i * 0.12, hp: 400, lp: 8000, len: 0.16, fade: 0.1, db: -3 - i, ms, cut: NO_WOOD }]),
    [swish(38), { rate: [0.9, 0.5], hp: 120, lp: 5000, len: 0.5, fade: 0.35, db: -2, ms: 10 }],
    [sfx('splash_01'), { rate: [0.62, 0.45], hp: 250, lp: 5000, len: 1, fade: 0.75, db: -7, ms: 120 }],
    [AIR, { voice: true, from: 1.25, rate: [0.8, 0.35], hp: 150, lp: 3000, len: 1.1, fade: 0.95, db: -8, ms: 150 }],
  ]) },
  // Oathwings. A note climbs an octave in the time it takes to draw the arms in, and a voice with it.
  'wings-go': { crest: 0.14, len: 0.26, drive: 1.1, takes: each([10, 14], (from) => [
    [BOWL, { voice: true, from, rate: bowl(330, 659), hp: 150, len: 0.24, fade: 0.14 }],
    [voice('howl'), { voice: true, rate: [0.66, 1.32], hp: 250, lp: 6000, len: 0.24, grow: 0.1, fade: 0.12, db: -4 }],
    [AIR, { voice: true, from: 0.9, rate: [0.6, 1.5], hp: 400, lp: 7000, len: 0.24, grow: 0.05, fade: 0.12, db: -5 }],
  ]) },
  // A chord of gold in E major, struck and sung together, over three beats of something with great wings.
  'wings-fly': { len: 1.9, drive: 1.6, takes: each([[10, 1], [15, 0.97]], ([from, rate]) => [
    ...[[659, 0], [831, 1], [988, 2], [1318.5, 3]].flatMap(([hz, i]) => [
      [sfx('gong_01'), { rate: hz / 1010, hp: 200, lp: 7000, len: 1.3, fade: 1.1, db: -5 - i * 1.5, ms: i * 9 }],
      [voice('howl'), { voice: true, rate: hz / 500, hp: 250, lp: 6000, len: 0.75, fade: 0.55, db: -8 - i, ms: i * 14 }],
    ]),
    [BOWL, { voice: true, from, rate: bowl(330)[0], hp: 100, len: 1.8, fade: 1.6, db: -5 }],
    [THIN, { voice: true, from: 4, rate: thin(1661), hp: 600, len: 1.7, fade: 1.5, db: -12 }],
    [sfx('bell_01'), { rate: 1976 / 4709, hp: 700, lp: 9000, len: 1.3, fade: 1.1, db: -9 }],
    [hit(5), { rate: 0.7 * rate, hp: 65, lp: 1200, len: 0.32, fade: 0.24, drive: 2.6, db: 0, cut: NO_WOOD }],
    ...[0, 170, 340].flatMap((ms, i) => [
      [AIR, { from: 1.15, rate: [1.1 * rate, 0.6], hp: 200, lp: 5500, len: 0.2, fade: 0.14, db: -1 - i * 3, ms }],
      [gear('cloth-heavy'), { rate: 0.6 + i * 0.05, hp: 130, lp: 3000, len: 0.2, fade: 0.13, db: -3 - i * 3, ms, cut: NO_WOOD }],
    ]),
  ]) },
  // They turn: the chord's two lower notes again, softer, and the beats of the wings coming nearer.
  'wings-back': { len: 0.95, drive: 1.3, takes: each([[12, 1], [16, 0.97]], ([from, rate]) => [
    ...[659, 988].map((hz, i) => [voice('howl'), { voice: true, rate: hz / 500, hp: 250, lp: 6000, len: 0.7, grow: 0.3, fade: 0.35, db: -8 - i * 2 }]),
    [BOWL, { voice: true, from, rate: bowl(494)[0], hp: 150, len: 0.85, grow: 0.2, fade: 0.6, db: -7 }],
    ...[0, 170, 340].flatMap((ms, i) => [
      [AIR, { from: 1.15, rate: [0.7 * rate, 1.1], hp: 200, lp: 5500, len: 0.2, fade: 0.13, db: -7 + i * 2, ms }],
      [gear('cloth-heavy'), { rate: 0.62 + i * 0.05, hp: 130, lp: 3000, len: 0.2, fade: 0.13, db: -9 + i * 2, ms, cut: NO_WOOD }],
    ]),
  ]) },
  // Upheaval. A note is dragged down as the iron goes up, over 0.3 s.
  'upheaval-go': { crest: 0.3, len: 0.38, drive: 1.5, takes: each([[0.7, 34], [0.65, 31]], ([rate, a]) => [
    [BOWL, { voice: true, from: 10, rate: bowl(247, 104), hp: 60, len: 0.34, fade: 0.1 }],
    [iron('wood_squeak_01'), { voice: true, rate: [0.5, 0.75], hp: 400, lp: 4500, len: 0.28, grow: 0.3, fade: 0.1, db: -9 }],
    [voice('monster_07'), { voice: true, rate: [rate, rate * 1.35], hp: 90, lp: 2500, len: 0.33, grow: 0.2, fade: 0.06, db: -6 }],
    [AIR, { voice: true, from: 0.9, rate: [0.4, 1.1], hp: 90, lp: 4000, len: 0.34, grow: 0.02, bend: 2, fade: 0.04, db: 1 }],
  ]) },
  // The cleaver goes into the floor and stays there: the deepest blow of all, a crack that runs, and iron still humming in the stone.
  'upheaval-land': { len: 1.7, drive: 2.5, takes: each([[1, 1], [3, 0.95]], ([b, rate]) => [
    [`${RUNG}/524312.mp3`, { rate: 1.35 * rate, hp: 75, lp: 3500, len: 0.9, fade: 0.6, drive: 3, db: -4, cut: [240, 5, 0.8] }],
    [`${OLD}/cannon/cannon.ogg`, { rate: rate, hp: 80, lp: 2200, len: 1.1, fade: 0.8, drive: 3.4, db: -4, cut: [230, 5, 0.8] }],
    [iron('metal_slam_01'), { rate: 0.62 * rate, hp: 110, lp: 5000, len: 0.8, fade: 0.55, db: 0, cut: NO_WOOD }],
    [metal(5), { rate: 0.6, hp: 700, lp: 9000, len: 0.25, fade: 0.2, drive: 2, db: -4 }],
    [fall(`rock_breaking_0${b}`), { rate: 0.62 * rate, hp: 250, lp: 9000, len: 1.2, fade: 0.8, db: -2, ms: 20 }],
    [`${RUNG}/884959.mp3`, { from: 3.4, rate: 0.7, hp: 150, lp: 6000, len: 1.3, fade: 1.1, db: -9, ms: 60 }],
    [BOWL, { voice: true, from: 12, rate: bowl(123.5)[0], hp: 60, len: 1.5, fade: 1.3, db: -8 }],
  ]) },
  // Low stones on every side at once: many small cracks a hair apart, and crumbs.
  'upheaval-ring': { len: 0.7, drive: 1.6, takes: each([[1, 3], [3, 6]], ([b, n]) => [
    ...[0, 18, 41, 60, 88].map((ms, i) => [fall(`rock_breaking_0${1 + (b + i) % 3}`), { rate: 1.1 + i * 0.09, hp: 500, lp: 9000, len: 0.22, fade: 0.17, db: -3 - i, ms }]),
    [fall(`rock_falling_0${n}`), { rate: 0.95, hp: 500, lp: 9000, len: 0.5, fade: 0.35, db: -7, ms: 120 }],
  ]) },
  // A second row sets off: the first blow again from under the floor, with no iron in it.
  'upheaval-after': { len: 0.95, drive: 2.2, takes: each([[2, 1.05], [1, 1]], ([b, rate]) => [
    [`${OLD}/cannon/cannon.ogg`, { rate: 1.2 * rate, hp: 85, lp: 2000, len: 0.6, fade: 0.45, drive: 3, db: -4, cut: [230, 5, 0.8] }],
    [fall(`rock_breaking_0${b}`), { rate: 0.75 * rate, hp: 300, lp: 8000, len: 0.7, fade: 0.5, db: -2, ms: 10 }],
    [BOWL, { voice: true, from: 12, rate: bowl(165)[0], hp: 60, len: 0.9, fade: 0.75, db: -9 }],
  ]) },
  // One tooth: a crack, a slab shoved up through it, and crumbs.
  'upheaval-tooth': { len: 0.62, drive: 2.1, takes: each([[1, 5, 1.4, 1], [3, 10, 3.6, 0.92], [2, 26, 4.4, 1.06], [1, 14, 5.2, 0.86], [3, 17, 6, 1.1]], ([b, n, from, rate]) => [
    [fall(`rock_breaking_0${b}`), { rate: rate * (b === 2 ? 0.7 : 0.9), hp: 350, lp: 9000, len: 0.35, fade: 0.25 }],
    [hit(n), { rate: 0.8 * rate, hp: 105, lp: 1500, len: 0.22, fade: 0.16, drive: 3.4, db: -4, cut: [NO_WOOD, [220, 5, 0.8]] }],
    [`${RUNG}/884959.mp3`, { from, rate: 0.75 * rate, hp: 200, lp: 7000, len: 0.34, fade: 0.24, db: -1 }],
    [fall(`rock_falling_0${1 + (n % 8)}`), { rate: 0.9, hp: 500, lp: 9000, len: 0.3, fade: 0.2, db: -10, ms: 190 }],
  ]) },

  // Millstone. The note sinks as they wind up against it, and the chain of the weight creaks.
  'millstone-go': { crest: 0.3, len: 0.4, drive: 1.3, takes: each([[0.75, 32], [0.7, 36]], ([rate, a]) => [
    [BOWL, { voice: true, from: 10, rate: bowl(220, 123.5), hp: 60, len: 0.36, fade: 0.12, db: -2 }],
    [AIR, { voice: true, from: 0.9, rate: [0.35, 0.9], hp: 90, lp: 3500, len: 0.38, grow: 0.02, bend: 1.8, fade: 0.05 }],
    [swish(a), { soft: true, rate: [rate, rate * 0.7], hp: 90, lp: 4000, fade: 0.2, db: -4 }],
    [iron('wood_squeak_01'), { voice: true, rate: [0.45, 0.6], hp: 400, lp: 4000, len: 0.3, grow: 0.3, fade: 0.1, db: -12 }],
  ]) },
  // One turn: a slab of iron through the air, the edge of it along stone, and the weight arriving under both.
  'millstone-turn': { len: 0.72, drive: 2, takes: each([[5, 26, 34, 1], [3, 5, 37, 0.95], [6, 17, 31, 1.03]], ([m, n, a, rate]) => [
    [swish(a), { rate: [0.95 * rate, 0.55], hp: 90, lp: 4500, len: 0.42, fade: 0.28, db: 0 }],
    [hit(n), { rate: 0.72 * rate, hp: 80, lp: 1500, len: 0.34, fade: 0.25, drive: 3.2, db: -2, cut: [NO_WOOD, [210, 5, 0.8]] }],
    [metal(m), { rate: 0.6 * rate, hp: 500, lp: 7000, len: 0.3, fade: 0.24, drive: 1.8, db: -6 }],
    [`${MORE}/stonedoor/stone_door.ogg`, { rate: 1.7 * rate, hp: 250, lp: 6000, len: 0.36, fade: 0.26, db: -8, ms: 20 }],
    [BOWL, { voice: true, from: 12, rate: bowl(165)[0], hp: 70, len: 0.68, fade: 0.55, db: -10 }],
  ]) },
  // Headsman. Off the floor: cloth and a breath, a note that climbs, and then it thins out to nothing at the top.
  'headsman-go': { crest: 0.2, len: 0.38, drive: 1.2, takes: each([[0.8, 30], [0.75, 35]], ([rate, a]) => [
    [gear('cloth-heavy'), { rate: 0.8 * rate, hp: 150, lp: 3500, len: 0.2, fade: 0.14, db: -3, cut: NO_WOOD }],
    [BOWL, { voice: true, from: 10, rate: bowl(165, 330), hp: 80, len: 0.34, fade: 0.2, db: -3 }],
    [swish(a), { soft: true, rate: [rate * 0.8, rate * 1.4], hp: 150, lp: 6000, fade: 0.2, db: -2 }],
    [voice('monster_07'), { voice: true, rate: [rate, rate * 1.4], hp: 120, lp: 2500, len: 0.3, grow: 0.15, fade: 0.12, db: -9 }],
  ]) },
  // One stroke, all the way through: iron, the block under it, and a low bell that says it is over.
  'headsman-land': { len: 1.7, drive: 2.8, takes: each([[1, 5, 1], [3, 26, 0.95]], ([b, n, rate]) => [
    [hit(n), { rate: 0.62 * rate, hp: 70, lp: 1500, len: 0.5, fade: 0.36, drive: 4, db: 0, cut: [NO_WOOD, [200, 5, 0.8]] }],
    [iron('metal_slam_01'), { rate: 0.7 * rate, hp: 110, lp: 6000, len: 0.6, fade: 0.42, db: 0, cut: NO_WOOD }],
    [metal(4), { rate: 0.85, hp: 900, lp: 11000, len: 0.18, fade: 0.14, drive: 2.2, db: -2 }],
    [splat(5), { rate: 0.7, hp: 200, lp: 5000, len: 0.35, fade: 0.26, db: -7, ms: 12, cut: NO_WOOD }],
    [`${OLD}/cannon/cannon.ogg`, { rate: 1.1 * rate, hp: 75, lp: 1800, len: 0.8, fade: 0.6, drive: 3, db: -5, cut: [230, 5, 0.8] }],
    [fall(`rock_breaking_0${b}`), { rate: 0.7 * rate, hp: 300, lp: 8000, len: 0.6, fade: 0.45, db: -8, ms: 30 }],
    [BOWL, { voice: true, from: 12, rate: bowl(82.4)[0], hp: 55, len: 1.6, fade: 1.4, db: -6, ms: 20 }],
  ]) },
  // The crack runs on, thin and quick, with nothing heavy in it.
  'headsman-after': { len: 0.6, drive: 1.7, takes: each([[1, 1], [3, 0.94]], ([b, rate]) => [
    [fall(`rock_breaking_0${b}`), { rate: 1.05 * rate, hp: 450, lp: 9000, len: 0.45, fade: 0.33, db: -1 }],
    [hit(10), { rate: 0.9, hp: 110, lp: 1300, len: 0.2, fade: 0.15, drive: 2.6, db: -6, cut: NO_WOOD }],
  ]) },
  'headsman-tooth': { len: 0.4, drive: 1.6, takes: each([[1, 1.4, 1], [3, 3.6, 0.94], [2, 4.4, 1.05]], ([b, from, rate]) => [
    [fall(`rock_breaking_0${b}`), { rate: rate * (b === 2 ? 0.9 : 1.2), hp: 500, lp: 9000, len: 0.24, fade: 0.18 }],
    [`${RUNG}/884959.mp3`, { from, rate: 0.95 * rate, hp: 300, lp: 7000, len: 0.24, fade: 0.18, db: -3 }],
  ]) },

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
    [`${OLD}/bangs/cannon_02.ogg`, { rate: 0.8 * rate, hp: 75, lp: 3500, len: 0.6, fade: 0.4, drive: 2, cut: [[480, -5, 0.8], [220, 3, 0.8]] }],
    [`${OLD}/sfx100/slam_07.ogg`, { rate: 0.75 * rate, hp: 70, lp: 7000, len: 0.6, fade: 0.4, db: -2 }],
    [`${OLD}/breaking/bfh1_rock_breaking_0${a}.ogg`, { rate: 0.75 * rate, hp: 300, lp: 8000, len: 0.8, fade: 0.5, db: -4, ms: 25 }],
    [`${OLD}/rpg80/stones_0${b}.ogg`, { rate: 0.8, hp: 500, lp: 7000, len: 0.6, fade: 0.4, db: -13, ms: 280 }],
  ]) },
  // The Works. Dry stems snapping, and the wire they grew round.
  'hit-thorn': { len: 0.3, takes: each([[1, 1.15, 0.7, '03'], [2, 1.25, 0.95, '05'], [3, 1.1, 1.25, '07'], [4, 1.3, 0.8, '03']], ([w, rate, from, s], i) => [
    [iron(`wood_cracking_0${w}`), { rate, hp: 800, lp: 11000, len: 0.12, fade: 0.09, drive: 2 }],
    [wild(383449), { from: 1, rate: 0.8 + i * 0.07, hp: 900, lp: 10000, len: 0.16, fade: 0.12, db: -3 }],
    [sfx(`spring_${s}`), { rate: 1.1 * rate, hp: 500, lp: 7000, len: 0.26, fade: 0.22, db: -9 }],
    [hit(17), { rate: 1.1, hp: 150, lp: 900, len: 0.12, fade: 0.09, db: -5, cut: NO_WOOD }],
    [wild(538152), { rate: 1.1, hp: 1200, lp: 9000, len: 0.2, fade: 0.16, db: -11, ms: 45 }],
  ]) },
  // Thin old copper: a clonk with a dent in it, and hardly any ring.
  'hit-copper': { len: 0.32, drive: 1.6, takes: each([['01', 1.05, 9], ['02', 1, 10], ['01', 0.92, 11], ['02', 1.12, 12]], ([p, rate, m]) => [
    [sfx(`pot_${p}`), { rate, hp: 350, lp: 6500, len: 0.28, fade: 0.24, drive: 2 }],
    [sfx(`metal_${String(m).padStart(2, '0')}`), { rate: 0.9 * rate, hp: 700, lp: 7000, len: 0.18, fade: 0.15, db: -5 }],
    [iron('metal_sheet_02'), { rate: 1.2 * rate, hp: 900, lp: 6000, len: 0.2, fade: 0.17, db: -9 }],
    [hit(14), { rate: 1, hp: 130, lp: 800, len: 0.12, fade: 0.09, db: -5, cut: NO_WOOD }],
  ]) },
  // Ribs over iron: a crack first, and the frame under it.
  'hit-beast': { len: 0.4, drive: 1.8, takes: each([[1, 3, 0.85, 2], [3, 4, 0.8, 4], [5, 5, 0.9, 0], [7, 6, 0.78, 6]], ([e, m, rate, r]) => [
    [`${NEW}/eating/crunch.${e}.ogg`, { rate: 0.75, hp: 600, lp: 8000, len: 0.18, fade: 0.14, drive: 2 }],
    [metal(m), { rate: rate * 0.85, hp: 280, lp: 5000, len: 0.34, fade: 0.28, db: -3, cut: [700, -4, 0.8] }],
    [hit(5), { rate: rate, hp: 80, lp: 900, len: 0.2, fade: 0.15, db: -2, cut: NO_WOOD }],
    [rattle(r), { rate: 0.65, hp: 800, lp: 7000, db: -10, ms: 70 }],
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
  'kill-iron': { len: 0.6, drive: 1.8, takes: each([[2, 'creatures/grunt_01', 0.85], [3, 'creatures/monster_07', 1.1], [2, 'rpg80/creature_roar_02', 0.95]], ([m, v, rate], i) => [
    [`${OLD}/${v}.ogg`, { rate: [rate * 1.1, rate * 0.8], hp: 100, lp: 3000, len: 0.42, fade: 0.25, ms: 30 }],
    [`${OLD}/breaking/bfh1_metal_falling_0${m}.ogg`, { rate: 0.8, hp: 300, lp: 7000, len: 0.32, fade: 0.22, db: -3, ms: 150 }],
    [`${OLD}/metalwood/metal_slam_01.ogg`, { rate: 0.75 + i * 0.05, hp: 85, lp: 2500, len: 0.35, fade: 0.27, db: -1, ms: 190, cut: NO_WOOD }],
  ]) },
  // A bush coming down, with a wheel in it.
  'kill-thorn': { len: 0.62, takes: each([[1, 2, '04'], [2, 4, '06'], [1, 3, '04']], ([w, m, s], i) => [
    [iron(`wood_breaking_0${w}`), { rate: 1.15, hp: 900, lp: 10000, len: 0.3, fade: 0.2, ms: 25 }],
    [wild(764900), { from: 2, rate: 1 + i * 0.08, hp: 700, lp: 9000, len: 0.45, fade: 0.3, db: -3, ms: 60 }],
    [sfx(`spring_${s}`), { rate: [1.1, 0.6], hp: 350, lp: 6000, len: 0.5, fade: 0.35, db: -8, ms: 40 }],
    [fall(`metal_falling_0${m}`), { rate: 1.05, hp: 500, lp: 7000, len: 0.35, fade: 0.25, db: -7, ms: 210 }],
  ]) },
  // A pan dropped, and the last of its steam.
  'kill-copper': { len: 0.62, drive: 1.5, takes: each([[3, 1.1, '01'], [5, 1, '02'], [4, 1.05, '01']], ([m, rate, p]) => [
    [fall(`metal_falling_0${m}`), { rate, hp: 450, lp: 8000, len: 0.45, fade: 0.3, ms: 30 }],
    [sfx(`pot_${p}`), { rate: 0.72 * rate, hp: 300, lp: 5000, len: 0.3, fade: 0.25, db: -3, ms: 150 }],
    [`${RUNG}/457294.mp3`, { voice: true, rate: [1.5, 0.8], hp: 1200, lp: 7000, len: 0.55, fade: 0.45, db: -8, ms: 40 }],
  ]) },
  // A whine cut off, bones, and the frame dropping on them.
  'kill-beast': { len: 0.68, drive: 1.7, takes: each([['hurt_02', 1, 2, 3], ['hurt_04', 0.9, 3, 1], ['grunt_03', 1.05, 5, 6]], ([v, rate, m, r]) => [
    [voice(v), { rate: [rate, rate * 0.6], hp: 180, lp: 4000, len: 0.34, fade: 0.2, ms: 25 }],
    ...[110, 190, 290].map((ms, i) => [rattle((r + i * 3) % 10), { rate: 0.6 + i * 0.08, hp: 600, lp: 7000, db: -4 - i * 2, ms }]),
    [iron('metal_slam_01'), { rate: 0.8, hp: 90, lp: 2800, len: 0.36, fade: 0.28, db: -1, ms: 170, cut: NO_WOOD }],
    [fall(`metal_falling_0${m}`), { rate: 0.8, hp: 400, lp: 6000, len: 0.35, fade: 0.25, db: -6, ms: 220 }],
  ]) },
  // Something full bursts: small beside a bloat, and wetter.
  'kill-toad': { len: 0.7, drive: 2, takes: each([[1, 5, 1], [2, 3, 0.92]], ([p, s, rate]) => [
    [sfx(`plop_0${p}`), { rate: 0.6 * rate, hp: 90, lp: 5000, len: 0.3, fade: 0.2 }],
    [splat(s), { rate: 0.8 * rate, hp: 120, lp: 6000, len: 0.45, fade: 0.3, db: -1, cut: NO_WOOD }],
    [hit(26), { rate: 0.7 * rate, hp: 70, lp: 900, len: 0.3, fade: 0.22, drive: 3, cut: NO_WOOD }],
    [sfx(`pot_0${p}`), { rate: 0.7, hp: 300, lp: 5000, len: 0.35, fade: 0.3, db: -7, ms: 30 }],
  ]) },
  // Everything it wore comes down on top of it. The door is last.
  felled: { len: 1.8, drive: 1.8, takes: [[
    [voice('monster_07'), { voice: true, rate: [0.75, 0.45], hp: 70, lp: 3000, len: 1.3, fade: 0.6 }],
    [rpg('creature_roar_03'), { voice: true, rate: [0.7, 0.45], hp: 110, lp: 3500, len: 1.3, fade: 0.6, db: -4 }],
    [fall('metal_falling_01'), { rate: 0.6, hp: 250, lp: 7000, len: 1, fade: 0.5, db: -4, ms: 300 }],
    [iron('metal_slam_01'), { rate: 0.55, hp: 90, lp: 4000, len: 0.8, fade: 0.5, db: -4, ms: 900 }],
  ]] },
  // Then it bursts.
  'kill-doorkeeper': { len: 1.3, drive: 1.8, takes: [[
    [`${OLD}/cannon/cannon.ogg`, { hp: 60, lp: 1500, len: 1, fade: 0.7, db: -3, drive: 2 }],
    [iron('metal_slam_01'), { rate: 0.5, hp: 65, lp: 4000, len: 0.9, fade: 0.6 }],
    [fall('rock_breaking_01'), { rate: 0.7, hp: 400, lp: 8000, len: 1.1, fade: 0.8, db: -5, ms: 40 }],
  ]] },
  // A thick door takes the blow: iron over a great dull weight, and hardly any ring.
  gate: { len: 0.5, drive: 1.8, takes: each([[1, 0.62], [3, 0.57], [2, 0.66]], ([b, rate], i) => [
    [iron('metal_slam_01'), { rate: rate + 0.1, hp: 100, lp: 5000, len: 0.45, fade: 0.35, drive: 2, cut: NO_WOOD }],
    [`${NEW}/impact/qubodupImpact/qubodupImpactMetal.flac`, { rate, hp: 500, lp: 7000, len: 0.35, fade: 0.25, db: -3 }],
    [fall(`rock_breaking_0${b}`), { rate: 1, hp: 1500, lp: 9000, len: 0.25, fade: 0.2, db: -11 }],
  ]) },
  // The door comes out of the floor, or the horns out of the wall: stone gives, then iron swings free.
  loosed: { len: 0.95, drive: 1.6, takes: each([[1.15, 1], [1.3, 3]], ([rate, b]) => [
    [`${MORE}/stonedoor/stone_door.ogg`, { voice: true, rate: [rate, rate * 1.35], hp: 120, lp: 8000, len: 0.45, fade: 0.1, grow: 0.4 }],
    [fall(`rock_breaking_0${b}`), { rate: 0.85, hp: 350, lp: 9000, len: 0.45, fade: 0.35, db: -3, ms: 380 }],
    [fall('metal_falling_01'), { rate: 0.7, hp: 300, lp: 7000, len: 0.5, fade: 0.35, db: -6, ms: 400 }],
  ]) },

  // ------------------------------------------------------------------ blasts
  // The weight of any explosion. What it throws about is a layer of its own.
  boom: { len: 1, drive: 2.4, takes: each([[1, 1, 0.5], [3, 0.94, 4], [1, 1.06, 4]], ([c, rate, low]) => [
    [`${OLD}/cannon/cannon.ogg`, { rate, hp: 65, lp: 2000, len: 0.9, fade: 0.65, drive: 3, db: -4 }],
    [bang('cannon_02'), { rate: 0.6 * rate, hp: 80, lp: 4500, len: 0.7, fade: 0.5, db: -1, cut: [420, -4, 0.8] }],
    [bang(`cannon_0${c}`), { rate: 0.8 * rate, hp: 120, lp: 9000, len: 0.35, fade: 0.28, db: -4, cut: NO_WOOD }],
    [gun('Model 1894/L_23P'), { from: low, rate: 0.7, hp: 110, lp: 5000, len: 0.5, fade: 0.4, db: -1, drive: 2, cut: NO_WOOD }],
  ]) },
  // Iron and stone thrown about.
  shards: { len: 0.75, takes: each([['rock_breaking_01', 2, 'rock_falling_08'], ['rock_breaking_03', 3, 'rock_falling_04'], ['rock_breaking_01', 5, 'rock_falling_01']], ([a, m, b]) => [
    [fall(a), { rate: 0.95, hp: 500, lp: 10000, len: 0.6, fade: 0.4 }],
    [fall(`metal_falling_0${m}`), { rate: 0.9, hp: 900, lp: 9000, len: 0.5, fade: 0.35, db: -7, ms: 90 }],
    [fall(b), { rate: 0.85, hp: 500, lp: 9000, len: 0.5, fade: 0.35, db: -7, ms: 210 }],
  ]) },
  // A bag of something, all over the floor.
  gore: { len: 0.8, takes: each([[4, 8, 'mud_07', 5], [5, 3, 'mud_10', 8], [7, 4, 'mud_16', 9]], ([a, b, m, l]) => [
    [splat(a), { rate: 0.7, hp: 150, lp: 7000, len: 0.5, fade: 0.35, cut: NO_WOOD }],
    [splat(b), { rate: 0.85, hp: 300, lp: 8000, len: 0.4, fade: 0.3, db: -3, ms: 110, cut: NO_WOOD }],
    [npc(`slime/slime${l}`), { rate: 0.8, hp: 300, lp: 7000, len: 0.4, fade: 0.25, db: -7, ms: 230 }],
    [`${NEW}/mud/${m}.ogg`, { rate: 0.9, hp: 400, lp: 8000, len: 0.35, fade: 0.25, db: -8, ms: 330 }],
  ]) },

  // ------------------------------------------------------------------ what enemies do. Each warning has its own voice, place in the
  // range from low to high, and rhythm, and none is longer than the attack it warns of
  // One short snarl.
  'warn-husk': { len: 0.42, takes: each([[2, 1.05], [15, 0.95], [10, 1.25]], ([n, rate]) => [
    [beast(n), { voice: true, rate: [rate * 0.9, rate * 1.25], hp: 350, lp: 6000, grow: 0.5, fade: 0.05 }],
  ]) },
  // A whisper, and something high being drawn tight.
  'warn-acolyte': { len: 0.68, drive: 1.2, takes: each([[8, 1.5], [6, 1.2]], ([n, rate]) => [
    [shade(n), { voice: true, rate: [rate, rate * 1.4], hp: 900, lp: 8000, grow: 0.3, fade: 0.05, db: -4 }],
    ...[1500, 2260].map((hz, i) => ['tone', { hz: [hz * 0.75, hz * 1.3], len: 5, wave: 'sine', db: -13 - i * 3 }]),
    [rpg('spell_02'), { rate: 1.1, hp: 2500, len: 0.5, fade: 0.4, db: -8 }],
  ]) },
  // A deep roar out of something large, and chains going up.
  'warn-brute': { len: 0.81, drive: 2, takes: each([['creature_roar_03', 0.95, 1], ['creature_roar_02', 1.25, 2]], ([v, rate, c]) => [
    [rpg(v), { voice: true, rate: [rate * 0.8, rate * 1.15], hp: 90, lp: 3500, grow: 0.5, fade: 0.08, drive: 2 }],
    [npc('giant/giant2'), { voice: true, rate: [0.6, 0.8], hp: 150, lp: 2500, grow: 0.5, fade: 0.08, db: -4 }],
    [rpg(`chain_0${c}`), { rate: 0.6, hp: 1500, lp: 9000, len: 0.6, fade: 0.3, db: -14 }],
  ]) },
  // Three dry clicks.
  'warn-mite': { len: 0.26, takes: each([[1, 1.1], [4, 1], [1, 1.25]], ([n, rate]) => [0, 75, 150].map((ms, i) =>
    [voice(`bug_0${n}`), { rate: rate * (1 + i * 0.12), hp: 1800, lp: 12000, len: 0.045, fade: 0.03, ms }])) },
  // Two snorts, and a hoof dragged back.
  'warn-ram': { len: 0.68, drive: 1.8, takes: each([[0.85, 'stones_01'], [0.92, 'stones_03']], ([rate, s]) => [
    [voice('nose'), { voice: true, rate, hp: 90, lp: 5000, len: 0.24, fade: 0.08, db: -3 }],
    [voice('nose'), { voice: true, rate: rate * 1.12, hp: 90, lp: 6000, len: 0.26, fade: 0.08, ms: 330 }],
    [rpg(s), { rate: 0.6, hp: 300, lp: 5000, len: 0.28, fade: 0.1, db: -8, ms: 190 }],
    [rpg(s), { rate: 0.66, hp: 300, lp: 5000, len: 0.28, fade: 0.1, db: -6, ms: 520 }],
  ]) },
  // A blade drawn along the rim of a shield.
  'warn-bulwark': { len: 0.63, takes: each([['', 0.62], ['5', 0.55]], ([n, rate]) => [
    [`${OLD}/rpg/RPG Sound Pack/battle/sword-unsheathe${n}.wav`, { voice: true, rate: [rate, rate * 1.15], hp: 1200, lp: 12000, len: 0.7, fade: 0.08, grow: 0.5 }],
    [iron('metal_sheet_03'), { voice: true, rate: [0.7, 1], hp: 700, lp: 7000, len: 0.65, fade: 0.1, db: -7, grow: 0.4 }],
  ]) },
  // A pot coming to the boil. The fuse.
  'warn-bloat': { len: 0.98, drive: 1.5, takes: each([[1, 0.62], [2, 0.6]], ([n, rate]) => [
    [voice(`burble_0${n}`), { voice: true, rate: [rate, rate * 1.9], hp: 200, lp: 6000, len: 1.1, grow: 0.35, fade: 0.05 }],
    [gear('bubble3'), { voice: true, rate: [0.5, 0.95], hp: 200, lp: 4000, len: 1.05, grow: 0.4, fade: 0.05, db: -4 }],
    [`${MORE}/cc0sfx2/sfx100v2_air_01.ogg`, { voice: true, rate: [0.7, 1.6], hp: 1500, lp: 11000, len: 1.1, grow: 0.08, fade: 0.04, db: -5 }],
  ]) },
  // The Works. A ratchet wound up, and stems drawn tight round it.
  'warn-briarling': { len: 0.52, takes: each([[0.35, 0.1, 1], [1.4, 2.1, 1.08]], ([from, b, rate]) => [
    [wild(588466), { voice: true, from, rate: [0.75 * rate, 1.6 * rate], hp: 500, lp: 7000, len: 0.55, grow: 0.35, fade: 0.04 }],
    [wild(409170), { voice: true, from: b, rate: [0.6, 1.1], hp: 300, lp: 8000, len: 0.55, grow: 0.3, fade: 0.04, db: -2 }],
    [sfx('spring_02'), { voice: true, rate: [0.7, 1.3], hp: 300, lp: 5000, len: 0.5, grow: 0.3, fade: 0.05, db: -8 }],
  ]) },
  // Wings of tin, winding up to a whine.
  'warn-wasp': { len: 0.41, takes: each([[1, 0], [1.12, 0.1], [0.92, 0.05]], ([rate, from]) => [
    [wild(519503), { voice: true, from, rate: [1.7 * rate, 3.4 * rate], hp: 700, lp: 11000, len: 0.45, grow: 0.3, fade: 0.03, drive: 4 }],
    [wild(398487), { voice: true, from: 0.2, rate: [1.1 * rate, 1.9 * rate], hp: 900, lp: 11000, len: 0.45, grow: 0.3, fade: 0.03, db: -2 }],
  ]) },
  // It calls, and climbs on two beats of its wings.
  'warn-owl': { len: 0.67, drive: 1.2, takes: each([[0.25, 1.05], [5.2, 0.95]], ([from, rate]) => [
    [wild(573771), { voice: true, from, rate: [0.85 * rate, 1.5 * rate], hp: 450, lp: 6000, len: 0.7, grow: 0.35, fade: 0.05 }],
    [GLASS, { voice: true, from: 1, rate: [glass(900 * rate), glass(1580 * rate)], hp: 500, lp: 7000, len: 0.68, grow: 0.2, fade: 0.05, db: -9 }],
    ...[0, 300].map((ms, i) => [wild(561364), { rate: 1.5 + i * 0.2, hp: 200, lp: 4000, len: 0.24, fade: 0.15, db: -7, ms }]),
  ]) },
  // A boiler rears up: a roar from inside it, and its seams taking the weight.
  'warn-bear': { len: 0.89, drive: 2, takes: each([[2.2, 0.82, 0.5], [3.05, 0.88, 1.4]], ([from, rate, b]) => [
    [wild(763026), { voice: true, from, rate: [0.7 * rate, 1.1 * rate], hp: 80, lp: 4000, len: 0.95, grow: 0.4, fade: 0.07, drive: 2 }],
    [wild(170454), { voice: true, from: b, rate: [0.55, 0.8], hp: 90, lp: 2500, len: 0.95, grow: 0.5, fade: 0.07, db: -4 }],
    [wild(172411), { voice: true, from: b * 2 + 1, rate: [0.9, 1.7], hp: 400, lp: 6000, len: 0.92, grow: 0.3, fade: 0.08, db: -7 }],
  ]) },
  // A grunt, steam through a row of stacks, and a hoof raked back twice.
  'warn-boar': { len: 0.67, drive: 1.9, takes: each([[0, 0.95, 'stones_02'], [0.85, 0.9, 'stones_04']], ([from, rate, s]) => [
    [wild(842313), { voice: true, from, rate: [0.8 * rate, 1.25 * rate], hp: 110, lp: 6000, len: 0.68, grow: 0.5, fade: 0.05 }],
    ...[60, 380].map((ms) => [`${RUNG}/457294.mp3`, { rate: 1.9, hp: 1400, lp: 9000, len: 0.2, fade: 0.14, db: -9, ms }]),
    ...[170, 480].map((ms) => [rpg(s), { rate: 0.7, hp: 350, lp: 6000, len: 0.22, fade: 0.1, db: -7, ms }]),
  ]) },
  // It digs in, turns, and has lost its temper: the skid first, then a squeal and all its steam at once.
  'warn-boar-again': { len: 0.76, drive: 1.9, takes: each([[0, 1, 'stones_01'], [0.05, 0.92, 'stones_03']], ([from, rate, s]) => [
    [rpg(s), { rate: [0.8, 0.5], hp: 250, lp: 6000, len: 0.3, fade: 0.2, db: -2 }],
    [wild(233177), { voice: true, from, rate: [0.85 * rate, 1.3 * rate], hp: 250, lp: 7000, len: 0.56, grow: 0.5, fade: 0.05, ms: 200 }],
    [wild(842313), { voice: true, from: 0.85, rate: [0.7 * rate, 1.1 * rate], hp: 100, lp: 3000, len: 0.56, grow: 0.5, fade: 0.05, db: -3, ms: 200 }],
    [`${RUNG}/457294.mp3`, { voice: true, rate: [1.1, 2], hp: 1400, lp: 9000, len: 0.54, grow: 0.3, fade: 0.05, db: -7, ms: 210 }],
  ]) },
  // Shut, and then a lid that rattles faster and faster.
  'warn-tortoise': { len: 0.67, drive: 1.6, takes: each([['metal_close_01', 1], ['metal_slam_01', 1.35]], ([f, rate]) => [
    [iron(f), { rate: 0.8 * rate, hp: 200, lp: 5000, len: 0.2, fade: 0.15, db: -1 }],
    ...[170, 270, 355, 425, 485, 535, 580, 620].map((ms, i) => [sfx(`pot_0${(i % 2) + 1}`), { rate: 1.05 + i * 0.05, hp: 600, lp: 7000, len: 0.07, fade: 0.05, db: -8 + i, ms }]),
    [rpg('chain_02'), { voice: true, rate: [0.8, 1.5], hp: 900, lp: 8000, len: 0.6, grow: 0.2, fade: 0.05, db: -7, ms: 80 }],
  ]) },
  // Its throat fills: a croak drawn out, higher and faster. The fuse.
  'warn-toad': { len: 0.97, drive: 1.5, takes: each([[1, 0.55], [1.1, 0.5]], ([rate, b]) => [
    [wild(125637), { voice: true, rate: [0.55 * rate, 1.5 * rate], hp: 180, lp: 6000, len: 1, grow: 0.4, fade: 0.04 }],
    [voice('burble_01'), { voice: true, rate: [b, b * 1.9], hp: 150, lp: 3000, len: 1, grow: 0.35, fade: 0.05, db: -4 }],
    [wild(502531), { voice: true, from: 0.7, rate: [0.6 * rate, 1.1 * rate], hp: 120, lp: 4000, len: 1, grow: 0.4, fade: 0.05, db: -4 }],
  ]) },
  // The bells in its branches, all stirred at once, and a call under them.
  'warn-doe': { len: 0.71, drive: 1.2, takes: each([[1, 1.189, 1.587], [0.944, 1.26, 1.498]], (chord) => [
    ...chord.map((k, i) => [THIN, { voice: true, from: 1 + i, rate: [thin(1900 * k), thin(2150 * k)], hp: 900, lp: 10000, len: 0.75, grow: 0.25, fade: 0.05, db: -i, ms: i * 45 }]),
    [voice('howl'), { voice: true, rate: [0.5, 0.62], hp: 130, lp: 1500, len: 0.72, grow: 0.3, fade: 0.06, db: -1 }],
    [wild(95263), { from: 0.9, rate: 1.2, hp: 800, lp: 8000, len: 0.6, fade: 0.1, db: -10, grow: 0.3 }],
  ]) },
  // Close behind you: a snarl that climbs, and a bark at the instant it has chosen its line.
  'warn-hound': { len: 0.52, drive: 2, takes: each([[372537, 0.1, 1.05], [829986, 0.05, 1.5], [372537, 0.35, 1.15]], ([n, from, rate], i) => [
    [wild(n), { voice: true, from, rate: [0.7 * rate, 1.05 * rate], hp: 140, lp: 3200, len: 0.38, grow: 0.35, fade: 0.06, drive: 2.5 }],
    [voice(`barking_0${(i % 2) + 1}`), { rate: 0.85 + i * 0.05, hp: 200, lp: 7000, len: 0.18, fade: 0.08, db: 7, ms: 325, drive: 2 }],
    [iron('metal_sheet_03'), { voice: true, rate: [0.8, 1.3], hp: 900, lp: 8000, len: 0.45, grow: 0.3, fade: 0.06, db: -11 }],
  ]) },
  // Before the fuse: a lid that begins to jump on a pot, faster and faster. Longer than it takes, so that the fuse always cuts it short.
  'prime-bloat': { len: 1.75, drive: 1.3, takes: each([[4, 0.6], [16, 0.68]], ([from, rate]) => [
    [`${RUNG}/493558.mp3`, { voice: true, from: 1.4, rate: [rate, rate * 2.2], hp: 350, lp: 6000, len: 1.8, grow: 0.03, fade: 0.05, db: -5 }],
    [`${RUNG}/383370.mp3`, { voice: true, from, rate: [0.7, 1.4], hp: 1500, lp: 9000, len: 1.8, grow: 0.1, fade: 0.05, db: -7 }],
    [voice('burble_02'), { voice: true, rate: [0.4, 0.75], hp: 150, lp: 2500, len: 1.8, grow: 0.3, fade: 0.05, db: -3 }],
    ...[126, 462, 742, 966, 1141, 1281, 1400, 1498, 1582, 1659].map((ms, i) => [gear('metal-small2'), { rate: 0.5 + i * 0.03, hp: 900, lp: 8000, len: 0.06, fade: 0.05, db: -15 + i * 1.2, ms }]),
  ]) },
  // The steam let out of it.
  'cool-bloat': { len: 1.8, drive: 1.1, takes: each([[1, 0.9], [2, 0.8]], ([n, rate]) => [
    [`${RUNG}/457294.mp3`, { voice: true, rate: [rate, rate * 0.6], hp: 400, lp: 3200, len: 1.8, fade: 1.5 }],
    [voice(`burble_0${n}`), { voice: true, rate: [0.6, 0.3], hp: 120, lp: 1500, len: 1.5, fade: 1.2, db: -5 }],
  ]) },
  // A chord, sung in and up.
  'warn-choir': { len: 0.73, drive: 1.2, takes: each([[1, 1.189, 1.498], [0.944, 1.189, 1.414]], (chord) => chord.flatMap((k, i) => [
    [voice('howl'), { voice: true, rate: [0.62 * k, 0.74 * k], hp: 150, lp: 5000, len: 0.8, grow: 0.35, fade: 0.06, ms: i * 40, db: -i }],
    [npc('shade/shade13'), { voice: true, rate: [0.8 * k, 0.95 * k], hp: 250, lp: 5000, len: 0.75, grow: 0.35, fade: 0.06, ms: i * 40, db: -9 }],
  ])) },
  // The door goes up over its head: a long groan of iron that climbs.
  'warn-doorkeeper-knock': { len: 1.03, drive: 2, takes: [[
    [rpg('creature_roar_03'), { voice: true, rate: [0.65, 1], hp: 130, lp: 3500, len: 1.15, grow: 0.4, fade: 0.06, drive: 2 }],
    [`${MORE}/stonedoor/stone_door.ogg`, { voice: true, rate: [1.5, 2.6], hp: 200, lp: 7000, len: 1.1, grow: 0.5, fade: 0.06, db: -3 }],
    [iron('wood_squeak_01'), { voice: true, rate: [0.32, 0.5], hp: 300, lp: 5000, len: 1.05, grow: 0.5, fade: 0.1, db: -2 }],
  ]] },
  // It rakes the floor twice, and lowers its head behind the door.
  'warn-doorkeeper-charge': { len: 0.98, drive: 2, takes: [[
    ...[0, 420].flatMap((ms) => [
      [`${MORE}/stonedoor/stone_door.ogg`, { voice: true, from: 0.2, rate: [2.4, 1.5], hp: 200, lp: 7000, len: 0.3, fade: 0.1, ms }],
      [rpg('stones_01'), { rate: 0.55, hp: 300, lp: 6000, len: 0.3, fade: 0.1, db: -4, ms: ms + 20 }],
      [voice('nose'), { voice: true, rate: 0.6, hp: 80, lp: 4000, len: 0.34, fade: 0.1, db: -3, ms: ms + 60 }],
    ]),
    [rpg('chain_03'), { voice: true, rate: 0.75, hp: 1500, lp: 9000, len: 0.35, fade: 0.1, db: -12, ms: 780 }],
  ]] },
  // The door swings up like an axe: wind that climbs, over a bell that does not.
  'warn-doorkeeper-wedge': { len: 1.17, drive: 1.6, takes: [[
    [sfx('gong_02'), { rate: 0.55, hp: 90, lp: 3500, len: 1.3, fade: 0.8 }],
    [AIR, { voice: true, from: 0.7, rate: [0.5, 1.7], hp: 250, lp: 7000, len: 1.3, grow: 0.05, fade: 0.05, db: -1 }],
    [voice('monster_07'), { voice: true, rate: [0.7, 1.05], hp: 90, lp: 3000, len: 1.1, grow: 0.4, fade: 0.1, db: -4 }],
  ]] },

  // It reels, drags its own door up over its head and bends it: a roar that climbs, and old wood cracking faster and faster.
  'warn-doorkeeper-shatter': { len: 1.55, drive: 1.8, takes: [[
    [sfx('gong_02'), { rate: 0.5, hp: 90, lp: 3000, len: 1.2, fade: 0.8, db: -4 }],
    [voice('monster_04'), { voice: true, rate: [1.5, 1.9], hp: 90, lp: 3000, len: 0.8, fade: 0.3, db: -7 }],
    [rpg('creature_roar_03'), { voice: true, rate: [0.5, 0.95], hp: 120, lp: 4500, len: 1.5, grow: 0.25, fade: 0.05, drive: 2.5, ms: 120 }],
    [voice('roar_03'), { voice: true, rate: [0.3, 0.42], hp: 400, lp: 6000, len: 1.1, grow: 0.1, fade: 0.05, db: -6, ms: 450 }],
    [`${MORE}/stonedoor/stone_door.ogg`, { voice: true, rate: [0.8, 2.4], hp: 180, lp: 7000, len: 1.55, grow: 0.15, fade: 0.05, db: -4 }],
    [AIR, { voice: true, from: 0.6, rate: [0.35, 1.3], hp: 150, lp: 6000, len: 1.55, grow: 0.01, bend: 2, fade: 0.04, db: -2 }],
    ...[480, 760, 960, 1110, 1230, 1330, 1410, 1475].map((ms, i) => [iron(`wood_cracking_0${1 + (i % 4)}`), { rate: 0.55 + i * 0.03, hp: 350, lp: 8000, len: 0.16, fade: 0.12, db: -9 + i, ms }]),
  ]] },
  // A bark, and iron on stone as the hoof comes up. It is the shortest of them all, so everything that names it is in its first instant.
  'warn-doorkeeper-stomp': { len: 0.63, drive: 1.8, takes: each([['grunt_04', 0.82, 1], ['grunt_05', 0.95, 3]], ([v, rate, h]) => [
    [voice(v), { voice: true, rate: [rate * 1.1, rate * 0.9], hp: 160, lp: 6000, len: 0.26, fade: 0.14, drive: 2 }],
    [iron(`hammer_0${h}`), { rate: 0.55, hp: 600, lp: 9000, len: 0.22, fade: 0.18, db: -3 }],
    [AIR, { voice: true, from: 0.9, rate: [0.7, 1.9], hp: 300, lp: 7000, len: 0.63, grow: 0.03, bend: 1.6, fade: 0.04, db: -3 }],
    [voice('grunt_01'), { voice: true, rate: [0.7, 1.25], hp: 120, lp: 3500, len: 0.5, grow: 0.15, fade: 0.05, db: -5, ms: 130 }],
  ]) },
  // The same hoof in a temper: two barks, lower, and a growl that does not wait for them.
  'warn-doorkeeper-stamp': { len: 0.6, drive: 2.2, takes: each([['grunt_05', 0.72, 1], ['grunt_04', 0.62, 3]], ([v, rate, h]) => [
    ...[0, 170].map((ms, i) => [voice(v), { voice: true, rate: [rate * (1.1 + i * 0.12), rate * (0.95 + i * 0.12)], hp: 140, lp: 6000, len: 0.15, fade: 0.06, drive: 2.5, ms }]),
    [iron(`hammer_0${h}`), { rate: 0.42, hp: 400, lp: 9000, len: 0.24, fade: 0.2, db: -3 }],
    [voice('monster_06'), { voice: true, rate: [0.8, 1.25], hp: 110, lp: 1800, len: 0.6, grow: 0.3, fade: 0.05, drive: 3, db: -1 }],
  ]) },
  // The door is wound up flat behind it: hinges that shriek low, its fittings rattling round, and a wide slow wind.
  'warn-doorkeeper-sweep': { len: 0.86, drive: 1.7, takes: each([['wood_squeak_02', 0.42, 1], ['wood_squeak_01', 0.5, 2]], ([w, rate, c]) => [
    [iron(w), { voice: true, rate: [rate, rate * 1.5], hp: 350, lp: 6000, len: 0.8, grow: 0.5, fade: 0.08 }],
    [AIR, { voice: true, from: 0.8, rate: [0.35, 1], hp: 120, lp: 3500, len: 0.86, grow: 0.04, bend: 1.5, fade: 0.05 }],
    ...[60, 260, 430, 570, 690].map((ms, i) => [rpg(`chain_0${1 + ((c + i) % 3)}`), { rate: 0.8 + i * 0.07, hp: 900, lp: 9000, len: 0.13, fade: 0.08, db: -10 + i, ms }]),
    [voice('grunt_02'), { voice: true, rate: [0.5, 0.72], hp: 100, lp: 3000, len: 0.8, grow: 0.3, fade: 0.08, db: -4 }],
  ]) },
  // From here it has no door. A bare post is dragged back over the stone: iron that screeches, and a growl through its teeth.
  'warn-doorkeeper-cleave': { len: 0.74, drive: 2, takes: each([['2', 0.42, 'troll_02'], ['4', 0.46, 'troll_01']], ([n, rate, v]) => [
    [`${OLD}/rpg/RPG Sound Pack/battle/sword-unsheathe${n}.wav`, { voice: true, rate: [rate, rate * 1.8], hp: 700, lp: 8000, len: 0.74, grow: 0.5, fade: 0.06, db: -1 }],
    [`${RUNG}/884959.mp3`, { from: 3.4, rate: [0.7, 1.3], hp: 300, lp: 7000, len: 0.7, grow: 0.4, fade: 0.08, db: -4 }],
    [voice(v), { voice: true, rate: [0.7, 1.2], hp: 130, lp: 5000, len: 0.74, grow: 0.35, fade: 0.06, drive: 3 }],
    [AIR, { voice: true, from: 0.9, rate: [0.5, 1.4], hp: 200, lp: 5000, len: 0.74, grow: 0.03, bend: 1.7, fade: 0.04, db: -4 }],
  ]) },
  // And back again at once: a snarl, and the post ringing as it is caught on the far side.
  'warn-doorkeeper-backhand': { len: 0.56, drive: 2, takes: each([['troll_03', 0.95], ['troll_02', 1.15]], ([v, rate]) => [
    [voice(v), { voice: true, rate: [rate, rate * 1.6], hp: 450, lp: 7000, len: 0.52, grow: 0.5, fade: 0.05, drive: 3, db: -5 }],
    ...[1.25, 1.87].map((k, i) => [sfx('gong_01'), { rate: [k, k * 1.6], hp: 700, lp: 10000, len: 0.56, grow: 0.5, fade: 0.05, db: -i * 3 }]),
    [`${OLD}/rpg/RPG Sound Pack/battle/sword-unsheathe3.wav`, { voice: true, rate: [0.7, 1.2], hp: 1200, lp: 10000, len: 0.56, grow: 0.4, fade: 0.05, db: -2 }],
  ]) },
  // Up in both hands: a bellow, over iron that hums higher and higher.
  'warn-doorkeeper-quake': { len: 0.9, drive: 2, takes: each([['creature_roar_02', 0.75, 1], ['creature_roar_03', 0.72, 3]], ([v, rate, c]) => [
    [rpg(v), { voice: true, rate: [rate, rate * 1.6], hp: 120, lp: 5000, len: 0.9, grow: 0.35, fade: 0.05, drive: 3 }],
    ...[1, 1.5].map((k, i) => [sfx('gong_01'), { rate: [0.42 * k, 0.95 * k], hp: 200, lp: 6000, len: 0.9, grow: 0.4, fade: 0.05, db: -1 - i * 4 }]),
    [rpg(`chain_0${c}`), { rate: 0.7, hp: 1200, lp: 9000, len: 0.4, fade: 0.2, db: -11 }],
    [AIR, { voice: true, from: 0.7, rate: [0.4, 1.5], hp: 150, lp: 5000, len: 0.9, grow: 0.02, bend: 2, fade: 0.04, db: -2 }],
  ]) },
  // Head down: a snort, one long rake of the hoof, and a bellow that is already on its way.
  'warn-doorkeeper-gore': { len: 0.79, drive: 2.1, takes: each([[0.95, 'stones_01', 'troll_01'], [0.85, 'stones_03', 'monster_06']], ([rate, st, v]) => [
    [voice('nose'), { voice: true, rate, hp: 120, lp: 6000, len: 0.22, fade: 0.08, drive: 2 }],
    [`${MORE}/stonedoor/stone_door.ogg`, { voice: true, from: 0.2, rate: [2.8, 1.7], hp: 200, lp: 8000, len: 0.28, fade: 0.1, ms: 150 }],
    [rpg(st), { rate: 0.7, hp: 400, lp: 8000, len: 0.28, fade: 0.1, db: -3, ms: 160 }],
    [voice(v), { voice: true, rate: [0.75, 1.45], hp: 110, lp: 5000, len: 0.45, grow: 0.3, fade: 0.05, drive: 3, ms: 340 }],
    [voice('roar_03'), { voice: true, rate: [0.55, 0.8], hp: 500, lp: 6000, len: 0.43, grow: 0.2, fade: 0.05, db: -5, ms: 360 }],
  ]) },

  // Claws through air.
  'strike-husk': { crest: 0.04, len: 0.2, drive: 1, takes: each([[12, 1.3], [16, 1.2], [22, 1.35]], ([a, rate], i) => [
    [AIR, { soft: true, from: 1.2 + i * 0.04, rate: 1.5 * rate, len: 0.2, hp: 1200, lp: 9000, fade: 0.1 }],
    [swish(a), { soft: true, rate: rate * 2, hp: 900, db: -7 }],
    [gear('cloth'), { soft: true, rate: 1.4, hp: 500, lp: 6000, len: 0.18, db: -6 }],
  ]) },
  'strike-mite': { len: 0.09, takes: each(['', '2', '3'], (n) => [[npc(`beetle/bite-small${n}`), { rate: 1.3, hp: 1500, lp: 12000, len: 0.08, fade: 0.05 }]]) },
  // Spat, and burning as it goes.
  'strike-acolyte': { len: 0.42, takes: each([[1, 1], [2, 1.1], [1, 0.9]], ([n, rate]) => [
    [voice(`spit_0${n}`), { rate, hp: 400, lp: 8000, len: 0.25, fade: 0.15 }],
    [rpg('spell_fire_06'), { rate: 1.2 * rate, hp: 300, lp: 9000, len: 0.4, fade: 0.3, db: -4 }],
    [hit(16), { rate: 1.1, hp: 120, lp: 800, len: 0.12, fade: 0.1, db: -7, cut: NO_WOOD }],
  ]) },
  // The floor shakes under something that is not going to stop. As long as the charge.
  'strike-ram': { len: 0.74, drive: 1.8, takes: each([[5, 10, 1], [10, 26, 0.94]], ([a, b, rate]) => [
    ...[0, 150, 290, 420, 540].map((ms, i) => [hit(i % 2 ? a : b), { rate: (0.8 + i * 0.04) * rate, hp: 70, lp: 2500, len: 0.18, fade: 0.12, drive: 2, db: i - 4, ms, cut: NO_WOOD }]),
    [voice('monster_04'), { voice: true, rate: 1.3 * rate, hp: 100, lp: 3000, len: 0.7, fade: 0.2, db: -5 }],
    [gear('chainmail2'), { voice: true, rate: 0.9, hp: 800, lp: 8000, len: 0.7, fade: 0.2, db: -10 }],
  ]) },
  // A short thrust round the edge of the shield.
  'strike-bulwark': { crest: 0.05, len: 0.26, drive: 1, takes: each([[17, 1.5, 4], [20, 1.4, 6]], ([a, rate, m], i) => [
    [AIR, { soft: true, from: 1.2 + i * 0.05, rate, len: 0.24, hp: 1000, lp: 9000, fade: 0.12 }],
    [swish(a), { soft: true, rate: rate * 2, hp: 1000, db: -8 }],
    [metal(m), { rate: 0.9, hp: 1200, lp: 9000, len: 0.2, fade: 0.16, db: -6, ms: 45 }],
  ]) },
  // The chord let go, and gone sour.
  'strike-choir': { len: 0.8, drive: 1.8, takes: each([[1, 1.06, 1.5], [0.94, 1.33, 1.414]], (chord) => [
    ...chord.map((k) => [voice('howl'), { voice: true, rate: [1.05 * k, 0.85 * k], hp: 200, lp: 7000, len: 0.7, fade: 0.45 }]),
    [voice('scream_02'), { voice: true, rate: 0.8, hp: 500, lp: 7000, len: 0.6, fade: 0.45, db: -11 }],
    [hit(5), { rate: 0.8, hp: 75, lp: 1200, len: 0.3, fade: 0.22, db: -1, cut: NO_WOOD }],
  ]) },
  // One blow of a heart the size of a room: a push of air, and the iron round it giving a little.
  beat: { len: 0.42, drive: 1.6, takes: each([[5, 1], [26, 1.04]], ([n, rate]) => [
    ['tone', { hz: [78 * rate, 46 * rate], len: 0.42, wave: 'sine' }],
    [hit(n), { rate: 0.45 * rate, hp: 45, lp: 170, len: 0.36, fade: 0.28, db: -2 }],
    [iron('metal_slam_01'), { rate: 0.4 * rate, hp: 110, lp: 420, len: 0.36, fade: 0.3, db: -13, ms: 12 }],
  ]) },
  // Thorns that go on tightening, for as long as they stand.
  'linger-owl': { len: 3.6, drive: 1, takes: each([0, 2.3], (from, k) => [
    ...[250, 620, 900, 1350, 1620, 2050, 2350, 2800, 3150].map((ms, i) => [iron(`wood_cracking_0${((i * 3 + k) % 4) + 1}`), { rate: 0.8 + ((i * 7 + k) % 5) * 0.12, hp: 500, lp: 6000, len: 0.12, fade: 0.1, db: -3 - ((i * 5) % 4) * 2, ms }]),
    [wild(726921), { voice: true, from, rate: 0.8, hp: 400, lp: 5000, len: 3.6, fade: 1.2, db: -2 }],
  ]) },
  // Spores hanging in the air, and seething.
  'linger-toad': { len: 3.4, drive: 1, takes: each([[4, 0.7], [16, 0.62]], ([from, rate]) => [
    [`${RUNG}/383370.mp3`, { voice: true, from, rate, hp: 900, lp: 5000, len: 3.4, fade: 1.4 }],
    [voice('burble_02'), { voice: true, rate: 0.3, hp: 150, lp: 1200, len: 3.4, fade: 1.6, db: -6 }],
  ]) },
  // The Works. A whip of thorn cracks.
  'strike-briarling': { len: 0.26, takes: each([[615761, 0.13, 1], [885624, 0.17, 0.95], [615761, 0.13, 1.12]], ([n, from, rate]) => [
    [wild(n), { from, rate, hp: 500, lp: 11000, len: 0.22, fade: 0.17, drive: 2 }],
    [wild(538152), { rate: 1.3, hp: 1000, lp: 9000, len: 0.2, fade: 0.16, db: -8, ms: 15 }],
  ]) },
  // It goes by, and its whine falls as it does.
  'strike-wasp': { len: 0.38, takes: each([[1, 0], [1.1, 0.08]], ([rate, from]) => [
    [wild(519503), { voice: true, from, rate: [2.8 * rate, 1.5 * rate], hp: 400, lp: 9000, len: 0.4, fade: 0.2, drive: 2 }],
    [AIR, { voice: true, from: 1, rate: [1.6, 1.1], hp: 900, lp: 9000, len: 0.38, fade: 0.2, db: -6 }],
  ]) },
  // A pod let go, and its whistle as it comes down. It lands as this ends.
  'strike-owl': { len: 0.76, drive: 1.2, takes: each([[1, 1], [1.08, 2]], ([rate, p]) => [
    [sfx(`plop_0${p}`), { rate: 0.9 * rate, hp: 150, lp: 5000, len: 0.15, fade: 0.12, db: -2 }],
    [wild(414671), { rate: 1, hp: 300, lp: 6000, len: 0.25, fade: 0.18, db: -7 }],
    [GLASS, { voice: true, from: 1.5, rate: [glass(2100 * rate), glass(880 * rate)], hp: 500, lp: 8000, len: 0.75, grow: 0.12, fade: 0.03, db: -3 }],
    [AIR, { voice: true, from: 0.8, rate: [1.3, 0.8], hp: 600, lp: 8000, len: 0.75, grow: 0.1, fade: 0.03, db: -2 }],
  ]) },
  // Four hooves, tusks low, and everything loose on it shaking.
  'strike-boar': { len: 0.72, drive: 1.9, takes: each([[5, 26, 1, 0], [26, 10, 0.93, 1]], ([a, b, rate, from]) => [
    ...[0, 95, 240, 335, 470, 560].map((ms, i) => [hit(i % 2 ? a : b), { rate: (0.68 + i * 0.03) * rate, hp: 65, lp: 2200, len: 0.18, fade: 0.12, drive: 2, db: i * 0.7 - 4, ms, cut: NO_WOOD }]),
    [wild(330704), { voice: true, from: 0.5 + from * 0.9, rate: 0.85 * rate, hp: 150, lp: 5000, len: 0.68, fade: 0.2, db: -4 }],
    [rpg('chain_03'), { voice: true, rate: 0.7, hp: 700, lp: 7000, len: 0.7, fade: 0.2, db: -9 }],
  ]) },
  // Iron jaws shut.
  'strike-tortoise': { len: 0.4, drive: 2, takes: each([[1, 4], [0.92, 3]], ([rate, m]) => [
    [wild(278203), { rate: 0.7 * rate, hp: 250, lp: 9000, len: 0.35, fade: 0.28 }],
    [iron('metal_slam_01'), { rate: 1.1 * rate, hp: 90, lp: 3000, len: 0.28, fade: 0.2, db: -1, cut: NO_WOOD }],
    [metal(m), { rate: 0.6, hp: 300, lp: 5000, len: 0.35, fade: 0.28, db: -7 }],
  ]) },
  'strike-doe': { len: 0.75, drive: 1.6, takes: each([[1, 1.06, 1.5], [0.94, 1.33, 1.414]], (chord, i) => [
    ...chord.map((k, j) => [THIN, { voice: true, from: 1 + j, rate: [thin(1150 * k), thin(950 * k)], hp: 400, lp: 7000, len: 0.7, fade: 0.5, db: -2 }]),
    [iron(`wood_breaking_0${i + 1}`), { rate: 0.8, hp: 300, lp: 8000, len: 0.4, fade: 0.3 }],
    [hit(5), { rate: 0.75, hp: 75, lp: 1200, len: 0.3, fade: 0.22, cut: NO_WOOD }],
  ]) },
  // A leap: claws leave the ground, and jaws close where you stood.
  'strike-hound': { len: 0.42, drive: 1.5, takes: each([[1, 1.1], [1.1, 1.2]], ([rate, from]) => [
    [AIR, { voice: true, from, rate: [1.1 * rate, 1.7 * rate], hp: 500, lp: 8000, len: 0.34, fade: 0.12 }],
    [rpg('stones_02'), { rate: 1.1, hp: 500, lp: 7000, len: 0.12, fade: 0.09, db: -7 }],
    [wild(278203), { rate: 1.3 * rate, hp: 900, lp: 9000, len: 0.14, fade: 0.1, db: -3, ms: 285 }],
  ]) },
  // Roots split the ground where it struck.
  'shock-bear': { len: 0.45, drive: 2.1, takes: each([[1, 5, 1], [2, 26, 0.94]], ([w, n, rate]) => [
    [iron(`wood_breaking_0${w}`), { rate: 0.6 * rate, hp: 250, lp: 7000, len: 0.4, fade: 0.3 }],
    [hit(n), { rate: 0.6 * rate, hp: 75, lp: 1400, len: 0.35, fade: 0.26, drive: 3, db: -1, cut: NO_WOOD }],
    [splat(4), { rate: 0.6, hp: 200, lp: 3500, len: 0.35, fade: 0.28, db: -6 }],
  ]) },
  // They come up one after another, nearer each time, and break out all round you.
  'roll-bear': { crest: 1.24, len: 1.7, drive: 1.7, takes: each([[1, 0.1, 0], [0.94, 1.9, 1]], ([rate, from, k]) => [
    ...[0, 170, 325, 465, 590, 700, 800, 890, 970, 1045, 1115, 1175].map((ms, i) => [iron(`wood_cracking_0${((i + k) % 4) + 1}`), { rate: (0.55 + i * 0.035) * rate, hp: 250, lp: 8000, len: 0.16, fade: 0.12, db: -24 + i * 1.8, ms }]),
    [wild(409170), { voice: true, from, rate: [0.4, 1.1], hp: 250, lp: 8000, len: 1.24, grow: 0.05, bend: 2.2, fade: 0.03, db: -2 }],
    [AIR, { voice: true, from: 0.7, rate: [0.35, 1.5], hp: 180, lp: 5000, len: 1.24, grow: 0.01, bend: 2.6, fade: 0.03, db: -2 }],
    [iron('wood_breaking_02'), { rate: 0.75 * rate, hp: 200, lp: 9000, len: 0.4, fade: 0.3, db: 5, ms: 1215 }],
    [hit(26), { rate: 0.62 * rate, hp: 80, lp: 1500, len: 0.3, fade: 0.22, drive: 3, db: 4, ms: 1215, cut: NO_WOOD }],
    [wild(764900), { from: 2, rate: 1.1, hp: 700, lp: 9000, len: 0.45, fade: 0.38, db: -1, ms: 1230 }],
  ]) },
  // A pod bursts, and what is in it takes hold of the floor at once.
  'sprout-owl': { len: 0.55, drive: 1.7, takes: each([[1, 3, 1], [2, 2, 0.93]], ([p, w, rate]) => [
    [hit(14), { rate: 0.8 * rate, hp: 90, lp: 1200, len: 0.2, fade: 0.15, cut: NO_WOOD }],
    [sfx(`plop_0${p}`), { rate: 0.7, hp: 200, lp: 4000, len: 0.2, fade: 0.15, db: -4 }],
    ...[25, 90, 150, 230, 320].map((ms, i) => [iron(`wood_cracking_0${((i + w) % 4) + 1}`), { rate: (1.2 + i * 0.08) * rate, hp: 900, lp: 11000, len: 0.1, fade: 0.08, db: -2 - i * 1.5, ms }]),
    [wild(538152), { rate: 0.9, hp: 900, lp: 9000, len: 0.45, fade: 0.35, db: -6, ms: 40 }],
  ]) },
  // A cloud let out in one breath.
  'sprout-toad': { len: 0.8, drive: 1.1, takes: each([[1, 1], [1.12, 2]], ([rate, n]) => [
    [`${MORE}/cc0sfx2/sfx100v2_air_01.ogg`, { voice: true, rate: [1.1 * rate, 0.55 * rate], hp: 500, lp: 6000, len: 0.8, fade: 0.65 }],
    [voice(`burble_0${n}`), { voice: true, rate: [0.9, 0.5], hp: 200, lp: 2500, len: 0.5, fade: 0.4, db: -8 }],
  ]) },
  // The door driven into the floor.
  'door-land': { len: 1.1, drive: 2.4, takes: each([[1, 1], [3, 0.94]], ([b, rate]) => [
    [`${OLD}/cannon/cannon.ogg`, { rate: 0.95 * rate, hp: 65, lp: 2000, len: 1, fade: 0.7, drive: 3, db: -5 }],
    [iron('metal_slam_01'), { rate: 0.5 * rate, hp: 65, lp: 3500, len: 0.9, fade: 0.6 }],
    [sfx('door_close_04'), { rate: 0.75 * rate, hp: 110, lp: 7000, len: 0.6, fade: 0.4, db: 1, drive: 2, cut: NO_WOOD }],
    [fall(`rock_breaking_0${b}`), { rate: 0.8, hp: 400, lp: 9000, len: 0.7, fade: 0.5, db: -7, ms: 40 }],
  ]) },
  // Its feet, and the door ploughing the floor.
  'strike-doorkeeper-charge': { len: 0.85, drive: 2, takes: [[
    ...[0, 190, 370, 540].map((ms, i) => [hit(i % 2 ? 5 : 26), { rate: 0.6 + i * 0.03, hp: 60, lp: 2000, len: 0.26, fade: 0.18, drive: 2.4, ms, cut: NO_WOOD }]),
    [`${MORE}/stonedoor/stone_door.ogg`, { voice: true, rate: [1.4, 1.9], hp: 90, lp: 8000, len: 0.8, fade: 0.15, db: -1 }],
    [iron('metal_sheet_06'), { voice: true, rate: 0.6, hp: 500, lp: 7000, len: 0.8, fade: 0.3, db: -9 }],
  ]] },
  // The door is gone. Everything lands at once, then the wood tears, the iron comes off it, and the pieces go on falling for a second and more.
  shatter: { len: 2.4, drive: 2.6, takes: [[
    [`${OLD}/cannon/cannon.ogg`, { rate: 0.85, hp: 70, lp: 2200, len: 1.2, fade: 0.9, drive: 3.4, db: -4, cut: [230, 5, 0.8] }],
    [`${RUNG}/524312.mp3`, { rate: 1.15, hp: 80, lp: 5000, len: 1, fade: 0.7, drive: 2.5, db: -3 }],
    [iron('metal_slam_01'), { rate: 0.52, hp: 90, lp: 5000, len: 0.9, fade: 0.6, db: -1 }],
    ...[[0, 'wood_breaking_01', 0.6], [70, 'wood_breaking_02', 0.72], [190, 'wood_breaking_01', 0.85]].map(([ms, f, rate], i) => [iron(f), { rate, hp: 280, lp: 9000, len: 0.7, fade: 0.45, db: -1 - i * 2, ms }]),
    [fall('wood_breaking_03'), { rate: 0.6, hp: 300, lp: 9000, len: 0.5, fade: 0.3, db: -3, ms: 120 }],
    [fall('rock_breaking_01'), { rate: 0.65, hp: 300, lp: 9000, len: 0.9, fade: 0.6, db: -4, ms: 25 }],
    [iron('metal_falling_01'), { voice: true, from: 0.05, rate: 0.85, hp: 300, lp: 8000, len: 1.9, fade: 0.9, db: -9, ms: 160 }],
    [fall('falling_04'), { rate: 0.8, hp: 250, lp: 9000, len: 1.7, fade: 0.9, db: -8, ms: 260 }],
    ...[[620, 'wood_falling_01'], [980, 'wood_falling_04'], [1350, 'wood_falling_06']].map(([ms, f], i) => [iron(f), { rate: 0.8 + i * 0.1, hp: 250, lp: 8000, len: 0.5, fade: 0.3, db: -10 - i * 2, ms }]),
    [sfx('gong_01'), { rate: 0.36, hp: 80, lp: 2500, len: 2.2, fade: 1.8, db: -9 }],
  ]] },
  // And then it roars, with nothing to hide behind. Loudest when its head is furthest back.
  rage: { crest: 0.4, len: 1.45, drive: 2.4, takes: [[
    [rpg('creature_roar_03'), { soft: true, rate: [0.95, 0.6], hp: 100, lp: 5000, len: 1.45, fade: 0.8, drive: 3 }],
    [voice('monster_06'), { soft: true, rate: [0.8, 0.5], hp: 150, lp: 5000, len: 1.3, fade: 0.7, drive: 3, db: -3 }],
    [voice('roar_03'), { soft: true, rate: [0.5, 0.34], hp: 600, lp: 7000, len: 1.2, fade: 0.7, db: -4 }],
    [voice('scream_02'), { soft: true, rate: [0.5, 0.35], hp: 500, lp: 6000, len: 1.2, fade: 0.8, db: -10 }],
  ]] },
  // A hoof with iron on it, and the weight of all of it behind.
  hoof: { len: 0.62, drive: 2.2, takes: each([[5, 1, 2, 1], [26, 3, 4, 0.94]], ([n, b, h, rate]) => [
    [hit(n), { rate: 0.66 * rate, hp: 80, lp: 1500, len: 0.36, fade: 0.26, drive: 3.2, cut: [NO_WOOD, [220, 4, 0.8]] }],
    [sfx('slam_06'), { rate: 0.75 * rate, hp: 80, lp: 5000, len: 0.45, fade: 0.32, db: -2, cut: NO_WOOD }],
    [iron(`hammer_0${h}`), { rate: 0.45, hp: 600, lp: 9000, len: 0.2, fade: 0.16, db: -5 }],
    [fall(`rock_breaking_0${b}`), { rate: 0.95, hp: 450, lp: 9000, len: 0.4, fade: 0.3, db: -4, ms: 12 }],
  ]) },
  // The whole face of the door goes by, pushing the air in front of it.
  'strike-doorkeeper-sweep': { crest: 0.08, len: 0.62, drive: 1.3, takes: each([[31, 0.42, 4], [38, 0.45, 5]], ([a, rate, sh]) => [
    [AIR, { soft: true, from: 1.15, rate: 0.55, hp: 90, lp: 3500, len: 0.6, fade: 0.4 }],
    [swish(a), { soft: true, rate, hp: 80, lp: 4000, fade: 0.3 }],
    [gear('cloth-heavy'), { soft: true, rate: 0.45, hp: 120, lp: 3000, len: 0.4, fade: 0.2, db: -4 }],
    [iron(`metal_sheet_0${sh}`), { rate: 0.55, hp: 500, lp: 7000, len: 0.4, fade: 0.3, db: -8, ms: 90 }],
  ]) },
  // A bar as long as a man is tall cuts the air, and sings.
  'strike-doorkeeper-cleave': { crest: 0.07, len: 0.45, drive: 1.3, takes: each([[34, 0.62, 12], [37, 0.58, 16], [31, 0.66, 20]], ([a, rate, b]) => [
    [swish(a), { soft: true, rate: [rate * 1.1, rate * 0.8], hp: 100, fade: 0.2 }],
    [swish(b), { soft: true, rate: rate * 1.6, db: -4, hp: 300, lp: 7000, fade: 0.15 }],
    [AIR, { soft: true, from: 1.18, rate: 0.9, hp: 400, lp: 7000, len: 0.4, fade: 0.25, db: -3 }],
    [sfx('gong_01'), { soft: true, rate: [0.8, 0.62], hp: 300, lp: 5000, len: 0.45, fade: 0.35, db: -6 }],
  ]) },
  // The post goes into the floor and stays there: a spike of iron through stone, and it goes on humming.
  'strike-doorkeeper-quake': { len: 1.9, drive: 2.5, takes: each([[1, 3, 1], [3, 5, 0.94]], ([b, m, rate]) => [
    [`${OLD}/cannon/cannon.ogg`, { rate: 0.95 * rate, hp: 75, lp: 2200, len: 1, fade: 0.75, drive: 3.4, db: -4, cut: [230, 5, 0.8] }],
    [`${RUNG}/524312.mp3`, { rate: 1.45 * rate, hp: 90, lp: 5000, len: 0.8, fade: 0.55, drive: 2.5, db: -4 }],
    [metal(m), { rate: 0.5, hp: 500, lp: 9000, len: 0.4, fade: 0.32, drive: 2, db: -1 }],
    [fall(`rock_breaking_0${b}`), { rate: 0.7 * rate, hp: 300, lp: 9000, len: 1, fade: 0.7, db: -3, ms: 15 }],
    ...[0.5, 0.515].map((k) => [sfx('gong_01'), { rate: k * rate, hp: 120, lp: 4500, len: 1.85, fade: 1.4, db: -7, ms: 20 }]),
    [fall('rock_falling_03'), { voice: true, rate: 0.85, hp: 400, lp: 8000, len: 0.9, fade: 0.4, db: -11, ms: 420 }],
  ]) },
  // Head down and nothing in front of it: hooves at a gallop, breath, and the post bouncing along behind.
  'strike-doorkeeper-gore': { len: 0.88, drive: 2.1, takes: each([[5, 26, 1, 'troll_02'], [10, 5, 0.95, 'troll_01']], ([a, b, rate, v]) => [
    ...[0, 70, 235, 305, 460, 530, 680, 745].map((ms, i) => [hit(i % 2 ? a : b), { rate: (0.66 + i * 0.025) * rate, hp: 75, lp: 2500, len: 0.2, fade: 0.14, drive: 2.6, db: (i % 2 ? -4 : 0), ms, cut: [NO_WOOD, [220, 3, 0.8]] }]),
    [voice(v), { voice: true, rate: [0.75, 0.6], hp: 120, lp: 5000, len: 0.85, fade: 0.3, drive: 3, db: -3 }],
    ...[120, 380, 610].map((ms, i) => [metal(2 + i), { rate: 0.6 + i * 0.05, hp: 700, lp: 8000, len: 0.14, fade: 0.1, db: -8, ms }]),
    [`${RUNG}/884959.mp3`, { from: 5.2, rate: 1, hp: 400, lp: 8000, len: 0.85, fade: 0.3, db: -7 }],
  ]) },
  // A ring of the floor jumps. Then it comes at whoever hears it, louder and higher, and breaks as it passes. The last half second before that
  // is always the same, so it can be learned.
  'shock-doorkeeper': { len: 0.45, drive: 2.2, takes: each([[2, 5, 1], [1, 10, 0.94]], ([b, n, rate]) => [
    [fall(`rock_breaking_0${b}`), { rate: 0.8 * rate, hp: 350, lp: 9000, len: 0.35, fade: 0.26 }],
    [hit(n), { rate: 0.6 * rate, hp: 80, lp: 1500, len: 0.35, fade: 0.26, drive: 3, db: -2, cut: [NO_WOOD, [220, 4, 0.8]] }],
    [sfx('gong_02'), { rate: 0.8, hp: 200, lp: 4000, len: 0.45, fade: 0.35, db: -7 }],
  ]) },
  'roll-doorkeeper': { crest: 1.45, len: 1.95, drive: 1.7, takes: each([[3.4, 1], [6.6, 0.95]], ([from, rate]) => [
    [`${RUNG}/884959.mp3`, { from, rate: [0.55, 1.35], hp: 250, lp: 8000, len: 1.45, grow: 0.05, bend: 2.4, fade: 0.03 }],
    [`${MORE}/stonedoor/stone_door.ogg`, { voice: true, rate: [0.8 * rate, 2.4 * rate], hp: 180, lp: 7000, len: 1.45, grow: 0.04, bend: 2.4, fade: 0.03, db: -1 }],
    [AIR, { voice: true, from: 0.7, rate: [0.35, 1.7], hp: 200, lp: 7000, len: 1.45, grow: 0.01, bend: 2.6, fade: 0.03, db: 1 }],
    [fall('rock_breaking_01'), { rate: 0.95 * rate, hp: 300, lp: 9000, len: 0.4, fade: 0.3, db: 5, ms: 1430 }],
    [hit(5), { rate: 0.62 * rate, hp: 85, lp: 1500, len: 0.3, fade: 0.22, drive: 3, db: 4, ms: 1430, cut: NO_WOOD }],
    [AIR, { from: 1.15, rate: [1.4, 0.5], hp: 200, lp: 6000, len: 0.5, fade: 0.42, db: 3, ms: 1430 }],
  ]) },
  // Dazed: iron still ringing, wavering, and a breath knocked out.
  stunned: { len: 0.95, takes: each([[0.7, 3], [0.64, 3]], ([rate, c]) => [
    [sfx('gong_01'), { rate: [rate, rate * 0.86], hp: 300, lp: 6000, len: 0.9, fade: 0.6 }],
    [sfx('gong_01'), { rate: [rate * 1.05, rate * 0.83], hp: 300, lp: 6000, len: 0.9, fade: 0.6, db: -2 }],
    [voice(`cough_0${c}`), { voice: true, rate: 0.62, hp: 120, lp: 3000, len: 0.5, fade: 0.2, db: -5, ms: 160 }],
    [rpg('stones_04'), { rate: 0.8, hp: 800, lp: 8000, len: 0.3, fade: 0.2, db: -10, ms: 90 }],
  ]) },
  // The same of a toad: it swallows air, and gives it back.
  'prime-toad': { len: 1.75, drive: 1.3, takes: each([[1, 0.4], [1.08, 0.45]], ([rate, b]) => [
    ...[0, 364, 672, 924, 1134, 1309, 1456, 1582].map((ms, i) => [wild(251938), { rate: (0.62 + i * 0.05) * rate, hp: 150, lp: 4000, len: 0.13, fade: 0.08, db: -13 + i * 1.5, ms }]),
    [voice('burble_02'), { voice: true, rate: [b, b * 1.9], hp: 150, lp: 2500, len: 1.8, grow: 0.25, fade: 0.05, db: -3 }],
  ]) },
  'cool-toad': { len: 1.2, drive: 1.1, takes: each([[1, 1], [2, 0.9]], ([n, rate]) => [
    [wild(502531), { voice: true, from: 0.6, rate: [0.9 * rate, 0.45 * rate], hp: 120, lp: 2500, len: 1.1, fade: 0.8 }],
    [voice(`burble_0${n}`), { voice: true, rate: [0.7, 0.35], hp: 120, lp: 1800, len: 1.2, fade: 0.9, db: -3 }],
  ]) },
  // A string breaks.
  snap: { len: 0.3, takes: each([[1.3, 0.9], [1.45, 0.8]], ([rate, g]) => [
    [sfx('spring_03'), { rate, hp: 900, lp: 11000, len: 0.25, fade: 0.2 }],
    [sfx('glass_03'), { rate: g, hp: 1500, lp: 9000, len: 0.25, fade: 0.2, db: -8 }],
  ]) },
  // Something larger is coming.
  omen: { len: 1.8, drive: 1.6, takes: [[
    [sfx('gong_02'), { rate: 0.42, hp: 60, lp: 2500, len: 1.7, fade: 1.2 }],
    [voice('monster_07'), { voice: true, rate: [0.6, 0.5], hp: 80, lp: 2500, len: 1.5, fade: 0.8, db: -3, ms: 200 }],
    ['tone', { hz: 65, len: 1.7, wave: 'sawtooth', db: -8 }],
    ['tone', { hz: 97, len: 1.4, wave: 'sawtooth', db: -8, ms: 350 }],
  ]] },
  // A brute's foot.
  step: { len: 0.26, takes: each([[5, 0.72], [10, 0.7], [26, 0.66]], ([n, rate]) => [
    [hit(n), { rate, hp: 65, lp: 900, len: 0.24, fade: 0.18, drive: 1.8, cut: NO_WOOD }],
    [rpg('stones_04'), { rate: 0.7, hp: 500, lp: 6000, len: 0.18, fade: 0.14, db: -14, ms: 15 }],
  ]) },
  // A piece of someone, landing.
  land: { len: 0.14, takes: each(['rock_falling_04', 'rock_falling_07', 'wood_falling_02', 'rock_falling_08'], (f) => [[fall(f), { rate: 0.85, hp: 500, lp: 7000, len: 0.13, fade: 0.09 }]]) },

  // ------------------------------------------------------------------ what happens to the hero
  // Rougher and lower than any blow of theirs, with a note that falls, so it cannot pass for one.
  hurt: { len: 0.42, drive: 2.4, takes: each([[5, 0.85], [26, 0.9], [10, 0.8]], ([n, rate]) => [
    [hit(n), { rate, hp: 65, lp: 2500, len: 0.3, fade: 0.2, drive: 3, cut: NO_WOOD }],
    [gear('armor-light'), { rate: 0.8, hp: 400, lp: 7000, len: 0.3, fade: 0.2, db: -7 }],
    ['tone', { hz: [230, 90], len: 0.4, wave: 'sawtooth', db: -3 }],
  ]) },
  fallen: { len: 1.7, drive: 1.8, takes: [[
    [`${OLD}/cannon/cannon.ogg`, { rate: 0.8, hp: 45, lp: 900, len: 1.2, fade: 0.9, drive: 2 }],
    ['tone', { hz: [220, 34], len: 1.7, wave: 'sawtooth', db: -5 }],
    [fall('metal_falling_01'), { rate: 0.7, hp: 400, lp: 6000, len: 1, fade: 0.6, db: -8, ms: 250 }],
    [gear('chainmail2'), { rate: 0.7, hp: 300, lp: 6000, len: 0.8, fade: 0.4, db: -8, ms: 420 }],
  ]] },
  // Being taken apart: the floor opens, everything the hero was runs upward, and the drone's own notes come down as it does. The last of it is only air.
  unmade: { len: 2.7, drive: 1.1, takes: [[
    ['tone', { hz: [82.4, 41.2], len: 2.2, wave: 'sine', db: -5 }],
    [hit(14), { rate: 0.5, hp: 40, lp: 400, len: 0.7, fade: 0.55, db: -5, cut: NO_WOOD }],
    [`${MORE}/fantozzi/Fantozzi-footsteps/flac/Fantozzi-SandL2.flac`, { voice: true, rate: [0.55, 1.1], hp: 1600, lp: 11000, len: 0.9, grow: 0.3, fade: 0.5, db: -9, ms: 120 }],
    [`${MORE}/fantozzi/Fantozzi-footsteps/flac/Fantozzi-SandL2.flac`, { voice: true, rate: [0.7, 1.5], hp: 2200, lp: 12000, len: 0.7, grow: 0.3, fade: 0.4, db: -12, ms: 720 }],
    [AIR, { voice: true, from: 0.4, rate: [0.4, 1.5], hp: 300, lp: 7000, len: 1.5, grow: 0.1, bend: 1.4, fade: 0.7, db: -6, ms: 200 }],
    ...[[987.8, 150], [784, 520], [659.3, 900], [493.9, 1300]].map(([hz, ms]) => [GLASS, { voice: true, from: 3, rate: glass(hz), hp: 300, lp: 8000, len: 1.3, grow: 0.3, fade: 1.1, db: -10, ms }]),
  ]] },
  // The same backwards, in half the time: it falls together, lands as a body, and an open fifth stands up out of it. Then the hero does.
  wakes: { len: 2.6, drive: 1.1, takes: [[
    [`${MORE}/fantozzi/Fantozzi-footsteps/flac/Fantozzi-SandL2.flac`, { voice: true, rate: [1.4, 0.6], hp: 1600, lp: 11000, len: 0.8, grow: 0.05, bend: 1.6, fade: 0.1, db: -8 }],
    [AIR, { voice: true, from: 0.4, rate: [1.6, 0.5], hp: 250, lp: 6000, len: 0.85, grow: 0.05, bend: 1.8, fade: 0.08, db: -4 }],
    [hit(14), { rate: 0.6, hp: 50, lp: 600, len: 0.45, fade: 0.35, db: -2, ms: 800, cut: NO_WOOD }],
    ...[[164.8, 800], [246.9, 860], [329.6, 940], [493.9, 1040], [659.3, 1160]].map(([hz, ms], i) => ['tone', { hz, len: 1.7 - i * 0.12, db: -5 - i * 1.5, ms }]),
    [GLASS, { voice: true, from: 2, rate: glass(493.9), hp: 300, lp: 7000, len: 1.6, grow: 0.2, fade: 1.2, db: -7, ms: 820 }],
    [gear('chainmail2'), { rate: 0.85, hp: 500, lp: 7000, len: 0.6, fade: 0.35, db: -13, ms: 1350 }],
  ]] },
  dash: { crest: 0.06, len: 0.26, drive: 1, takes: each([[1.2, 1.1], [1.25, 1], [1.3, 1.2]], ([from, rate]) => [
    [AIR, { soft: true, from, len: 0.26, rate, hp: 350, lp: 5000, fade: 0.16 }],
    [gear('cloth'), { soft: true, rate: 1.1 * rate, hp: 250, lp: 5000, len: 0.24, fade: 0.14, db: -4 }],
  ]) },
  // Nothing in it.
  empty: { len: 0.1, takes: each([['lock_02', 1.1], ['lock_01', 0.9]], ([f, rate]) => [[rpg(f), { rate, hp: 700, lp: 9000, len: 0.09, fade: 0.06 }]]) },
  // A shot into a wall.
  spark: { len: 0.14, takes: each([['metal_hit_02', 'rock_hit_01'], ['metal_hit_05', 'rock_falling_04'], ['metal_hit_04', 'rock_hit_01']], ([m, k]) => [
    [fall(k), { rate: 0.9, hp: 700, lp: 10000, len: 0.1, fade: 0.07 }],
    [iron(m), { rate: 1.2, hp: 2500, len: 0.13, fade: 0.1, db: -5 }],
  ]) },
  // A sole on stone, and grit under it.
  'tread-stone': { len: 0.17, drive: 1, takes: each(['L1', 'L2', 'L3', 'R1', 'R2', 'R3'], (n) => [[`${MORE}/fantozzi/Fantozzi-footsteps/flac/Fantozzi-Stone${n}.flac`, { rate: 0.88, hp: 120, lp: 5000, len: 0.17, fade: 0.1 }]]) },
  'tread-grit': { len: 0.2, drive: 1, takes: each(['L1', 'L2', 'L3', 'R1', 'R2', 'R3'], (n) => [[`${MORE}/fantozzi/Fantozzi-footsteps/flac/Fantozzi-Sand${n}.flac`, { rate: 0.85, hp: 200, lp: 6000, len: 0.2, fade: 0.12 }]]) },
  // Moss gives under a foot, and a few dead leaves do not.
  'tread-moss': { len: 0.22, drive: 1, takes: each([0, 0.65, 1.3, 2.1, 2.9, 3.65], (from, i) => [
    [wild(521587), { from, rate: 0.9, hp: 90, lp: 2600, len: 0.2, fade: 0.14 }],
    [wild(538152), { from: (i % 3) * 0.08, rate: 1.2 + (i % 2) * 0.15, hp: 900, lp: 5000, len: 0.12, fade: 0.1, db: -10, ms: 20 }],
  ]) },
  // In it goes, and the bog lets go of it again.
  'tread-bog': { len: 0.34, drive: 1.1, takes: each(['02', '05', '08', '12', '14', '17'], (n, i) => [
    [`${NEW}/mud/mud_${n}.ogg`, { rate: 0.85 + (i % 3) * 0.08, hp: 130, lp: 4500, len: 0.3, fade: 0.2 }],
    [sfx(`splash_0${(i % 2) + 1}`), { rate: 1.2 + (i % 3) * 0.1, hp: 500, lp: 6000, len: 0.28, fade: 0.22, db: -6, ms: 15 }],
  ]) },

  // ------------------------------------------------------------------ the place, and what is found in it
  // A slab grinds aside and drops home.
  door: { len: 2.1, drive: 1.6, takes: [[
    [`${MORE}/stonedoor/stone_door.ogg`, { voice: true, rate: [0.95, 1.1], hp: 55, lp: 7000, len: 1.5, fade: 0.1, grow: 0.7 }],
    [fall('rock_falling_01'), { voice: true, rate: 0.6, hp: 300, lp: 5000, len: 1.3, fade: 0.4, db: -9, ms: 150 }],
    [`${OLD}/cannon/cannon.ogg`, { hp: 45, lp: 900, len: 0.7, fade: 0.5, db: 1, ms: 1360 }],
    [sfx('slam_07'), { rate: 0.6, hp: 70, lp: 5000, len: 0.6, fade: 0.45, ms: 1360 }],
  ]] },
  // ------------------------------------------------------------------ what can be found
  // Thrown out of a body.
  toss: { len: 0.35, drive: 1, takes: each([1.1, 1.25], (rate) => [[AIR, { from: 1.15, rate: [rate, rate * 1.6], hp: 700, lp: 7000, len: 0.35, fade: 0.25 }]]) },
  // Landing. Gear has the glint in it that a find has always had, and what is common only lies down.
  'falls-leather': { len: 0.42, takes: each([[467118, 0.35, 1, 14], [138087, 1.75, 0.8, 17]], ([f, from, rate, n]) => [
    [bench(f), { from, rate, hp: 120, lp: 5000, len: 0.3, fade: 0.2 }],
    [gear('cloth-heavy'), { rate: rate * 1.1, hp: 250, lp: 6000, len: 0.3, fade: 0.22, db: -4 }],
    [hit(n), { rate: 0.9 * rate, hp: 90, lp: 500, len: 0.18, fade: 0.13, db: -5, cut: NO_WOOD }],
    ['tone', { hz: 1180, len: 0.4, db: -11, ms: 10 }],
  ]) },
  'falls-metal': { len: 0.6, takes: each([[3, 514851, 1], [4, 523745, 0.92], [5, 514851, 1.1]], ([m, f, rate]) => [
    [fall(`metal_falling_0${m}`), { rate: 0.85 * rate, hp: 300, lp: 8000, len: 0.35, fade: 0.22 }],
    [bench(f), { rate, hp: 500, lp: 9000, len: 0.45, fade: 0.35, db: -6 }],
    [hit(14), { rate: 0.85, hp: 90, lp: 600, len: 0.15, fade: 0.11, db: -6, cut: NO_WOOD }],
    ['tone', { hz: 1180, len: 0.45, db: -8, ms: 10 }],
  ]) },
  'falls-gun': { len: 0.5, takes: each([[0.18, 1.1], [2.15, 1.05], [4.07, 1.15]], ([from, rate]) => [
    [bench(854494), { from, rate, hp: 180, lp: 9000, len: 0.42, fade: 0.25 }],
    [hit(17), { rate: 0.9, hp: 90, lp: 600, len: 0.14, fade: 0.1, db: -6, cut: NO_WOOD }],
    ['tone', { hz: 1180, len: 0.4, db: -9, ms: 10 }],
  ]) },
  // A few pieces, one just after another, as they are drawn.
  'falls-ore': { len: 0.36, takes: each([[1, 2, 3, 1], [3, 4, 2, 0.94], [2, 1, 4, 1.06]], ([a, b, c, rate]) => [
    ...[[a, 0, 0], [b, 38, -3], [c, 75, -5], [a, 120, -9]].map(([n, ms, db], i) => [rpg(`item_stone_0${n}`), { rate: (0.62 + i * 0.05) * rate, hp: 180, lp: 6000, len: 0.13, fade: 0.09, ms, db }]),
    [hit(15), { rate: 0.8, hp: 90, lp: 450, len: 0.12, fade: 0.09, db: -8, cut: NO_WOOD }],
  ]) },
  'falls-scrap': { len: 0.38, takes: each([[1.17, 1.25, 1], [0.92, 2.23, 0.94], [1.74, 1.17, 1.05]], ([a, b, rate]) => [
    [bench(378670), { from: a, rate: 1.15 * rate, hp: 500, lp: 9000, len: 0.2, fade: 0.14 }],
    [bench(378670), { from: b, rate: 1.35 * rate, hp: 700, lp: 9000, len: 0.2, fade: 0.14, ms: 55, db: -4 }],
    [gear('metal-small2'), { rate: 1.1 * rate, hp: 900, lp: 9000, len: 0.1, fade: 0.07, ms: 105, db: -8 }],
  ]) },
  // Hollow, and with a little gold on it.
  'falls-horn': { len: 0.42, takes: each([[1, 2, 1], [3, 4, 0.94]], ([e, w, rate]) => [
    [`${OLD}/metalwood/wood_cracking_0${w}.ogg`, { rate: 0.8 * rate, hp: 500, lp: 8000, len: 0.12, fade: 0.09 }],
    [`${NEW}/eating/crunch.${e}.ogg`, { rate: 0.7 * rate, hp: 700, lp: 7000, len: 0.16, fade: 0.12, db: -7 }],
    [gear('metal-small2'), { rate: 1.2 * rate, hp: 1200, lp: 9000, len: 0.12, fade: 0.09, ms: 90, db: -9 }],
    ['tone', { hz: 784, len: 0.32, db: -9, ms: 10 }],
  ]) },
  // It comes to a stop in the air and hums there.
  'falls-core': { len: 0.75, drive: 1.1, takes: each([[1.1, 659], [2.55, 659.5]], ([from, hz]) => [
    [bench(800114), { from, rate: 0.9, hp: 500, lp: 9000, len: 0.1, fade: 0.08, db: -3 }],
    ['tone', { hz: hz * 2, len: 0.7, wave: 'sine', db: -4 }],
    ['tone', { hz, len: 0.7, wave: 'sine', db: -2 }],
    ['tone', { hz: [82, 110], len: 0.6, wave: 'sine', db: -3 }],
  ]) },
  // Taken: what it is for an instant, exactly as it goes in, and then the three notes gear has always had.
  'take-leather': { len: 0.55, drive: 1, takes: each([[15.03, 1.1], [17.7, 1.2]], ([from, rate]) => [
    [bench(770050), { from, rate, hp: 250, lp: 6000, len: 0.14, fade: 0.1 }],
    ...notes([659, 880, 1319], 18, 75, { db: -2 }),
  ]) },
  'take-metal': { len: 0.55, drive: 1, takes: each([[1, 1], [2, 1.08]], ([n, rate]) => [
    [gear(`chainmail${n}`), { rate: 1.1 * rate, hp: 700, lp: 9000, len: 0.13, fade: 0.09 }],
    [metal(3), { rate: 1.5 * rate, hp: 1200, lp: 9000, len: 0.05, fade: 0.04, db: -6 }],
    ...notes([659, 880, 1319], 18, 75, { db: -2 }),
  ]) },
  'take-gun': { len: 0.55, drive: 1, takes: each([[0.18, 1.1], [0.53, 1.15]], ([from, rate]) => [
    [bench(804823), { from, rate, hp: 400, lp: 9000, len: 0.07, fade: 0.05 }],
    ...notes([659, 880, 1319], 18, 75, { db: -2 }),
  ]) },
  // A chip of rock into the bag, then two of the notes a find has.
  'take-ore': { len: 0.36, drive: 1, takes: each([[2, 1], [3, 0.95], [4, 1.05]], ([n, rate]) => [
    [rpg(`item_stone_0${n}`), { rate: 0.7 * rate, hp: 500, lp: 9000, len: 0.12, fade: 0.08 }],
    ...notes([440, 659], 20, 70, { len: 0.26, db: -4 }),
  ]) },
  'take-scrap': { len: 0.36, drive: 1, takes: each([['metal-small1', 1], ['metal-small2', 0.95], ['metal-small3', 1.05]], ([f, rate]) => [
    [gear(f), { rate: 0.9 * rate, hp: 600, lp: 9000, len: 0.1, fade: 0.07 }],
    ...notes([659, 988], 20, 70, { len: 0.26, db: -5 }),
  ]) },
  // The same knock, and three notes lower than gear's, as if somebody far off blew it.
  'take-horn': { len: 0.7, drive: 1, takes: each([[2, 1], [4, 1.05]], ([w, rate]) => [
    [`${OLD}/metalwood/wood_cracking_0${w}.ogg`, { rate: 0.9 * rate, hp: 600, lp: 8000, len: 0.09, fade: 0.07, db: -3 }],
    ...notes([330, 494, 659], 20, 85, { len: 0.42, db: -2 }),
  ]) },
  // Rare, so it hums under four of them.
  'take-core': { len: 1, drive: 1.1, takes: [[
    [gear('metal-ringing'), { rate: 0.75, hp: 700, lp: 9000, len: 0.6, fade: 0.5, db: -10 }],
    ['tone', { hz: [110, 220], len: 0.9, wave: 'sine', db: -4 }],
    ...[440, 659, 880, 1319].map((hz, i) => ['tone', { hz, len: 0.6, db: -5, ms: i * 80 }]),
  ]] },
  // Held up over whoever won it. Three notes going up, over something that swells, to where the chord of a prize comes in. They are of that chord.
  raised: { len: 1.84, drive: 1.1, takes: [[
    ...[[294, 0], [392, 420], [494, 840], [587, 1260]].map(([hz, ms], i) => ['tone', { hz, len: 0.9, db: -4 + i, ms }]),
    ...[[196, 0], [392, 420], [494, 840]].map(([hz, ms]) => ['tone', { hz: hz / 2, len: 1, wave: 'sine', db: -4, ms }]),
    [BOWL, { voice: true, from: 9, rate: bowl(196)[0], hp: 90, len: 1.84, grow: 0.15, bend: 1.4, fade: 0.05, db: -5 }],
    [CYMBAL, { voice: true, from: 0.6, rate: 1.1, hp: 1500, lp: 9000, len: 1.84, grow: 0, bend: 2, fade: 0.05, db: -9 }],
    [bench(399234), { voice: true, from: 0.4, rate: 1.2, hp: 2500, len: 1.7, fade: 0.8, db: -14, ms: 100 }],
  ]] },

  // ------------------------------------------------------------------ the screens
  // A fingertip on wood, over before it is noticed. Five of them, so that a held stick is not a machine.
  look: { len: 0.05, drive: 1, takes: each([[2, 1], [3, 0.8], [2, 1.1], [3, 0.86], [2, 0.92]], ([n, rate]) => [
    [rpg(`item_gem_0${n}`), { rate: 0.68 * rate, hp: 200, lp: 2000, len: 0.05, fade: 0.04 }],
  ]) },
  // Another page.
  turn: { len: 0.13, drive: 1, takes: each([[1.5, 1], [1.4, 0.9]], ([rate, r]) => [
    [gear('cloth'), { rate, hp: 350, lp: 4000, len: 0.13, fade: 0.09 }],
    [rpg('item_gem_02'), { rate: 0.6 * r, hp: 250, lp: 2500, len: 0.05, fade: 0.04, db: -3 }],
  ]) },
  // Two soft knocks, the second lower: an empty box and not an alarm.
  short: { len: 0.24, drive: 1, takes: each([[1, 1], [2, 0.95]], ([n, rate]) => [
    [rpg(`item_wood_0${n}`), { rate: 0.8 * rate, hp: 120, lp: 1100, len: 0.09, fade: 0.07 }],
    [rpg(`item_wood_0${n}`), { rate: 0.64 * rate, hp: 100, lp: 900, len: 0.12, fade: 0.1, ms: 95, db: -2 }],
  ]) },
  // On: pulled over, and a buckle. Off: the buckle first.
  'don-leather': { len: 0.46, takes: each([[9.98, 6.12, 1], [6.38, 3.14, 1.05]], ([from, b, rate]) => [
    [bench(770050), { from, rate, hp: 150, lp: 6000, len: 0.22, fade: 0.14 }],
    [bench(536187), { voice: true, from: 1.5, rate: 1.2 * rate, hp: 300, lp: 5000, len: 0.3, fade: 0.12, db: -7, ms: 60 }],
    [bench(805470), { from: b, rate: 0.95, hp: 600, lp: 8000, len: 0.1, fade: 0.07, db: -5, ms: 260 }],
    [hit(14), { rate: 1, hp: 110, lp: 600, len: 0.12, fade: 0.09, db: -7, ms: 260, cut: NO_WOOD }],
  ]) },
  'doff-leather': { len: 0.38, takes: each([[5.77, 15.1, 1], [3.24, 17.7, 0.95]], ([b, from, rate]) => [
    [bench(805470), { from: b, rate: 1.05, hp: 600, lp: 8000, len: 0.08, fade: 0.06, db: -4 }],
    [bench(770050), { from, rate: [1.15 * rate, 0.85 * rate], hp: 150, lp: 5000, len: 0.26, fade: 0.18, ms: 70 }],
  ]) },
  'don-metal': { len: 0.55, takes: each([[5.6, 514851, 1], [8.26, 523745, 1.06]], ([from, f, rate]) => [
    [bench(506148), { from, rate, hp: 250, lp: 8000, len: 0.26, fade: 0.16 }],
    [bench(f), { rate: 1.1 * rate, hp: 500, lp: 9000, len: 0.3, fade: 0.22, db: -3, ms: 210 }],
    [metal(4), { rate: 0.8 * rate, hp: 300, lp: 4500, len: 0.14, fade: 0.1, db: -4, ms: 210 }],
    [hit(17), { rate: 0.9, hp: 100, lp: 600, len: 0.14, fade: 0.1, db: -5, ms: 210, cut: NO_WOOD }],
  ]) },
  'doff-metal': { len: 0.45, takes: each([[7.12, 1], [0.91, 1.08]], ([from, rate]) => [
    [bench(805470), { from: 6.1, rate: 1.1 * rate, hp: 700, lp: 9000, len: 0.07, fade: 0.05, db: -4 }],
    [bench(506148), { from, rate: [1.15 * rate, 0.8 * rate], hp: 250, lp: 7000, len: 0.34, fade: 0.24, ms: 60 }],
    [gear('chainmail1'), { rate: 0.9 * rate, hp: 500, lp: 7000, len: 0.22, fade: 0.17, db: -7, ms: 90 }],
  ]) },
  'don-blade': { len: 0.6, takes: each([[2, 1], [4, 0.94]], ([n, rate]) => [
    [drawn(n), { voice: true, rate, hp: 700, lp: 9000, len: 0.5, fade: 0.3 }],
    [bench(770050), { from: 15.03, rate: 1.2, hp: 150, lp: 3000, len: 0.12, fade: 0.09, db: -4 }],
    [gear('metal-ringing'), { rate: 0.75 * rate, hp: 1500, lp: 9000, len: 0.35, fade: 0.3, db: -13, ms: 180 }],
  ]) },
  // The slide back and home, and a small light coming on in it.
  'don-gun': { len: 0.5, takes: each([[1, 0], [1.07, 0.5]], ([rate, hz]) => [
    [bench(804823), { from: 0.18, rate, hp: 220, lp: 9000, len: 0.1, fade: 0.07 }],
    [bench(804823), { from: 0.53, rate, hp: 220, lp: 9000, len: 0.12, fade: 0.09, ms: 170, db: 1 }],
    [bench(323373), { from: 0.38, rate: 1.1 * rate, hp: 1500, lp: 9000, len: 0.06, fade: 0.05, ms: 172, db: -7 }],
    ['tone', { hz: [494 + hz, 988 + hz], len: 0.24, wave: 'sine', db: -13, ms: 200 }],
  ]) },
  // Rivets, a groan, and plates apart on the bench.
  'apart-metal': { len: 0.72, takes: each([[1.17, 1], [1.27, 0.93]], ([from, rate], i) => [
    [bench(270589), { from: 0.26, rate: 1.3 * rate, hp: 500, lp: 6000, len: 0.1, fade: 0.08 }],
    [horn(625616), { voice: true, from: 1 + i, rate: 1.3 * rate, hp: 300, lp: 5000, len: 0.22, fade: 0.08, db: -8, ms: 50 }],
    [iron(`tools_0${i + 5}`), { rate: 0.95 * rate, hp: 300, lp: 8000, len: 0.2, fade: 0.14, db: -2, ms: 230 }],
    [bench(378670), { from, rate: 0.9 * rate, hp: 350, lp: 8000, len: 0.34, fade: 0.25, db: -1, ms: 330 }],
    [hit(17), { rate: 0.8, hp: 90, lp: 600, len: 0.16, fade: 0.12, db: -5, ms: 330, cut: NO_WOOD }],
  ]) },
  // A screw, a plug pulled, the light going out of it, and small parts.
  'apart-gun': { len: 0.8, takes: each([[3.87, 9.38, 1], [8.13, 13.18, 1.06]], ([s, p, rate]) => [
    [bench(496286), { from: s, rate: 1.3 * rate, hp: 700, lp: 9000, len: 0.16, fade: 0.05, db: -3 }],
    [bench(683695), { from: p, rate: 1.2 * rate, hp: 250, lp: 6000, len: 0.09, fade: 0.07, ms: 190 }],
    [bench(740246), { from: 0.1, rate: [1.3, 0.55], hp: 400, lp: 5000, len: 0.4, fade: 0.25, db: -12, ms: 200 }],
    ['tone', { hz: [880, 165], len: 0.4, wave: 'sine', db: -9, ms: 195 }],
    [bench(561010), { from: 3.47, rate: 1.05 * rate, hp: 500, lp: 9000, len: 0.2, fade: 0.14, db: -2, ms: 370 }],
    [gear('metal-small1'), { rate: 1.2 * rate, hp: 1200, lp: 9000, len: 0.12, fade: 0.09, db: -6, ms: 450 }],
    [gear('metal-small3'), { rate: 1.35 * rate, hp: 1200, lp: 9000, len: 0.12, fade: 0.09, db: -10, ms: 540 }],
  ]) },
  // A whole armful of it, let go over the bench.
  'heap-metal': { len: 1.5, drive: 1.7, takes: [[
    [bench(270588), { from: 0.4, rate: 1.05, hp: 350, lp: 6000, len: 0.18, fade: 0.14, db: -1 }],
    [horn(625616), { voice: true, from: 1, rate: 0.95, hp: 250, lp: 5000, len: 0.35, fade: 0.1, db: -6, ms: 60 }],
    [bench(847481), { voice: true, from: 1.22, rate: 1.1, hp: 200, lp: 8000, len: 0.95, fade: 0.5, ms: 260 }],
    [bench(378670), { voice: true, from: 1.7, rate: 0.95, hp: 350, lp: 8000, len: 0.7, fade: 0.45, db: -2, ms: 380 }],
    [iron('metal_slam_01'), { rate: 0.8, hp: 90, lp: 1800, len: 0.4, fade: 0.3, db: -3, ms: 270 }],
    [hit(5), { rate: 0.7, hp: 75, lp: 500, len: 0.25, fade: 0.18, db: -2, ms: 270, cut: NO_WOOD }],
    [gear('metal-small3'), { rate: 1, hp: 900, lp: 8000, len: 0.3, fade: 0.2, db: -9, ms: 1080 }],
  ]] },
  'heap-gun': { len: 1.5, drive: 1.5, takes: [[
    [bench(496286), { from: 3.87, rate: 1.2, hp: 700, lp: 9000, len: 0.2, fade: 0.05, db: -5 }],
    ...[[9.38, 150], [13.18, 235]].map(([from, ms]) => [bench(683695), { from, rate: 1.1, hp: 200, lp: 6000, len: 0.1, fade: 0.08, db: -2, ms }]),
    [bench(348249), { voice: true, from: 1.1, rate: 1.5, hp: 150, lp: 6000, len: 0.7, fade: 0.4, db: -6, ms: 240 }],
    ['tone', { hz: [988, 110], len: 0.6, wave: 'sine', db: -8, ms: 240 }],
    [bench(883453), { voice: true, from: 0.5, rate: 1.25, hp: 220, lp: 8000, len: 0.8, fade: 0.5, db: -1, ms: 380 }],
    [bench(561010), { from: 3.47, rate: 1.1, hp: 500, lp: 9000, len: 0.25, fade: 0.18, db: -3, ms: 560 }],
    ...[[1, 760], [3, 900], [2, 1080]].map(([n, ms], i) => [gear(`metal-small${n}`), { rate: 1.2, hp: 1200, lp: 9000, len: 0.15, fade: 0.11, db: -7 - i * 2, ms }]),
  ]] },

  // Dust drawn in from all round, and a chord that opens where it comes together.
  learn: { len: 1.9, drive: 1.2, takes: [[
    [`${MORE}/fantozzi/Fantozzi-footsteps/flac/Fantozzi-SandL2.flac`, { voice: true, rate: 0.8, hp: 1400, lp: 9000, len: 0.4, grow: 0.05, fade: 0.1, db: -4 }],
    [AIR, { voice: true, from: 0.4, rate: [0.5, 1.7], hp: 400, lp: 7000, len: 0.42, grow: 0.05, bend: 1.8, fade: 0.05, db: -4 }],
    [hit(14), { rate: 0.7, hp: 70, lp: 600, len: 0.24, fade: 0.17, db: -4, ms: 380, cut: NO_WOOD }],
    ...[[330, 380], [494, 430], [659, 490], [988, 560]].map(([hz, ms], i) => ['tone', { hz, len: 1.2 - i * 0.12, db: -3 - i, ms }]),
    [GLASS, { voice: true, from: 2, rate: glass(659), hp: 300, lp: 7000, len: 1.4, grow: 0.2, fade: 1, db: -5, ms: 380 }],
  ]] },

  // Hammer, anvil, and the weight of both.
  smith: { len: 0.7, takes: each([[0, 1], [0.05, 0.94], [0, 1.06]], ([from, rate]) => [
    [`${MORE}/anvil/forger.ogg`, { from, rate: 0.85 * rate, hp: 900, lp: 11000, len: 0.3, fade: 0.2 }],
    [`${MORE}/smith/hammer.wav`, { rate: 0.95 * rate, hp: 500, lp: 9000, len: 0.45, fade: 0.35, db: -9 }],
    [hit(14), { rate: 0.8, hp: 80, lp: 700, len: 0.2, fade: 0.15, db: -5, cut: NO_WOOD }],
  ]) },
  // The show at the smith. The materials run together, for as long as they are seen to.
  pour: { len: 0.8, drive: 1.1, takes: [[
    ...[[0, 1], [90, 3], [180, 2], [270, 4]].map(([ms, n], i) => [rpg(`item_stone_0${n}`), { rate: 0.75 + i * 0.06, hp: 400, lp: 7000, len: 0.1, fade: 0.07, db: -5, ms: ms + 330 }]),
    [rpg('spell_fire_04'), { voice: true, rate: [0.7, 1], hp: 350, lp: 5000, len: 0.75, grow: 0.15, fade: 0.12, db: -3 }],
    [bench(567250), { voice: true, from: 0.6, rate: 1.6, hp: 700, lp: 6000, len: 0.7, grow: 0.2, fade: 0.2, db: -8, ms: 60 }],
  ]] },
  // Hot iron gives, so it knocks and hardly rings. That is left for the last blow.
  blow: { len: 0.46, drive: 1.8, takes: each([[270589, 0.26, 1], [270588, 0.4, 0.94], [386130, 0, 0.97], [270589, 0.26, 0.9]], ([f, from, rate], i) => [
    [bench(f), { from, rate: 0.9 * rate, hp: 350, lp: 8000, len: 0.3, fade: 0.22 }],
    [`${MORE}/anvil/forger.ogg`, { from: 0.03, rate: 0.8 * rate, hp: 900, lp: 9000, len: 0.18, fade: 0.13, db: -7 }],
    [hit(i % 2 ? 17 : 14), { rate: 0.75, hp: 70, lp: 700, len: 0.24, fade: 0.17, db: -2, drive: 2, cut: NO_WOOD }],
    [rpg('spell_fire_04'), { from: 0.1, rate: 1.4, hp: 2500, lp: 10000, len: 0.3, fade: 0.25, db: -16, ms: 20 }],
  ]) },
  // The last blow, and what it has become. 2 is one clean ring.
  'made-2': { len: 1.5, drive: 1.4, takes: [[...RING(1.2), ...notes([659, 988], 60, 110, { len: 1.2, db: -7 })]] },
  // 3 is that, with something bright running down through it.
  'made-3': { len: 2, drive: 1.4, takes: [[...RING(1.4), ...notes([659, 988, 1319], 60, 110, { len: 1.4, db: -7 }), ...SHIMMER(-8)]] },
  // 4 has a core in it now, and it hums on under the ring.
  'made-4': { len: 2.7, drive: 1.4, takes: [[...RING(1.5), ...notes([659, 988, 1319, 1976], 60, 110, { len: 1.5, db: -8 }), ...SHIMMER(-8), ...HUM(2.6, 0)]] },
  // 5 is not over with its last blow. The sound is drawn out of the room for as long as the dark lasts, to where the light comes.
  'made-5': { len: 0.8, drive: 1.6, takes: [[
    ...RING(0.5),
    ['tone', { hz: [165, 41], len: 0.7, wave: 'sine', db: 2 }],
    [CYMBAL, { voice: true, from: 0.6, rate: [0.8, 1.9], hp: 500, lp: 9000, len: 0.78, grow: 0, bend: 2.2, fade: 0.02, db: 1 }],
    [BOWL, { voice: true, from: 9, rate: bowl(165, 330), hp: 100, len: 0.78, grow: 0, bend: 1.8, fade: 0.02, db: -2 }],
    [AIR, { voice: true, from: 1.1, rate: [0.5, 1.8], hp: 500, lp: 9000, len: 0.78, grow: 0, bend: 2, fade: 0.02, db: -4 }],
  ]] },
  light: { len: 4, drive: 1.6, takes: [[
    ['tone', { hz: [110, 41], len: 1.1, wave: 'sine', db: 2 }],
    [bang('cannon_02'), { rate: 0.6, hp: 70, lp: 2200, len: 0.8, fade: 0.6, db: -4, cut: NO_WOOD }],
    [bench(270588), { from: 0.4, rate: 0.8, hp: 500, lp: 9000, len: 0.6, fade: 0.5, db: -6 }],
    [sfx('gong_01'), { rate: 330 / 1010, hp: 120, lp: 6000, len: 2.6, fade: 2, db: -2 }],
    ...[165, 247, 330, 415, 494, 659, 831, 988, 1319].map((hz, i) => ['tone', { hz, len: 3.6, db: -5 - i * 0.6, ms: i * 45 }]),
    [bench(858115), { rate: 494 / 466.2, hp: 300, lp: 9000, len: 3.8, fade: 2.4, db: -8, ms: 40 }],
    ...SHIMMER(-9), [bench(399234), { voice: true, from: 0.4, rate: 1, hp: 2500, len: 3.6, fade: 2.4, db: -13, ms: 200 }],
    ...HUM(3.9, -8),
  ]] },

  // ------------------------------------------------------------------ the rest
  // A glass note, sung more than struck, each time another of the same five. Rounded at the front, and never high enough to be sharp.
  ward: { len: 0.36, drive: 1, takes: each([[988, 1], [784, 3], [1175, 5], [880, 7], [659, 9]], ([hz, from]) => [
    [GLASS, { voice: true, from, rate: glass(hz), hp: 400, len: 0.36, fade: 0.31 }],
    [THIN, { voice: true, from: 4, rate: thin(hz * 1.5), hp: 600, len: 0.24, fade: 0.21, db: -9 }],
    [voice('howl'), { voice: true, rate: hz / 500 / (hz > 800 ? 2 : 1), hp: 300, lp: 3500, len: 0.3, fade: 0.25, db: -5 }],
    [fall('glass_hit_01'), { rate: 0.8, hp: 1800, lp: 6000, len: 0.05, fade: 0.04, db: -11 }],
  ]) },
  // Something thick, that does not give.
  resist: { len: 0.18, drive: 1.6, takes: each([[5, 0.72], [26, 0.75], [10, 0.7]], ([n, rate]) => [
    [hit(n), { rate, hp: 70, lp: 420, len: 0.18, fade: 0.13, cut: NO_WOOD }],
  ]) },
  // Steel on steel: bright, ringing, and no body behind it.
  shield: { len: 0.5, takes: each([['Axe Norse Sword Blade on Blade', 0, 0.9], ['Axe Norse Sword Blade on Blade', 2, 0.82], ['Mace Norse Sword Blade', 3.55, 0.78], ['Sabre Norse Sword Blade on Blade', 12.35, 0.75]], ([f, from, rate]) => [
    [`${NEW}/medieval/${f}.wav`, { from, rate, hp: 600, lp: 10000, len: 0.5, fade: 0.35 }],
    [`${NEW}/impact/qubodupImpact/qubodupImpactMetal.flac`, { rate, hp: 350, lp: 6000, len: 0.4, fade: 0.3, db: -7 }],
    [`${OLD}/rpg80/metal_02.ogg`, { rate: 0.62 * rate, hp: 700, lp: 8000, len: 0.5, fade: 0.3, db: -7 }],
  ]) },
  // Riveted copper as thick as a wall. It is dead under the blow, and what comes off it goes past your ear.
  shell: { len: 0.46, drive: 1.8, takes: each([[1, 1], [0.94, 2], [1.06, 1]], ([rate, p], i) => [
    [iron('metal_slam_01'), { rate: 1.25 * rate, hp: 180, lp: 2600, len: 0.14, fade: 0.1, cut: NO_WOOD }],
    [sfx(`pot_0${p}`), { rate: 0.55 * rate, hp: 200, lp: 3000, len: 0.16, fade: 0.12, db: 1, drive: 3 }],
    [iron('hammer_02'), { rate: 1.1 * rate, hp: 900, lp: 9000, len: 0.07, fade: 0.05, db: -4 }],
    [GLASS, { voice: true, from: 1 + i, rate: [glass(3300 * rate), glass(1900 * rate)], hp: 1200, lp: 9000, len: 0.36, fade: 0.33, db: -13, ms: 35 }],
  ]) },
  // ------------------------------------------------------------------ spells
  // There is enough for a spell: a breath drawn in, then an open fifth over the drone's own note that swells and stays a moment. Nothing else rises and then rings.
  ready: { len: 1.1, drive: 1.2, takes: [[
    [AIR, { voice: true, from: 0.4, rate: [0.5, 1.3], hp: 300, lp: 4500, len: 0.2, grow: 0.1, bend: 1.6, fade: 0.05, db: -8 }],
    ['tone', { hz: 330, len: 0.9, ms: 110 }],
    ['tone', { hz: 494, len: 0.9, ms: 170 }],
    ['tone', { hz: 988, len: 0.7, wave: 'sine', db: -7, ms: 230 }],
    [GLASS, { voice: true, from: 2, rate: glass(659), hp: 300, lp: 7000, len: 1, grow: 0.3, fade: 0.7, db: -4, ms: 110 }],
  ]] },
  // Not yet: a little air, and a note that sinks. It must not sound like a mistake, because everybody will press too early.
  unready: { len: 0.24, drive: 1, takes: each([1.15, 1.25], (from) => [
    [AIR, { voice: true, from, rate: [1.1, 0.5], hp: 250, lp: 3000, len: 0.22, fade: 0.18 }],
    ['tone', { hz: [247, 220], len: 0.2, wave: 'sine', db: -6 }],
  ]) },
  // Air split open, with a little thunder under it.
  'lash-go': { len: 0.55, drive: 2, takes: each([[1, 0.7, 5], [0.92, 1.6, 26], [1.06, 2.15, 10]], ([rate, from, n]) => [
    [cast(189630), { rate: 0.8 * rate, hp: 250, lp: 11000, len: 0.2, fade: 0.15, drive: 3 }],
    [cast(403252), { from, rate: 0.75 * rate, hp: 400, lp: 9000, len: 0.22, fade: 0.17, db: -2 }],
    [cast(881279), { rate: 0.8 * rate, hp: 300, lp: 8000, len: 0.45, fade: 0.35, db: -5 }],
    [hit(n), { rate: 0.7 * rate, hp: 90, lp: 1200, len: 0.2, fade: 0.15, db: -2, cut: NO_WOOD }],
    [cast(327986), { rate: 1.5 * rate, hp: 120, lp: 1800, len: 0.55, fade: 0.45, db: -9 }],
  ]) },
  // One jump: a snap, and the note of it. Recorded low, because it is played higher and higher.
  'lash-jump': { len: 0.24, drive: 1.3, takes: each([[1, 0.7], [0.94, 1.6], [1.05, 2.15]], ([rate, from]) => [
    [cast(189630), { rate: 0.7 * rate, hp: 500, lp: 7000, len: 0.07, fade: 0.05 }],
    [cast(403252), { from, rate: 0.6 * rate, hp: 600, lp: 6000, len: 0.09, fade: 0.07, db: -4 }],
    ['tone', { hz: 330, len: 0.24, db: -3 }],
    ['tone', { hz: 660, len: 0.16, wave: 'sine', db: -9 }],
  ]) },
  // The other end of a fork: thinner, and only its note stands out.
  'lash-fork': { len: 0.24, drive: 1, takes: each([[1, 0.2], [0.93, 0.6]], ([rate, from]) => [
    [cast(853286), { voice: true, from, rate: 0.55 * rate, hp: 700, lp: 6000, len: 0.08, fade: 0.06, db: -3 }],
    ['tone', { hz: 330, len: 0.24, wave: 'sine' }],
    ['tone', { hz: 990, len: 0.12, wave: 'sine', db: -10 }],
  ]) },
  // On its way back it is pulled and not thrown: no snap, a note that sinks, and a breath of the buzz.
  'lash-back': { len: 0.26, drive: 1, takes: each([[1, 0.3], [0.94, 0.8]], ([rate, from]) => [
    ['tone', { hz: [350, 320], len: 0.26, wave: 'sine' }],
    ['tone', { hz: [175, 160], len: 0.22, db: -5 }],
    [cast(853286), { voice: true, from, rate: [0.8 * rate, 0.4 * rate], hp: 500, lp: 4000, len: 0.14, fade: 0.11, db: -6 }],
  ]) },
  // It stays in them, and shakes.
  'lash-stun': { len: 0.9, drive: 1.3, takes: each([[1, 0.42], [0.93, 1.4]], ([rate, from]) => [
    [cast(265247), { voice: true, from, rate: [0.4 * rate, 0.25 * rate], hp: 250, lp: 3500, len: 0.8, fade: 0.65 }],
    [sfx('gong_01'), { rate: [0.8 * rate, 0.7 * rate], hp: 300, lp: 4000, len: 0.9, fade: 0.7, db: -4 }],
    [cast(189630), { rate: 0.6, hp: 300, lp: 6000, len: 0.1, fade: 0.08, db: -2 }],
  ]) },
  // A bullroarer: a blade of wood on a cord, swung faster and closer until it shuts.
  ...Object.fromEntries([['pull', gyreAt(1).lasts], ['long', gyreAt(3).lasts]].map(([id, len]) => [`gyre-${id}`, { len, drive: 1.5, takes: each([[1.2, 1], [5, 0.95]], ([from, rate]) => [
    [cast(269049), { voice: true, from, rate: [0.5 * rate, 2.2 * rate], hp: 60, lp: 1100, len, grow: 0.35, bend: 1.3, fade: 0.05, drive: 2 }],
    [cast(420387), { voice: true, from: from + 4, rate: [0.6 * rate, 2.2 * rate], hp: 90, lp: 900, len, grow: 0.15, bend: 1.5, fade: 0.05, db: -5 }],
    [AIR, { voice: true, from: 0.4, rate: [0.25, 1.1 - len * 0.15], hp: 120, lp: 1000, len, grow: 0.03, bend: 2, fade: 0.05, db: -4 }],
  ]) }])),
  // Everything in it meets in the middle.
  'gyre-clap': { len: 0.9, drive: 2.3, takes: each([[1, 5], [0.94, 26]], ([rate, n]) => [
    [sfx('slam_07'), { rate: 0.85 * rate, hp: 90, lp: 3000, len: 0.34, fade: 0.26 }],
    [`${OLD}/bangs/cannon_02.ogg`, { rate: 0.95 * rate, hp: 70, lp: 2600, len: 0.5, fade: 0.38, drive: 2, cut: [480, -5, 0.8] }],
    [hit(n), { rate: 0.75 * rate, hp: 80, lp: 2500, len: 0.25, fade: 0.18, drive: 3, cut: NO_WOOD }],
    [cast(269049), { voice: true, from: 3, rate: [1.6, 0.5], hp: 70, lp: 900, len: 0.8, fade: 0.65, db: -6, ms: 40 }],
  ]) },
  // It leaves the hand upwards.
  'cinder-go': { len: 0.34, drive: 1.2, takes: each([[1.1, 1], [1.2, 0.93]], ([from, rate]) => [
    [AIR, { voice: true, from, rate: [0.9 * rate, 1.6 * rate], hp: 250, lp: 5000, len: 0.3, fade: 0.2 }],
    [rpg('spell_fire_02'), { rate: 1.1 * rate, hp: 200, lp: 5000, len: 0.32, fade: 0.24, db: -3 }],
  ]) },
  // It comes down for as long as this lasts. Those that follow each have a shorter one, a little lower, and the last is the loudest, because that is the one they are timed by.
  'cinder-fall': { crest: 0.78, len: 0.8, drive: 1, takes: each([[1.2, 1], [1.35, 0.95]], ([from, rate]) => [
    [cast(882286), { voice: true, from, rate: [2 * rate, 0.8 * rate], hp: 500, lp: 5000, len: 0.8, grow: 0.12, bend: 1.4, fade: 0.015 }],
    [AIR, { voice: true, from: 0.7, rate: [0.7, 1.3], hp: 300, lp: 4000, len: 0.8, grow: 0.03, bend: 2, fade: 0.015, db: -3 }],
  ]) },
  'cinder-march': { crest: 0.52, len: 0.54, drive: 1, takes: each([1.5, 1.42], (rate) => [0, 270].flatMap((ms, i) => [
    [cast(882286), { voice: true, from: 2.2, rate: [1.25 * rate * (1 - i * 0.12), 0.7 * rate * (1 - i * 0.12)], hp: 450, lp: 5000, len: 0.265, grow: 0.15, fade: 0.012, db: i * 5 - 5, ms }],
    [AIR, { voice: true, from: 1, rate: [0.9, 1.4], hp: 300, lp: 4000, len: 0.265, grow: 0.05, fade: 0.012, db: i * 5 - 9, ms }],
  ])) },
  // Heavy first and hot after: the floor takes it, and then the fire gets out.
  'cinder-burst': { len: 1.15, drive: 2.4, takes: each([[1, 1, 5], [0.94, 3, 26], [1.05, 2, 10]], ([rate, b, n]) => [
    [`${OLD}/bangs/cannon_02.ogg`, { rate: 0.75 * rate, hp: 62, lp: 2600, len: 0.7, fade: 0.5, drive: 2.5, cut: [480, -5, 0.8] }],
    [hit(n), { rate: 0.6 * rate, hp: 70, lp: 1500, len: 0.3, fade: 0.22, drive: 3, cut: NO_WOOD }],
    [fall(`rock_breaking_0${b}`), { rate: 0.75 * rate, hp: 300, lp: 3000, len: 0.5, fade: 0.38, db: -7, ms: 20 }],
    [rpg('spell_fire_04'), { rate: 0.7 * rate, hp: 180, lp: 1700, len: 0.95, fade: 0.75, db: -5, ms: 50 }],
  ]) },
  // What it leaves burning. Only just there.
  'cinder-burn': { len: 3, drive: 1, takes: each([[410404, 1], [234856, 3]], ([n, from]) => [
    [cast(n), { voice: true, from, rate: 0.85, hp: 250, lp: 3000, len: 3, fade: 1.1 }],
    [`${MORE}/fire/fire.wav`, { voice: true, from: from + 2, rate: 0.8, hp: 120, lp: 2500, len: 3, fade: 1.3, db: -3 }],
  ]) },
  // ------------------------------------------------------------------ the Iron Stag
  // Its body: a dull knock through moss and bark, iron somewhere under it, and a little of it coming off.
  'hit-grown': { len: 0.4, drive: 1.7, takes: each([[1, 3, 1, 2], [3, 4, 0.94, 3], [2, 5, 1.06, 4], [4, 2, 0.9, 5]], ([w, m, rate, s]) => [
    [hit(5), { rate: 1.2 * rate, hp: 90, lp: 1300, len: 0.24, fade: 0.18, drive: 2.5, cut: NO_WOOD }],
    [iron(`wood_cracking_0${w}`), { rate: 0.95 * rate, hp: 350, lp: 6000, len: 0.16, fade: 0.12, db: -2 }],
    [metal(m), { rate: 0.85 * rate, hp: 250, lp: 2600, len: 0.34, fade: 0.28, db: -4, cut: [700, -4, 0.8] }],
    [splat(s), { rate: 1.1, hp: 300, lp: 3500, len: 0.2, fade: 0.15, db: -8 }],
    [wild(538152), { rate: 1.2, hp: 1200, lp: 8000, len: 0.22, fade: 0.18, db: -12, ms: 40 }],
  ]) },
  // A foreleg: a pipe as thick as a man. Hard, bright, and nothing gives.
  'hit-shank': { len: 0.46, drive: 1.3, takes: each([[0.3, 3, 1.5], [15.4, 5, 1.62], [0.3, 6, 1.4]], ([from, m, rate]) => [
    [horn(824116), { from, rate: 2 * rate, hp: 500, lp: 9000, len: 0.44, fade: 0.38 }],
    [metal(m), { rate: 1.7 * rate, hp: 1500, lp: 12000, len: 0.1, fade: 0.08, db: 1, drive: 1.6 }],
    [horn(848209), { from: 3, rate: 1.2 * rate, hp: 900, lp: 9000, len: 0.16, fade: 0.13, db: -5 }],
  ]) },
  // Its heart. The blow goes in, something the size of a room is struck like a bell, and warmth pours out of it. In E, with the drone, and it climbs.
  'hit-heart': { len: 1, drive: 1.7, takes: each([[5, 1, 659], [26, 2, 784], [10, 3, 988]], ([n, f, top]) => [
    ['tone', { hz: [165, 82], len: 0.4, wave: 'sine', db: 1 }],
    [hit(n), { rate: 0.8, hp: 75, lp: 1500, len: 0.3, fade: 0.22, drive: 3, db: 1, cut: NO_WOOD }],
    [sfx('glass_03'), { rate: 0.6, hp: 900, lp: 8000, len: 0.2, fade: 0.16, db: -6 }],
    [sfx('gong_01'), { rate: 330 / 1010, hp: 150, lp: 5000, len: 1, fade: 0.8, db: -2 }],
    [sfx('gong_01'), { rate: top / 1010, hp: 400, lp: 7000, len: 0.8, fade: 0.65, db: -4, ms: 15 }],
    [gear('metal-ringing'), { rate: (top * 2) / 3513, hp: 1000, lp: 9000, len: 0.6, fade: 0.5, db: -10, ms: 15 }],
    [rpg(`spell_fire_0${f + 1}`), { rate: 0.7, hp: 250, lp: 3500, len: 0.6, fade: 0.45, db: -8, ms: 40 }],
  ]) },
  // What the bare heart adds to its beat: a knock on warm glass, on the same note.
  'beat-bare': { len: 0.26, drive: 1.3, takes: each([330, 330.5], (hz, i) => [
    ['tone', { hz: [hz, hz * 0.985], len: 0.26, wave: 'triangle' }],
    ['tone', { hz: hz / 2, len: 0.22, wave: 'triangle', db: 1 }],
    [hit(i ? 17 : 14), { rate: 0.8, hp: 130, lp: 900, len: 0.12, fade: 0.09, db: 0, cut: NO_WOOD }],
  ]) },

  // The hill moves. Stones run off its back, roots go one by one, and iron turns that has not turned for a lifetime. As long as it takes to raise its head.
  stirs: { len: 2.6, drive: 1.8, takes: [[
    [horn(810962), { voice: true, from: 2.2, rate: 0.8, hp: 60, lp: 4000, len: 2.5, grow: 0.5, fade: 1 }],
    [horn(500008), { voice: true, from: 3.2, rate: [0.55, 0.85], hp: 90, lp: 4000, len: 2.2, grow: 0.15, fade: 0.7, drive: 2, db: 1 }],
    [horn(625616), { voice: true, from: 0.9, rate: [0.5, 0.7], hp: 200, lp: 5000, len: 1.3, fade: 0.4, db: -5, ms: 700 }],
    ...[250, 620, 900, 1120, 1260].map((ms, i) => [iron(`wood_breaking_0${1 + (i % 2)}`), { rate: 0.55 + i * 0.07, hp: 200, lp: 8000, len: 0.35, fade: 0.25, db: -5 + i, ms }]),
    [horn(488660), { voice: true, from: 2, rate: 0.9, hp: 300, lp: 7000, len: 1.5, fade: 0.9, db: -8, ms: 1000 }],
  ]] },
  // It pulls, and everything that holds it begins to go: faster and faster, under a groan that climbs.
  'warn-stag-uproot': { len: 1.7, drive: 2, takes: [[
    [horn(500008), { voice: true, from: 3.2, rate: [0.5, 1.25], hp: 100, lp: 5000, len: 1.7, grow: 0.25, fade: 0.05, drive: 2.5 }],
    [horn(826421), { voice: true, from: 6.7, rate: [0.4, 0.75], hp: 120, lp: 5000, len: 1.2, grow: 0.2, fade: 0.05, db: -3, ms: 480 }],
    [horn(810962), { voice: true, from: 2.5, rate: [0.7, 1.3], hp: 80, lp: 4000, len: 1.7, grow: 0.08, bend: 1.8, fade: 0.05, db: -1 }],
    ...[0, 420, 740, 970, 1140, 1280, 1390, 1480, 1560, 1620].map((ms, i) => [iron(i % 3 ? `wood_cracking_0${1 + (i % 4)}` : 'wood_breaking_01'), { rate: 0.6 + i * 0.04, hp: 300, lp: 9000, len: 0.18, fade: 0.13, db: -5 + i * 0.6, ms }]),
  ]] },
  // Out of the hill. Every root at once, a slope coming down, and then the weight of it on its own four feet. What is bright in it is over in half a second, because a shockwave sets off then.
  uproot: { len: 2.3, drive: 2.5, takes: [[
    [`${OLD}/cannon/cannon.ogg`, { rate: 0.8, hp: 65, lp: 2000, len: 1.2, fade: 0.9, drive: 3.2, db: -4, cut: [230, 5, 0.8] }],
    [horn(869103), { from: 6.6, rate: 0.85, hp: 80, lp: 7000, len: 0.7, fade: 0.5, drive: 2 }],
    [horn(486263), { voice: true, from: 10.8, rate: 0.8, hp: 90, lp: 1600, len: 1.6, fade: 1.1, db: -5, ms: 60 }],
    [horn(810962), { voice: true, from: 3, rate: 0.7, hp: 60, lp: 900, len: 2.2, fade: 1.5, db: -4, ms: 80 }],
    [iron('metal_slam_01'), { rate: 0.5, hp: 80, lp: 4000, len: 0.9, fade: 0.6, db: -2 }],
    ...[[0, 0.55], [80, 0.7], [210, 0.62]].map(([ms, rate], i) => [iron(`wood_breaking_0${1 + (i % 2)}`), { rate, hp: 220, lp: 9000, len: 0.45, fade: 0.33, db: -1 - i * 1.5, ms }]),
    ...[[900, 5], [1250, 26]].map(([ms, n]) => [hit(n), { rate: 0.55, hp: 65, lp: 1500, len: 0.4, fade: 0.3, drive: 3, db: -3, ms, cut: NO_WOOD }]),
  ]] },
  // A stag's own bellow, through a throat of iron: a horn as long as a tree, with plates that shake. Loudest with its head thrown back.
  bellow: { crest: 0.5, len: 1.7, drive: 2.2, takes: each([[1, 0], [0.94, 0.15]], ([rate, off]) => [
    [horn(826421), { soft: true, voice: true, from: 6.6 + off, rate: [0.72 * rate, 0.6 * rate], hp: 90, lp: 6000, len: 1.7, fade: 0.8, drive: 2.5 }],
    [horn(500008), { soft: true, voice: true, from: 5, rate: [0.9 * rate, 0.7 * rate], hp: 120, lp: 3500, len: 1.6, fade: 0.9, db: -5 }],
    [CYMBAL, { soft: true, voice: true, from: 1, rate: [0.5 * rate, 0.4 * rate], hp: 200, lp: 3500, len: 1.6, fade: 0.9, db: -8 }],
  ]) },
  // Far off between the trees, something that heard it.
  answer: { len: 1.5, drive: 1, takes: each([[1, 1], [2, 0.9]], ([k, rate]) => [
    [voice('howl'), { voice: true, rate: [0.95 * rate, 0.8 * rate], hp: 300, lp: 2500, len: 0.9, fade: 0.6, ms: 420 }],
    [voice('howl'), { voice: true, rate: [1.2 * rate, 1.05 * rate], hp: 400, lp: 2500, len: 0.8, fade: 0.6, db: -4, ms: 620 }],
    [wild(764900), { voice: true, from: k, rate: 0.9, hp: 500, lp: 7000, len: 1.4, grow: 0.2, fade: 0.6, db: -4 }],
  ]) },

  // Warnings. Rake: antlers are laid down and drawn back through the ground, tine after tine, with the drag getting deeper.
  'warn-stag-rake': { len: 1.1, drive: 1.8, takes: each([[0.2, 1, 0], [0.5, 0.93, 1]], ([from, rate, k]) => [
    [`${MORE}/stonedoor/stone_door.ogg`, { voice: true, from, rate: [2.6 * rate, 1.1 * rate], hp: 250, lp: 6000, len: 1.1, fade: 0.06 }],
    [horn(675785), { voice: true, from: from + 0.6, rate: [1.3 * rate, 0.8 * rate], hp: 300, lp: 5000, len: 1.1, fade: 0.06, db: -1 }],
    ...[0, 130, 260, 390, 520, 650, 780, 910].map((ms, i) => [iron(`wood_cracking_0${((i + k) % 4) + 1}`), { rate: (1.25 - i * 0.07) * rate, hp: 500, lp: 9000, len: 0.1, fade: 0.07, db: 1, ms }]),
  ]) },
  // Roots: both hooves go up on a long creak, and under the floor something starts to run.
  'warn-stag-roots': { len: 1.02, drive: 1.9, takes: each([[0.9, 1, 1], [9.6, 1.06, 2]], ([from, rate, b]) => [
    [horn(625616), { voice: true, from, rate: [0.75 * rate, 1.3 * rate], hp: 250, lp: 7000, len: 0.6, grow: 0.5, fade: 0.1 }],
    [wild(170454), { voice: true, from: b * 0.5, rate: [0.6, 1.1], hp: 90, lp: 2500, len: 1.02, grow: 0.2, fade: 0.05, db: -2 }],
    ...[330, 460, 570, 660, 735, 800, 855, 905, 950].map((ms, i) => [iron(`wood_cracking_0${((i + b) % 4) + 1}`), { rate: 0.7 + i * 0.06, hp: 350, lp: 9000, len: 0.1, fade: 0.07, db: -4 + i * 0.7, ms }]),
  ]) },
  // Sprouts: it is already moving under you. No creak, only twigs, all at once and higher.
  'warn-stag-sprouts': { len: 0.81, drive: 1.4, takes: each([[0.35, 1], [0.5, 1.08]], ([from, rate]) => [
    [horn(683793), { voice: true, from, rate: 1.1 * rate, hp: 700, lp: 11000, len: 0.8, fade: 0.06 }],
    [wild(764900), { voice: true, from: 2, rate: [1.1 * rate, 1.9 * rate], hp: 900, lp: 10000, len: 0.81, grow: 0.4, fade: 0.05, db: -2 }],
    [wild(383449), { voice: true, from: 1, rate: [0.9, 1.6], hp: 700, lp: 9000, len: 0.8, grow: 0.3, fade: 0.05, db: -4 }],
    [hit(17), { rate: 0.9, hp: 100, lp: 900, len: 0.16, fade: 0.12, db: 0, cut: NO_WOOD }],
  ]) },
  // Paw: a knee of iron snaps up, and it hangs there. Two notes and no more, because it is short.
  'warn-stag-paw': { len: 0.68, drive: 1.6, takes: each([[1, 3], [0.93, 5]], ([rate, m]) => [
    ...[0, 150].map((ms, i) => [horn(824116), { from: 0.3, rate: (1.5 + i * 0.75) * rate, hp: 300, lp: 8000, len: 0.3, fade: 0.24, ms }]),
    ...[0, 150].map((ms) => [metal(m), { rate: 1.1 * rate, hp: 900, lp: 9000, len: 0.1, fade: 0.08, db: -3, ms }]),
    [voice('nose'), { voice: true, rate: [0.7 * rate, 1.1 * rate], hp: 150, lp: 5000, len: 0.46, grow: 0.4, fade: 0.05, db: -1, ms: 210 }],
  ]) },
  // Call: a breath as deep as a hall, drawn in through pipes.
  'warn-stag-call': { len: 1.1, drive: 1.4, takes: each([[1, 1], [0.94, 2]], ([rate, from]) => [
    [CYMBAL, { voice: true, from, rate: [0.55 * rate, 1 * rate], hp: 200, lp: 5000, len: 1.1, grow: 0.6, fade: 0.04 }],
    [BOWL, { voice: true, from: 6 + from, rate: bowl(330 * rate, 494 * rate), hp: 100, len: 1.1, grow: 0.7, fade: 0.04, db: -1 }],
    [AIR, { voice: true, from: 0.7, rate: [0.4, 1.8], hp: 300, lp: 7000, len: 1.1, grow: 0.05, fade: 0.04, db: 1 }],
    // It shivers as it fills.
    ...[0, 180, 350, 510, 660, 800, 930].map((ms, i) => [iron('metal_sheet_02'), { rate: (0.7 + i * 0.05) * rate, hp: 700, lp: 7000, len: 0.13, fade: 0.09, db: -3, ms }]),
    [horn(848209), { from: 3, rate: 0.8 * rate, hp: 300, lp: 6000, len: 0.3, fade: 0.24, db: 2 }],
  ]) },
  // Run: an engine getting up steam. Three breaths, closer and closer, and a hoof that rakes with each.
  'warn-stag-run': { len: 0.98, drive: 2, takes: each([[1, 'stones_01'], [0.93, 'stones_03']], ([rate, s]) => [
    ...[0, 370, 660, 850].flatMap((ms, i) => [
      [horn(457294), { from: 0.05, rate: (0.75 + i * 0.12) * rate, hp: 500, lp: 9000, len: 0.26 - i * 0.04, fade: 0.14 - i * 0.02, db: -1 + i, ms }],
      [voice('nose'), { voice: true, rate: (0.55 + i * 0.08) * rate, hp: 90, lp: 3500, len: 0.26 - i * 0.04, fade: 0.1, drive: 2, ms }],
      [rpg(s), { rate: 0.6 + i * 0.05, hp: 300, lp: 6000, len: 0.2 - i * 0.03, fade: 0.08, db: -5, ms: ms + 40 }],
    ]),
  ]) },
  // Rear: it goes up and up, iron and all, and what is in its chest begins to sing. The longest, and the only one with a chord, because this one is also an invitation.
  'warn-stag-rear': { len: 1.5, drive: 1.6, takes: each([[1, 2], [0.96, 4]], ([rate, from]) => [
    [horn(500008), { voice: true, from: 3.5, rate: [0.7 * rate, 1.5 * rate], hp: 150, lp: 5000, len: 1.5, grow: 0.7, fade: 0.05, drive: 2 }],
    [GLASS, { voice: true, from, rate: [glass(330), glass(659)], hp: 200, len: 1.5, grow: 0.5, fade: 0.05, db: 4 }],
    [GLASS, { voice: true, from: from + 1, rate: [glass(494), glass(988)], hp: 300, len: 1.5, grow: 0.35, fade: 0.05, db: 2 }],
    [AIR, { voice: true, from: 0.6, rate: [0.35, 1.2], hp: 150, lp: 5000, len: 1.5, grow: 0.02, bend: 1.8, fade: 0.04, db: -1 }],
    ...[0, 260].map((ms) => [horn(848209), { from: 3, rate: 0.6 * rate, hp: 300, lp: 6000, len: 0.22, fade: 0.17, db: 2, ms }]),
  ]) },
  // Toss: antlers clatter down, and a shriek of a hinge goes down with them.
  'warn-stag-toss': { len: 0.94, drive: 1.8, takes: each([[5.5, 1, 0], [7, 0.94, 3]], ([from, rate, k]) => [
    [horn(882558), { voice: true, from, rate: [2 * rate, 0.9 * rate], hp: 350, lp: 7000, len: 0.94, fade: 0.07 }],
    ...[0, 55, 120, 200, 300].map((ms, i) => [rattle((k + i * 3) % 10), { rate: 0.75 - i * 0.05, hp: 500, lp: 8000, len: 0.16, fade: 0.1, db: 1 - i * 0.5, ms }]),
    [voice('troll_02'), { voice: true, rate: [0.8 * rate, 0.55 * rate], hp: 110, lp: 3000, len: 0.8, grow: 0.7, fade: 0.06, drive: 2.5, db: -2, ms: 130 }],
  ]) },
  // Kick: behind it. Weight comes off a hind leg with a clank, and a chain runs up.
  'warn-stag-kick': { len: 0.63, drive: 1.6, takes: each([[1, 1], [1.07, 3]], ([rate, h]) => [
    [iron(`hammer_0${h}`), { rate: 0.6 * rate, hp: 400, lp: 9000, len: 0.2, fade: 0.15 }],
    ...[70, 160, 240, 310, 370, 425, 475, 520, 560].map((ms, i) => [rpg(`chain_0${1 + (i % 3)}`), { rate: (0.8 + i * 0.1) * rate, hp: 700, lp: 11000, len: 0.07, fade: 0.05, db: -3 + i * 0.4, ms }]),
    [AIR, { voice: true, from: 0.9, rate: [0.8, 2.2], hp: 400, lp: 8000, len: 0.63, grow: 0.05, bend: 1.5, fade: 0.04, db: -2 }],
  ]) },

  // And what lands. Rake: a hedge of antler goes by at the height of a knee and tears the floor up with it.
  'strike-stag-rake': { crest: 0.1, len: 0.8, drive: 1.7, takes: each([[31, 1, 0], [38, 0.94, 4]], ([a, rate, k]) => [
    [swish(a), { soft: true, rate: 0.45 * rate, hp: 90, lp: 4000, fade: 0.3 }],
    [AIR, { soft: true, from: 1.15, rate: 0.6, hp: 120, lp: 5000, len: 0.6, fade: 0.4, db: -1 }],
    [wild(764900), { soft: true, from: 2, rate: 0.8 * rate, hp: 500, lp: 7000, len: 0.6, fade: 0.4, db: -2 }],
    ...[60, 105, 150, 200, 255, 310].map((ms, i) => [iron(`wood_cracking_0${((i + k) % 4) + 1}`), { rate: (0.8 + i * 0.06) * rate, hp: 300, lp: 8000, len: 0.14, fade: 0.1, db: -3, ms }]),
    [hit(26), { rate: 0.65 * rate, hp: 75, lp: 1500, len: 0.35, fade: 0.26, drive: 2.5, db: 1, ms: 300, cut: NO_WOOD }],
  ]) },
  // Roots: two hooves, and then the floor splits further and further out.
  'strike-stag-roots': { len: 0.95, drive: 2.2, takes: each([[5, 1, 0], [26, 0.95, 2]], ([n, rate, k]) => [
    [hit(n), { rate: 0.62 * rate, hp: 70, lp: 1500, len: 0.4, fade: 0.3, drive: 3.2, db: 1, cut: [NO_WOOD, [220, 4, 0.8]] }],
    [iron('metal_slam_01'), { rate: 0.65 * rate, hp: 80, lp: 2500, len: 0.4, fade: 0.3, db: -4, cut: NO_WOOD }],
    ...[10, 95, 170, 260, 360, 480].map((ms, i) => [iron(i % 2 ? `wood_cracking_0${((i + k) % 4) + 1}` : `wood_breaking_0${1 + ((i / 2 + k) % 2)}`), { rate: (0.65 + i * 0.08) * rate, hp: 250, lp: 9000, len: 0.3, fade: 0.22, db: -1 - i * 1.6, ms }]),
    [horn(488660), { voice: true, from: 1.5, rate: 1, hp: 300, lp: 7000, len: 0.85, fade: 0.6, db: -9, ms: 60 }],
  ]) },
  // One hoof, iron with moss under it: heavy, and short.
  'strike-stag-paw': { len: 0.55, drive: 2.2, takes: each([[5, 2, 1], [26, 4, 0.94]], ([n, s, rate]) => [
    [hit(n), { rate: 0.7 * rate, hp: 80, lp: 1600, len: 0.36, fade: 0.26, drive: 3.2, cut: [NO_WOOD, [220, 4, 0.8]] }],
    [iron('metal_slam_01'), { rate: 0.8 * rate, hp: 90, lp: 3500, len: 0.35, fade: 0.27, db: -2, cut: NO_WOOD }],
    [splat(s), { rate: 0.7, hp: 150, lp: 3500, len: 0.3, fade: 0.22, db: -5 }],
    [rpg('stones_02'), { rate: 0.8, hp: 500, lp: 7000, len: 0.35, fade: 0.25, db: -9, ms: 30 }],
  ]) },
  // The whole of it at a gallop: four hooves to a stride, the ribs clanking, and branches torn off as it goes.
  'strike-stag-run': { len: 1.15, drive: 2, takes: each([[5, 26, 1], [26, 10, 0.95]], ([a, b, rate]) => [
    ...[0, 60, 190, 250, 420, 480, 610, 670, 840, 900].map((ms, i) => [hit(i % 2 ? a : b), { rate: (0.6 + i * 0.015) * rate, hp: 65, lp: 2000, len: 0.22, fade: 0.16, drive: 2.6, db: i % 2 ? -3 : 0, ms, cut: [NO_WOOD, [220, 3, 0.8]] }]),
    ...[30, 230, 450, 650, 870].map((ms, i) => [metal(2 + i), { rate: 0.55, hp: 300, lp: 5000, len: 0.18, fade: 0.14, db: -6, ms }]),
    [horn(457294), { voice: true, from: 0.5, rate: 0.8, hp: 400, lp: 6000, len: 1.1, fade: 0.4, db: -8 }],
    [wild(764900), { voice: true, from: 0.8, rate: 1.1, hp: 500, lp: 7000, len: 1.1, fade: 0.4, db: -6 }],
  ]) },
  // It comes down from its full height on whoever stayed.
  'strike-stag-rear': { len: 1.5, drive: 2.5, takes: each([[1, 5, 1], [3, 26, 0.94]], ([b, n, rate]) => [
    [`${OLD}/cannon/cannon.ogg`, { rate: 0.85 * rate, hp: 65, lp: 2000, len: 1, fade: 0.75, drive: 3.2, db: -4, cut: [230, 5, 0.8] }],
    ...[0, 45].map((ms) => [hit(n), { rate: 0.55 * rate, hp: 65, lp: 1500, len: 0.45, fade: 0.34, drive: 3.2, ms, cut: NO_WOOD }]),
    [iron('metal_slam_01'), { rate: 0.5 * rate, hp: 80, lp: 4500, len: 0.9, fade: 0.65, db: -1 }],
    [iron(`wood_breaking_0${(b % 2) + 1}`), { rate: 0.55 * rate, hp: 220, lp: 8000, len: 0.6, fade: 0.42, db: -3, ms: 20 }],
    [fall(`rock_breaking_0${b}`), { rate: 0.65 * rate, hp: 300, lp: 8000, len: 1, fade: 0.7, db: -5, ms: 30 }],
    [horn(500008), { voice: true, from: 5, rate: [0.8, 0.45], hp: 100, lp: 2500, len: 1.4, fade: 1, db: -9, ms: 80 }],
  ]) },
  // Antlers scoop the air up, and take some of the floor along.
  'strike-stag-toss': { crest: 0.08, len: 0.6, drive: 1.5, takes: each([[34, 1, 12], [37, 0.93, 16]], ([a, rate, b]) => [
    [swish(a), { soft: true, rate: [0.5 * rate, 0.75 * rate], hp: 90, fade: 0.25 }],
    [swish(b), { soft: true, rate: 1.2 * rate, db: -4, hp: 300, lp: 6000, fade: 0.18 }],
    [AIR, { soft: true, from: 1.15, rate: [0.7, 1.2], hp: 250, lp: 6000, len: 0.5, fade: 0.32, db: -2 }],
    [horn(675785), { soft: true, voice: true, from: 1, rate: [1.1 * rate, 1.7 * rate], hp: 300, lp: 5000, len: 0.45, fade: 0.25, db: -5 }],
    [fall('rock_falling_03'), { rate: 0.9, hp: 500, lp: 7000, len: 0.35, fade: 0.25, db: -8, ms: 230 }],
  ]) },
  // Into the wall with all of that behind it, and there it hangs: the crack, stones, and then iron swinging and its breath gone.
  hung: { len: 2, drive: 2.3, takes: each([[1, 5, 1], [3, 26, 0.95]], ([b, n, rate]) => [
    [hit(n), { rate: 0.55 * rate, hp: 65, lp: 1800, len: 0.45, fade: 0.33, drive: 3.2, cut: NO_WOOD }],
    [horn(869103), { from: 6.6, rate: 1.05 * rate, hp: 150, lp: 9000, len: 0.7, fade: 0.5, db: -1 }],
    [iron('metal_slam_01'), { rate: 0.6 * rate, hp: 90, lp: 5000, len: 0.7, fade: 0.5, db: -1 }],
    [fall(`rock_breaking_0${b}`), { rate: 0.75 * rate, hp: 300, lp: 8000, len: 0.8, fade: 0.55, db: -4, ms: 25 }],
    [sfx('gong_02'), { rate: [0.6 * rate, 0.54 * rate], hp: 90, lp: 3000, len: 1.9, fade: 1.4, db: -5, ms: 20 }],
    ...[[520, 0.8], [1090, 0.7]].map(([ms, k], i) => [horn(625616), { voice: true, from: 1, rate: [k, k * 1.25], hp: 250, lp: 4000, len: 0.45, grow: 0.4, fade: 0.2, db: -7 - i * 2, ms }]),
    [horn(457294), { voice: true, from: 0.1, rate: [0.9, 0.5], hp: 400, lp: 5000, len: 1.2, fade: 0.9, db: -9, ms: 250 }],
  ]) },
  // It wrenches itself out: a creak that has to give, and then does.
  wrenched: { len: 0.95, drive: 1.7, takes: each([[1, 1], [0.93, 2]], ([rate, w]) => [
    [horn(675785), { voice: true, from: 0.5, rate: [0.8 * rate, 1.5 * rate], hp: 250, lp: 6000, len: 0.4, grow: 0.3, fade: 0.04 }],
    [iron(`wood_breaking_0${w}`), { rate: 0.75 * rate, hp: 250, lp: 9000, len: 0.45, fade: 0.32, db: 1, ms: 350 }],
    [rpg('stones_04'), { rate: 0.75, hp: 400, lp: 7000, len: 0.45, fade: 0.3, db: -6, ms: 420 }],
    [metal(4), { rate: 0.6 * rate, hp: 250, lp: 4000, len: 0.4, fade: 0.3, db: -4, ms: 370 }],
  ]) },
  // Beaten. A last breath going down through it, its knees, and then all of it, with the moss on top. Over before the last two beats of its heart, which must be heard alone.
  'felled-stag': { len: 3.3, drive: 1.8, takes: [[
    [horn(826421), { voice: true, from: 6.9, rate: [0.6, 0.35], hp: 80, lp: 4000, len: 1.6, fade: 0.9, drive: 2 }],
    [horn(500008), { voice: true, from: 5, rate: [0.8, 0.35], hp: 90, lp: 3000, len: 2.5, fade: 1.3, db: -3 }],
    ...[[1080, 5, 0.6, -2], [1200, 26, 0.55, -1], [2150, 5, 0.48, 3], [2230, 10, 0.5, 2]].map(([ms, n, rate, db]) => [hit(n), { rate, hp: 60, lp: 1500, len: 0.5, fade: 0.38, drive: 3, db, ms, cut: NO_WOOD }]),
    [iron('metal_slam_01'), { rate: 0.45, hp: 70, lp: 3000, len: 0.9, fade: 0.65, db: 1, ms: 2150 }],
    [horn(486263), { voice: true, from: 10.9, rate: 0.8, hp: 150, lp: 5000, len: 1.1, fade: 0.8, db: -4, ms: 2170 }],
    [rattle(2), { rate: 0.5, hp: 300, lp: 5000, len: 0.5, fade: 0.35, db: -5, ms: 2260 }],
  ]] },
  // Its heart is still. One leaf moves, then all of them, birds come back one by one, and something opens that has not flowered for a long time.
  'kill-stag': { len: 5.5, drive: 1, takes: [[
    [wild(575645), { voice: true, from: 4, rate: 1, hp: 500, lp: 9000, len: 5.5, grow: 0.08, bend: 0.8, fade: 2.6 }],
    [wild(667598), { voice: true, from: 6, rate: 1, hp: 1200, lp: 11000, len: 5, grow: 0.1, fade: 2.2, db: 3, ms: 500 }],
    ...[[330, 700, -7], [494, 1150, -9], [659, 1600, -10], [831, 2050, -11]].map(([hz, ms, db], i) => [GLASS, { voice: true, from: 1 + i, rate: glass(hz), hp: 150, len: 3.2, grow: 0.05, fade: 2.2, db, ms }]),
  ]] },
  // Its feet, when it is loose: iron on moss, and heavier than anyone's.
  'step-stag': { len: 0.34, takes: each([[5, 0.6, 2], [10, 0.58, 4], [26, 0.55, 3]], ([n, rate, s]) => [
    [hit(n), { rate, hp: 60, lp: 1000, len: 0.3, fade: 0.22, drive: 2, cut: NO_WOOD }],
    [splat(s), { rate: 0.7, hp: 200, lp: 2500, len: 0.2, fade: 0.15, db: -8 }],
    [metal(5), { rate: 0.55, hp: 300, lp: 3000, len: 0.25, fade: 0.2, db: -11 }],
  ]) },

  // Many bodies at once.
  heap: { len: 0.45, drive: 2.4, takes: each([[5, 26, 4], [10, 17, 5]], ([a, b, c]) => [
    [hit(a), { rate: 0.78, hp: 85, lp: 1800, len: 0.4, fade: 0.3, drive: 2, cut: [[560, -4, 0.8], [230, 5, 0.8]] }],
    [hit(b), { rate: 0.85, hp: 85, lp: 3000, len: 0.35, fade: 0.25, ms: 45, db: -2, cut: [500, -4, 0.8] }],
    [splat(c), { rate: 0.7, hp: 250, lp: 4000, len: 0.4, fade: 0.3, ms: 30, db: -5 }],
  ]) },

  // ------------------------------------------------------------------ places. One take for each ear
  // Open ground: a few soft returns from far off, and air between.
  open: { echo: { seconds: 0.9, after: 0.03, wash: 0.1, bright: 6000, dull: 2500, returns: [[0.11, 0.5, 0.012], [0.21, 0.4, 0.02], [0.36, 0.28, 0.035], [0.55, 0.15, 0.05]] } },
  // Under stone: walls close by, then a long dark hall.
  deep: { echo: { seconds: 2.6, after: 0.035, wash: 0.42, bright: 4500, dull: 700, returns: [[0.018, 0.7, 0.002], [0.029, 0.6, 0.003], [0.043, 0.5, 0.004], [0.061, 0.4, 0.006]] } },
}

/**
 * The quiet beds, one for each kind of place. They sit under everything, so they stay out of the way of blows and warnings:
 * little between 1 and 5 kHz, where warnings live, and nothing that could be taken for a step or an enemy.
 */
export const BEDS = {
  // Open ground: wind that comes and goes, and a thinner one above it.
  open: { loud: -24, layers: [
    [`${MORE}/wind1/wind1.wav`, { from: 4, rate: 0.62, hp: 110, lp: 1500, cut: [[450, -4, 0.8]] }],
    [`${MORE}/wind1/wind2.wav`, { from: 9, rate: 1.25, hp: 900, lp: 5000, db: -15 }],
    [`${MORE}/mildwind/wind-background-2.wav`, { from: 1, hp: 70, lp: 260, db: -6 }],
  ] },
  // Under the leaves: wind in the crowns, birds a long way off, water dripping, and something great and rusted leaning in it.
  forest: { loud: -25, layers: [
    [wild(637563), { from: 1, hp: 160, lp: 1400, cut: [[450, -3, 0.8]], calm: 1.8 }],
    [`${MORE}/wind1/wind1.wav`, { from: 32, rate: 0.55, hp: 110, lp: 900, db: -4 }],
    [wild(575645), { from: 26, rate: 0.9, hp: 1400, lp: 5000, db: -13, calm: 2 }],
    [wild(667598), { from: 4, hp: 1500, lp: 4200, cut: [[1550, -6, 2]], db: -15, calm: 3 }],
    [wild(446254), { from: 8, hp: 900, lp: 5000, db: -17, calm: 6 }],
    [wild(172411), { from: 13, rate: 0.55, hp: 90, lp: 500, db: -13, calm: 2 }],
  ] },
  // Inside the stag: iron that breathes, four times round the loop, drips, and now and then a long slow groan.
  belly: { loud: -24, layers: [
    [`${MORE}/wind1/wind1.wav`, { from: 6, rate: 0.42, hp: 80, lp: 620, breathes: 6 }],
    [`${MORE}/wind1/wind3.wav`, { from: 5, rate: 0.3, hp: 70, lp: 300, db: -5 }],
    [wild(172411), { from: 12, rate: 0.42, hp: 70, lp: 480, db: -8, calm: 2 }],
    [wild(446254), { from: 30, rate: 0.8, hp: 900, lp: 5000, db: -15, calm: 7 }],
  ] },
  // Home: a fire close by, and the zone's wind shut out behind the walls.
  camp: { loud: -24, layers: [
    [`${MORE}/fire/fire.wav`, { from: 1, hp: 130, lp: 11000, cut: [[190, -5, 1]], calm: 3 }],
    [`${MORE}/wind1/wind1.wav`, { from: 20, rate: 0.5, hp: 110, lp: 700, db: -8 }],
  ] },
  // Under stone: air moving somewhere far below, and water now and then.
  deep: { loud: -24, layers: [
    [`${MORE}/dungeon/dungeon.ogg`, { from: 28, rate: 0.8, hp: 60, lp: 9000, cut: [[200, -8, 1.2]], calm: 2 }],
    [`${MORE}/wind1/wind3.wav`, { from: 5, rate: 0.3, hp: 90, lp: 420, db: -4 }],
  ] },
}
