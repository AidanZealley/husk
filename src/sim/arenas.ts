import { arena, type Area, draw } from './area.ts'
import { levelled } from './levels.ts'

/** Screen-relative placement: r = right, d = away from the camera. */
const at = (r: number, d: number, size: number) => ({ x: (r - d) * Math.SQRT1_2, z: (-r - d) * Math.SQRT1_2, r: size })

export type ArenaId = 'crypt' | 'reliquary' | 'wilds' | 'terrace' | 'gallery'
/** Two raised places, each with a drop on every side that is not wall: a wide one with two narrow flights of stairs, and a small one with one. Every flight has a wall on either side, so whoever comes up comes in a line. The hero begins up there. */
const TERRACE = `
  ########################
  #==========///....=====#
  #==========///....=====#
  #==========###....=====#
  #==========.......=====#
  #=====S====.........#//#
  #==========.........#//#
  #==========.........#//#
  #==========............#
  #//#...................#
  #//#...................#
  #//#...................#
  #......................#
  #...........##.........#
  #...........##.........#
  #...........A..........#
  #......................#
  #....##................#
  #....##.........##.....#
  #...............##.....#
  #......................#
  ########################`
const terrace = draw('terrace', 'The Terrace', TERRACE, { groups: { A: { waves: [], room: 13 } }, exits: {} })

/** Two broad flights flank the drop. The piers shelter the foot of each flight. */
const GALLERY = `
  ########################
  ###==================###
  ###==================###
  #======================#
  #====##==========##====#
  #====##==========##====#
  #======================#
  #======u===S====u======#
  #=======u=====u========#
  #////#............#////#
  #////#............#////#
  #////#............#////#
  #......................#
  #......................#
  #....##..........##....#
  #....##U....A...U##....#
  #......................#
  #......................#
  ###..................###
  ####................####
  ########################`
const gallery = draw('gallery', 'The Ash Gallery', GALLERY, { groups: { A: { waves: [], room: 13 } }, exits: {} })

export const ARENAS: Record<ArenaId, Area> = {
  crypt: arena('crypt', 'crypt', 'Ember Crypt', {
    radius: 10.5, front: 7.2,
    blockers: [at(0, 0, 3.1), at(-5.4, 4.6, 0.95), at(5.4, 4.6, 0.95), at(-7, -1.6, 0.95), at(7, -1.6, 0.95), at(-3.6, -7, 0.9), at(4.8, -6.4, 0.9)],
    pools: [at(-4.2, -3.6, 1.7), at(4.6, 1.2, 1.4), at(0.6, 6, 1.4), at(2.4, -5.4, 1.1)],
  }, { husk: 1, acolyte: 2, brute: 3, bulwark: 4, bloat: 6, choir: 8 }),
  reliquary: arena('reliquary', 'reliquary', 'Neon Reliquary', {
    radius: 9.6, front: 7.2,
    blockers: [at(0, 4.4, 2), at(-6.6, 2.6, 0.9), at(6.6, 2.6, 0.9), at(-7.2, -2.6, 0.7), at(7.2, -2.6, 0.7)],
  }, { husk: 1, mite: 2, acolyte: 3, ram: 4, choir: 5, bulwark: 7 }),
  wilds: arena('wilds', 'wilds', 'Titan Wilds', {
    radius: 10.5, front: 7.2,
    blockers: [at(5.2, 3.6, 3.1), at(-5.8, 4.4, 2.5), at(-8.4, -1.6, 0.8), at(-2.8, -6.6, 0.8), at(1, 8, 1.4), at(7.8, -3, 1.1)],
  }, { husk: 1, mite: 2, brute: 3, bloat: 4, ram: 6, acolyte: 7 }),
  gallery: { ...levelled(gallery, GALLERY), world: 'gallery', deep: true, groups: [{ ...gallery.groups[0], waves: { endless: { husk: 1, acolyte: 2, ram: 3, brute: 4, mite: 5, bulwark: 6, bloat: 7, choir: 9 } } }] },
  terrace: { ...levelled(terrace, TERRACE), world: 'terrace', groups: [{ ...terrace.groups[0], waves: { endless: { husk: 1, acolyte: 2, ram: 3, brute: 4, mite: 5, bulwark: 6, bloat: 7, choir: 9 } } }] },
}
