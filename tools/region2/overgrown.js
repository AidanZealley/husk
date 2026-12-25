// A. The Overgrown Works. A dead machine with the head of a stag, and the forest that hunts through it.
import * as THREE from 'three'
import { foliage, grass } from '../../src/render/build'
import { roots } from '../../src/render/foes/dress'
import { rng, S } from '../../src/render/view'
import { curve, glowing, lamp, Pile, shafts, sun, toon, unseen, v } from './shapes'

const PALETTE = `04100f 08201f 0d3231 14484a 1d6466 2f8683 55aba0 8fd0bd c8efd6 0c1d12 143019 1f4a20 2f6a2a 4a8c34 78b045 aed266 e2f2a0
  141a1b 232d2e 36444380 4d5f5b 6d827a 96aa9c c3d0ba eef4d8 2a2418 463b26 6a5a3a 94835a c0b083`.replace('36444380', '364443').trim().split(/\s+/)
const IRON = { dark: '#26383a', wall: '#3d5452', worn: '#58736b', pale: '#cdd2b8' }
const BARK = '#3f3a2a'

export const overgrown = {
  look: { palette: PALETTE, sky: '#1d5a55', exposure: 1.35, bloom: 0.75, dither: 0.03, vignette: 0.5, rays: { color: '#8fd8a8', strength: 0.3 }, rim: '#fff3d0' },
  foe: { color: '#d3c9ae', glow: '#a6d048', outfit: roots },
  motes: { color: '#e8ffb0', rise: 0.15 },
  dust: '#6f8a58',
  mirrorY: 0,
  build(scene) {
    const random = rng(41)
    scene.add(new THREE.HemisphereLight('#7fd0c4', '#1c3a30', 0.95))
    sun(scene, '#eaffd0', 2.6, [0.7, 1, 0.25])

    // Shallow water over a drowned floor, with banks of moss.
    const BANK = 'float bank(vec2 p){ return fbm(p*.23+vec2(8.3,2.1))+(vn(p*2.7)-.5)*.09; }'
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2).translate(0, -0.06, 0), toon({
      fragmentHead: BANK,
      albedo: `float b=bank(vW.xz); float n=vn(vW.xz*4.); c = b>.5 ? (n>.66?vec3(.06,.15,.065):vec3(.03,.10,.055)) : b>.455 ? vec3(.07,.10,.08) : vec3(.05,.15,.15);`,
      after: `float b=bank(vW.xz); if(b<.455){ vec2 wob=(vec2(vn(vW.xz*3.+uTime*.5),vn(vW.zx*3.-uTime*.4))-.5)*.018; o=o*.75+vec3(.0,.028,.03)+mirror(wob)*.6;
        float s=vn(vW.xz*vec2(2.,5.)+vec2(uTime*.3,0.)); if(s>.88) o+=vec3(.22,.42,.36); if(b>.447) o+=vec3(.16,.34,.28); }`,
    }))
    floor.receiveShadow = true
    scene.add(floor)
    // The same sums as the shader, so that grass stands only on the banks.
    const h21 = (x, y) => { let [a, b] = [x * 123.34 % 1, y * 456.21 % 1].map((q) => (q < 0 ? q + 1 : q)); const d = a * (a + 45.32) + b * (b + 45.32); a += d; b += d; return ((a * b) % 1 + 1) % 1 }
    const vn = (x, y) => { const [i, j] = [Math.floor(x), Math.floor(y)]; let [f, g] = [x - i, y - j]; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const l = (a, b, t) => a + (b - a) * t; return l(l(h21(i, j), h21(i + 1, j), f), l(h21(i, j + 1), h21(i + 1, j + 1), f), g) }
    const bank = (x, z) => { const [a, b] = [x * 0.23 + 8.3, z * 0.23 + 2.1]; return vn(a, b) * 0.55 + vn(a * 2.1 + 7, b * 2.1 + 7) * 0.3 + vn(a * 4.3 + 3, b * 4.3 + 3) * 0.15 }

    const slabs = new Pile(3)
    for (let i = -8; i < 12; i++) for (let k = -7; k < 12; k++) {
      const [x, z] = [i * 1.55 + (k % 2) * 0.7, k * 1.55]
      if (x < -6.4 || z < -5.4) continue
      if (random() < 0.42) continue
      slabs.box(x, -0.03 + random() * 0.04, z, 1.45, 0.16, 1.45, random() < 0.3 ? '#3c544f' : '#2f4644', [0, (random() - 0.5) * 0.12, (random() - 0.5) * 0.04])
      if (random() < 0.2) for (const s of [-0.45, -0.15, 0.15, 0.45]) slabs.box(x + s, 0.06, z, 0.1, 0.06, 1.2, IRON.dark)
    }
    const MOSS = 'float m=smoothstep(.47,.57,fbm(vW.xz*.55+vW.y*.35+4.)); c=mix(c,vn(vW.xz*5.+vW.y*5.)>.55?vec3(.08,.20,.065):vec3(.035,.115,.05),m*.9);'
    slabs.into(scene, toon({ grime: 0.4, albedo: MOSS }))

    let b = new Pile(5)
    const g = new Pile(6)
    // ---- broken walls of the works, along the two far sides
    for (let i = -7; i < 13; i++) for (let row = 0; row < 5; row++) {
      const top = 2 + Math.sin(i * 0.9) * 1.1 + Math.sin(i * 2.3) * 0.5
      if (row * 0.95 > top) continue
      b.box(i * 1.5, row * 0.95 + 0.47, -6.6 + (random() - 0.5) * 0.14, 1.46, 0.92, 1.1, random() < 0.5 ? IRON.wall : IRON.dark)
      b.box(-7.6 + (random() - 0.5) * 0.14, row * 0.95 + 0.47, i * 1.5 + 1, 1.1, 0.92, 1.46, random() < 0.5 ? IRON.wall : IRON.dark)
    }
    // Pipes along the left wall. The largest is broken, and what it carried still falls.
    for (const [y, r, from, to] of [[2.7, 0.52, 0.4, 3.2], [1.3, 0.34, 0, 11], [3.7, 0.26, 0, 7]]) {
      b.tube([v(-6.6, y, from), v(-6.6, y, (from + to) / 2), v(-6.6, y, to)], r, r, IRON.worn, 'cyl', 1)
      for (let z = from; z <= to; z += 2.1) b.cyl(-6.6, y, z, r * 2.7, 0.28, r * 2.7, IRON.pale, [Math.PI / 2, 0, 0])
    }
    b.tube([v(-6.6, 2.7, 3.2), v(-6.1, 2.65, 3.6)], 0.56, 0.56, IRON.dark)

    // ---- the stag
    const beast = [-2.4, -0.5, -4.4, -0.05, 0.02, 0, 0.92]
    const forest = b
    b = new Pile(12)
    b.at(...beast)
    const [worn, wall] = ['#7f988c', '#647d74']
    b.cyl(0, 2.1, -2, 3.6, 3, 3.6, IRON.dark, [Math.PI / 2, 0, 0])
    for (const z of [-3, -2, -1.1]) b.cyl(0, 2.1, z, 4, 0.3, 4, IRON.worn, [Math.PI / 2, 0, 0])
    // Skull and long face, a plate at a time.
    b.box(0, 2.75, -0.1, 2.5, 1.7, 1.7, worn, [0.12, 0, 0]).box(0, 3.45, -0.25, 1.7, 0.4, 1.7, IRON.pale, [0.12, 0, 0])
    for (let i = 0; i < 5; i++) b.box(0, 2.45 - i * 0.33, 0.95 + i * 0.62, 1.95 - i * 0.2, 1.35 - i * 0.12, 0.72, i % 2 ? wall : worn, [0.42, 0, 0])
    b.box(0, 2.95, 1.1, 0.7, 0.24, 1.7, IRON.pale, [0.48, 0, 0]).box(0, 2.05, 2.7, 0.56, 0.22, 1.7, IRON.pale, [0.48, 0, 0])
    b.box(0, 0.86, 3.75, 1.25, 0.95, 0.6, IRON.pale, [0.3, 0, 0])
    for (const s of [-1, 1]) {
      b.box(s * 0.36, 0.98, 4.02, 0.34, 0.36, 0.2, '#0c1718', [0.3, s * 0.3, 0])
      b.box(s * 0.98, 1.5, 1.6, 0.34, 0.9, 2.2, IRON.dark, [0.42, s * 0.1, 0])
      b.box(s * 1.16, 2.72, 0.62, 0.34, 0.66, 0.9, '#0a1415', [0.3, s * 0.25, 0]).box(s * 1.2, 3.12, 0.66, 0.5, 0.26, 1.15, IRON.pale, [0.34, s * 0.25, s * 0.2])
      g.at(...beast).box(s * 1.31, 2.7, 0.72, 0.12, 0.3, 0.42, '#eaffb8', [0.3, s * 0.25, 0], 0)
      // Ears.
      b.box(s * 1.85, 3.1, -0.5, 1.5, 0.22, 0.7, IRON.wall, [0.5, s * 0.5, -s * 0.12])
      // Antlers: the smokestacks of the works, with a tree in them.
      const beam = curve([v(s * 0.8, 3.5, -0.4), v(s * 2, 3.9, 0), v(s * 3.6, 3.5, 0.7), v(s * 5, 3.9, 1.1), v(s * 5.7, 5.4, 1)], 9)
      b.tube(beam, 0.4, 0.2, IRON.pale)
      for (const [i, x, y, z] of [[2, 0.1, 1.7, 0.9], [4, 0.5, 1.6, 1], [6, 1.5, 0.9, 0.6], [1, -0.5, 1.6, 0.3]]) {
        const p = beam[i]
        b.tube(curve([p, v(p.x + s * x * 0.5, p.y + y * 0.4, p.z + z * 0.7), v(p.x + s * x, p.y + y, p.z + z)], 4), 0.22, 0.09, i === 4 ? BARK : IRON.pale, 'cone', 1.2)
      }
      for (const i of [1, 4, 7]) b.cyl(beam[i].x, beam[i].y, beam[i].z, 0.95, 0.22, 0.95, IRON.pale, [0, 0, s * (i < 7 ? 1.1 : 0.2)])
    }
    const crown = [b.world(-5.7, 5.3, 1), b.world(5.7, 5.3, 1)]
    b.at()

    b.into(scene, toon({ grime: 0.4, albedo: 'float m=smoothstep(.6,.63,fbm(vW.xz*.9+vW.y*.5+9.)); c=mix(c,vec3(.07,.18,.06),m*.8);' }))
    b = forest

    // ---- roots through everything
    const root = (points, r0, r1) => b.tube(curve(points, 11), r0, r1, BARK, 'cyl', 1.25)
    root([v(2.9, 4.6, -6.4), v(3, 2.6, -5.7), v(2.7, 0.9, -5), v(1.9, 0.15, -4.2), v(0.9, -0.1, -3.6)], 0.42, 0.12)
    root([v(3.3, 4.6, -6.4), v(3.9, 2, -5.6), v(3.8, 0.4, -4.4), v(4.3, 0, -3.4)], 0.36, 0.1)
    root([v(6.4, 4.8, -6.6), v(6.3, 2.4, -5.8), v(6.8, 0.6, -4.7), v(8, 0.05, -3.4)], 0.44, 0.12)
    root([v(5.9, 4.8, -6.6), v(5.4, 1.8, -5.6), v(4.9, 0.3, -4.7), v(4.7, 0, -3.8)], 0.32, 0.1)
    root([v(-7.4, 4.8, 0.4), v(-6, 3, 0.6), v(-5.7, 1.2, 0.2), v(-5, 0.1, 1)], 0.36, 0.1)
    root([v(-7.4, 4.4, 6), v(-6, 2.4, 6.2), v(-5.8, 0.8, 5.6), v(-4.9, 0, 5.2)], 0.34, 0.1)
    for (const [x, z, s] of [[-1.4, -7, 1.5], [6.2, -7.4, 1.5], [-8, 0.2, 1.4], [-8.4, 6.2, 1.3], [-6, -8, 1.8], [11, -8, 1.4]]) b.tube(curve([v(x, 3.4, z), v(x + 0.3, 7, z - 0.4), v(x - 0.2, 12, z)], 5), 0.55 * s, 0.4 * s, BARK)

    // ---- great cogs, half under
    const cog = (x, y, z, r, yaw, pitch, color) => {
      b.at(x, y, z, yaw, pitch)
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; b.box(Math.sin(a) * r, Math.cos(a) * r, 0, r * 0.47, r * 0.2, 0.5, color, [0, 0, -a]).box(Math.sin(a) * r * 1.15, Math.cos(a) * r * 1.15, 0, r * 0.17, r * 0.18, 0.42, IRON.pale, [0, 0, -a]) }
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI + 0.3; b.box(0, 0, 0, r * 0.16, r * 1.9, 0.3, color, [0, 0, -a]) }
      b.cyl(0, 0, 0, r * 0.5, 0.7, r * 0.5, IRON.pale, [Math.PI / 2, 0, 0]).at()
    }
    cog(-5.2, 0.5, 7, 2.1, Math.PI / 2 - 0.25, -0.12, IRON.wall)
    cog(9, 0.1, -3.4, 1.5, -0.1, -0.5, IRON.wall)
    b.into(scene, toon({ grime: 0.45, albedo: MOSS }))
    g.into(scene, glowing(2.6), false)

    // ---- the fall of water
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.9, 1, 1).rotateY(Math.PI / 3).translate(-5.75, 1.3, 3.8), toon({ outline: false, double: true, color: '#8fdccb', emissive: '#4fa898', glow: 0.35, after: 'float s=vn(vec2((vW.x-vW.z)*7.,vW.y*1.3+uTime*5.)); o*=.7+s*.9; if(s>.7) o+=vec3(.35,.5,.42);' }))
    scene.add(fall)

    // ---- green things
    const tufts = []
    for (let i = 0; i < 26000 && tufts.length < 9500; i++) {
      const [x, z] = [-6.3 + random() * 17, -5.3 + random() * 17]
      if (bank(x, z) > 0.505 && Math.hypot(x + 0.3, z + 0.3) > 4.4 + Math.sin(Math.atan2(x, z) * 5) * 0.7) tufts.push([x, -0.05, z])
    }
    scene.add(grass(tufts, 'c = vn(vW.xz*4.)>.6?vec3(.11,.24,.075):vec3(.045,.14,.055);', 3))
    const clumps = []
    const bush = (x, y, z, r, n = 3) => { for (let i = 0; i < n; i++) clumps.push({ p: v(x + (random() - 0.5) * r * 1.6, y + random() * r * 0.4, z + (random() - 0.5) * r * 1.6), r: r * (0.7 + random() * 0.45) }) }
    for (const p of crown) bush(p.x, p.y, p.z, 0.5, 2)
    for (const [x, y, z, r] of [[6.4, 3.9, -6.4, 1], [9.6, 3.2, -6.6, 1.1], [-7.4, 3.6, 2.6, 0.7], [-7.4, 3.4, 7, 1], [5.5, 0.2, -5.1, 0.6], [-5.8, 0.2, 9.2, 0.7], [10.4, 0.2, -4.6, 0.7], [-6.1, 0.2, 2, 0.5]]) bush(x, y, z, r)
    // The forest behind, higher and higher, and dark so that the stag stands out against it.
    const far = clumps.length
    for (let i = 0; i < 26; i++) { const side = i % 2; const t = -9 + i * 0.9; bush(side ? t : -10.4 - random() * 2, 5.4 + random() * 4, side ? -10 - random() * 2 : t, 1.7, 2) }
    scene.add(foliage(clumps.slice(0, far), '#4f8c36', 36, 74, 0.24), foliage(clumps.slice(far), '#1d4a34', 36, 74, 0.24))

    // Leaves overhead that only the sun sees, so that it comes down in patches.
    const canopy = new Pile(9)
    // Never over the stag's face.
    const over = () => { for (;;) { const [x, z] = [-14 + random() * 32, -14 + random() * 32]; if (Math.hypot(x + 2.8, z + 2.8) > 4.2) return [x + 11.2, 16, z + 4] } }
    for (let i = 0; i < 90; i++) canopy.put('rock', ...over(), 1.8 + random() * 2.6, 0.6, 1.8 + random() * 2.6, '#fff', [0, random() * 3, 0])
    canopy.into(scene, unseen())
    shafts(scene, [[-5, 4.4, 1.5, 13, 0.28, 0.8], [6.2, -3.6, 1.6, 12, 0.28, 0.9], [7.6, 2.2, 1.2, 12, 0.28, 0.5]], '#c6f2a4', 0.17)
    lamp(scene, '#f2ffe0', 7, ...b.at(...beast).world(0.5, 4.2, 3), 6)
    return { unmirrored: [floor], tick() {} }
  },
}
