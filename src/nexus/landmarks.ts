import * as THREE from 'three'
import { type Blocks, foliage } from '../render/build'
import { rng } from '../render/view'
import { height, type Home } from './plans'

const STONE = '#878775',
  IRON = '#365253',
  BRASS = '#c1924f',
  LIGHT = '#8affe6'
const pi = Math.PI

export function landmark({ heart, id, gates }: Home, s: Blocks, glow: Blocks, scene: THREE.Scene) {
  const y = height(id, heart)
  const random = rng(17)
  const clumps: { p: THREE.Vector3; r: number }[] = []
  const spot = (u: number, v: number, w: number) => new THREE.Vector3(heart.x + (u + w) * Math.SQRT1_2, y + v, heart.z + (w - u) * Math.SQRT1_2)
  const block = (u: number, v: number, w: number, width: number, h: number, d: number, color: string, angle = 0, turn = 0) => {
    const p = spot(u, v, w)
    const mesh = color === LIGHT || color === '#ffda75' ? glow : s
    mesh.add(p.x, p.y, p.z, width, h, d, color, [0, pi / 4 + turn, angle])
  }
  const leaves = (u: number, v: number, w: number, r: number) => clumps.push({ p: spot(u, v, w), r })
  const vine = (u: number, v: number, w: number, length: number) => {
    for (let i = 0; i < length; i++) {
      block(u, v - i * 0.2, w, 0.06, 0.27, 0.07, '#40502e')
      block(u + (i % 2 ? 1 : -1) * 0.09, v - i * 0.2, w, 0.16, 0.25, 0.08, '#719e38', i % 2 ? 0.6 : -0.6)
    }
  }
  const awake = gates[1].region
  if (id === 'a') {
    // The top of a great wheel emerges through the paving. Its two halves no longer meet.
    for (let i = -11; i <= 11; i++) {
      if (i === 1 || i === 2) continue
      const a = (i * pi) / 16,
        side = i <= 0 ? -1 : 1
      const stone = (r: number, w: number, width: number, h: number, d: number, c: string) =>
        block(side * 0.18 + r * Math.sin(a), 1.18 + r * Math.cos(a) + side * 0.15, w, width, h, d, c, -a)
      stone(1.99, 0, 0.4, 0.57, 0.81, STONE)
      stone(1.66, 0.02, 0.36, 0.21, 0.56, IRON)
      stone(1.58, 0.35, 0.315, 0.075, 0.06, awake || i < 0 ? LIGHT : BRASS)
      if (i % 3 === 0) stone(2.3, 0, 0.26, 0.27, 0.97, BRASS)
    }
    for (let i = -2; i <= 2; i++) {
      block(i * 0.48, 0.18, 0.1, 0.46, 0.3, 1.8, IRON)
      block(i * 0.48, 0.36, 0.1, 0.09, 0.08, 1.78, LIGHT)
    }
    for (const side of [-1, 1]) {
      leaves(side * 1.86, 0.52, 0.42, 0.82)
      leaves(side * 1.2, 0.29, 1, 0.66)
    }
    leaves(-1.25, 2.96, 0, 0.66)
    vine(-1.44, 3, 0.57, 7)
    vine(-1.16, 3, 0.59, 4)
    block(0, 1.64, 0, 0.52, 0.52, 0.52, BRASS, pi / 4)
    block(0, 1.64, 0.3, 0.3, 0.3, 0.15, LIGHT, pi / 4)
  } else if (id === 'b') {
    // A bell slung from two broken piers, with the clapper well clear of the ground.
    for (const side of [-1, 1]) {
      const x = side * 1.89
      block(x, 1.92, 0, 0.52, 4.04, 0.66, IRON, side * 0.12)
      block(x, 0.53, 0, 0.96, 1.12, 1.34, STONE)
      block(x, 1.07, 0, 1.04, 0.19, 1.42, BRASS)
      block(side * 1.31, 3.55, 0, 0.26, 1.22, 0.48, BRASS, -side * 0.73)
      leaves(x, 0.46, 0.42, 0.59)
    }
    block(0, 4.04, 0, 4.92, 0.4, 0.68, '#724636')
    block(0, 3.53, 0, 0.23, 1.2, 0.24, IRON)
    for (let i = 0; i < 12; i++) {
      const a = (i * pi) / 6
      const band = (r: number, v: number, h: number, c: string) => block(Math.sin(a) * r, v, Math.cos(a) * r, r * 0.54, h, 0.27, c, 0, a)
      band(0.59, 3.06, 0.36, BRASS)
      band(0.79, 2.46, 1.07, '#ac783b')
      band(0.91, 2.02, 0.2, IRON)
      band(1.06, 1.81, 0.32, BRASS)
      band(1.17, 1.59, 0.17, '#e7b859')
      if (awake || i % 2 === 0) band(0.825, 2.61, 0.085, LIGHT)
    }
    block(0, 1.13, 0.32, 0.18, 1.16, 0.18, IRON)
    block(0, 0.48, 0.32, 0.39, 0.49, 0.39, LIGHT, pi / 4)
    leaves(1.7, 4.27, 0.04, 0.84)
    vine(1.83, 4.18, 0.52, 10)
    vine(1.59, 4.25, 0.49, 6)
  } else {
    // One old fruit tree has taken root in a pair of split stones.
    for (const side of [-1, 1]) {
      block(side * 0.57, 0.56, 0, 0.76, 1.63, 1.14, STONE, -side * 0.26)
      block(side * 0.25, 0.62, 0.59, 0.06, 1.44, 0.05, LIGHT, -side * 0.26)
      block(side * 0.57, 2.15, 0, 0.44, 2.64, 0.57, '#664232', -side * 0.39)
      block(side * 1.57, 2.93, 0, 0.28, 1.94, 0.42, '#734530', -side * 1.06)
      for (let j = 0; j < 5; j++) leaves(side * (1 + random() * 1.66), 3.48 + random() * 0.59, random() - 0.55, 0.73 + random() * 0.5)
      for (let j = 0; j < 3; j++) {
        const u = side * (0.92 + j * 0.58)
        const drop = 0.46 + random()
        block(u, 3.35 - drop / 2, 0.47, 0.04, drop, 0.05, '#513a2a')
        block(u, 3.32 - drop, 0.47, 0.19, 0.28, 0.19, awake || side < 0 ? '#ffda75' : BRASS, pi / 4)
      }
    }
    block(-0.22, 1.22, 0.08, 0.65, 2.5, 0.78, '#563b34', 0.25)
    leaves(-0.24, 4.27, 0, 1.1)
  }
  scene.add(foliage(clumps, id === 'c' ? '#eb9e37' : '#769638', 91, 115, 0.21))
}
