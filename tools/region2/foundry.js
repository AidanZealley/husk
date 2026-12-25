// C. The Cold Foundry. A furnace in the shape of a hound. It went out, everything froze, and the floor still has a pulse.
import * as THREE from 'three'
import { rng } from '../../src/render/view'
import { curve, glowing, lamp, Pile, steam, sun, toon, v } from './shapes'
import { part } from '../../src/render/parts'

const PALETTE = `05070b 0a0f16 111923 1a2632 263746 364d5f 4c687c 6b8a9d 93afbd bdd0d7 e2ecee ffffff 0d2436 13405e 1d6590 3292c4 6cc2e8 b2e6fa e6fbff
  1c1d22 2e3036 45484f 62666c 868a8c`.trim().split(/\s+/)
const IRON = { black: '#12181f', dark: '#1d2731', wall: '#2b3844', worn: '#41525f', edge: '#6d8491' }
const FROST = '#a9c0c8'

const icicles = {
  stand(g, { pale, hot }) {
    for (const [x, z, h, t] of [[0, 0, 0.55, 0], [0.12, 0, 0.34, -0.4], [-0.12, 0.03, 0.38, 0.4]]) part(g, new THREE.ConeGeometry(0.08, h, 4).translate(0, h / 2, 0), h > 0.5 ? hot : pale, x, 0, z, [0, 0, t])
  },
  hang(g, { pale }) { for (const [x, l] of [[-0.12, 0.5], [0, 0.72], [0.12, 0.42]]) part(g, new THREE.ConeGeometry(0.06, l, 4).translate(0, l / 2, 0), pale, x, 0, 0, [Math.PI, 0, x]) },
}

export const foundry = {
  look: { palette: PALETTE, sky: '#0a141d', exposure: 1.35, bloom: 0.85, dither: 0.032, vignette: 0.5, rays: { color: '#4f8fb4', strength: 0.12 }, rim: '#ffe2b4' },
  foe: { color: '#9db6c2', glow: '#7fe0ff', outfit: icicles },
  motes: { color: '#e2f4fb', rise: -0.5 },
  dust: '#8fa6b0',
  mirrorY: 0,
  build(scene) {
    const random = rng(63)
    scene.add(new THREE.HemisphereLight('#6d9cc0', '#1a2530', 1.15))
    sun(scene, '#b4dcf4', 1.35, [-0.3, 1, -0.55])

    /** The channels iron was poured along, from the mouth to the moulds. Distance to the nearest one. */
    const SEAM = `float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)); }
      float seams(vec2 p){ float d=seg(p,vec2(-2.4,-2.4),vec2(1.5,1.5)); d=min(d,seg(p,vec2(1.5,1.5),vec2(14.,1.5))); d=min(d,seg(p,vec2(1.5,1.5),vec2(1.5,14.)));
        d=min(d,seg(p,vec2(5.25,1.5),vec2(5.25,-5.2))); d=min(d,seg(p,vec2(1.5,5.25),vec2(-5.2,5.25))); d=min(d,seg(p,vec2(9.,1.5),vec2(9.,-5.2))); d=min(d,seg(p,vec2(1.5,9.),vec2(-5.2,9.))); return d; }
      float beat(vec2 p){ float t=uTime*.9-length(p+3.)*.16; return .62+.38*pow(.5+.5*sin(t*2.2),3.); }`
    const HOT = `float s=seams(vW.xz)+(vn(vW.xz*6.)-.5)*.05; float k=beat(vW.xz);
      if(s<.1){ float crust=step(.34,vn(vW.xz*2.6+vec2(uTime*.12,0.))); o=mix(vec3(.10,.22,.32),mix(vec3(.9,2.1,2.9),vec3(3.6,3.9,4.),smoothstep(.09,.02,s)),crust)*k; }
      else if(s<.24) o=vec3(.012,.018,.026); else o+=vec3(.10,.24,.34)*k*.5*exp(-(s-.24)*2.2);`
    const FROSTED = `float fr=smoothstep(.5,.62,fbm(vW.xz*.42+vec2(2.,7.))+(vn(vW.xz*7.)-.5)*.16); c=mix(c,vec3(.34,.43,.48),fr*.8);`
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2).translate(0, -0.05, 0), toon({
      fragmentHead: SEAM,
      color: '#222d38', grime: 0.4,
      albedo: `vec2 q=vW.xz/1.875+.2; vec2 id=floor(q); vec2 f=abs(fract(q)-.5); c*=.75+.6*h21(id); if(max(f.x,f.y)>.47) c*=.35; else if(max(f.x,f.y)>.445) c*=1.7;
        vec2 rv=abs(f-.39); if(max(rv.x,rv.y)<.035) c*=2.1; ${FROSTED}`,
      after: `float ice=smoothstep(.62,.68,fbm(vW.xz*.35+11.)); o=mix(o,o*.6+mirror(vec2(0.))*.55+vec3(.01,.02,.03),ice); ${HOT}`,
    }))
    floor.receiveShadow = true
    scene.add(floor)

    const b = new Pile(7)
    const g = new Pile(8)
    // ---- iron walls with dead furnaces in them
    const walls = [(u, y, n) => v(u, y, -6.9 + n), (u, y, n) => v(-6.9 + n, y, u)]
    walls.forEach((to, side) => {
      const yaw = side ? Math.PI / 2 : 0
      const put = (kind, pile, u, y, n, w, h, d, color, rot = [0, 0, 0]) => { const p = to(u, y, n); pile.put(kind, p.x, p.y, p.z, w, h, d, color, [rot[0], yaw + rot[1], side ? -rot[2] : rot[2]]) }
      for (let k = 0; k < 13; k++) {
        const u = -4.4 + k * 1.5
        for (let y = 0; y < 7; y++) if (y < 5 || random() < 0.6) put('box', b, u, 0.5 + y * 0.98, (random() - 0.5) * 0.12, 1.45, 0.94, 0.8, random() < 0.5 ? IRON.wall : IRON.dark)
        if (k % 4 === 0) { put('box', b, u - 0.7, 3.1, 0.5, 0.5, 6.2, 0.6, IRON.worn); for (const y of [0.4, 2, 3.6, 5.2]) put('box', b, u - 0.7, y, 0.55, 0.74, 0.24, 0.72, IRON.edge) }
        if (k % 4 === 2) {
          // A furnace door, shut for good, with ice down its front.
          put('box', b, u, 1.7, 0.42, 2, 2.9, 0.4, IRON.black)
          for (const s of [-1, 1]) put('box', b, u + s * 1.02, 1.6, 0.6, 0.26, 3.2, 0.5, IRON.edge)
          put('box', b, u, 3.3, 0.6, 2.4, 0.34, 0.6, IRON.edge)
          for (let i = 0; i < 5; i++) put('box', b, u - 0.72 + i * 0.36, 1.35, 0.68, 0.14, 1.9, 0.14, IRON.worn)
          for (let i = 0; i < 7; i++) { const l = 0.4 + random() * 1.1; put('spike', b, u - 0.95 + i * 0.32, 3.15 - l / 2, 0.86, 0.2, l, 0.2, '#c3dfe8', [Math.PI, 0, 0]) }
          for (const s of [-0.36, 0, 0.36]) put('box', g, u + s, 0.62, 0.66, 0.1, 0.3, 0.06, '#8fdcff')
        }
      }
      // Cold pipes above.
      for (const [y, r] of [[4.7, 0.34], [5.6, 0.24]]) b.tube([to(-3, y, 0.8), to(6, y, 0.8), to(15, y, 0.8)], r, r, IRON.worn, 'cyl', 1)
      for (let u = -1; u < 14; u += 1.1) { const l = 0.4 + random() * 1.2; const p = to(u + random(), 4.4 - l / 2, 0.8); b.spike(p.x, p.y, p.z, 0.18, l, 0.18, '#c3dfe8', [Math.PI, 0, 0]) }
    })
    // ---- the hound: jaws open on the channel that leads out of it
    const beast = [-4.5, 0, -4.5, Math.PI / 4, 0, 0, 1.12]
    b.at(...beast)
    b.box(0, 2.6, -1.9, 4.6, 5.2, 1.6, IRON.dark)
    // Skull, brow and muzzle.
    b.box(0, 3.75, -0.5, 3.1, 1.5, 1.9, IRON.wall, [0.1, 0, 0]).box(0, 4.5, -0.6, 2.2, 0.5, 1.7, IRON.worn, [0.1, 0, 0])
    b.box(0, 3.5, 0.9, 1.9, 1, 1.5, IRON.worn, [0.16, 0, 0]).box(0, 3.25, 2.05, 1.6, 0.86, 1.3, IRON.wall, [0.16, 0, 0]).box(0, 3.92, 1.5, 0.6, 0.26, 2.6, IRON.edge, [0.2, 0, 0]).box(0, 3.4, 2.76, 0.9, 0.5, 0.4, IRON.black, [0.16, 0, 0])
    // The lower jaw is the lip the iron ran over.
    b.box(0, 0.35, 0.8, 1.9, 0.7, 3, IRON.wall)
    for (const s of [-1, 1]) {
      b.box(s * 1.18, 0.6, 0.7, 0.5, 1.15, 3, IRON.worn, [0, -s * 0.08, 0])
      b.box(s * 1.72, 2.1, -0.5, 0.75, 3.2, 1.5, IRON.wall, [0.1, 0, s * 0.08]).box(s * 2, 2.5, -0.1, 0.3, 1.9, 1.2, IRON.edge, [0.1, 0, s * 0.12])
      b.box(s * 1.05, 4.08, 0.5, 1.15, 0.36, 0.8, IRON.edge, [0.1, s * 0.3, -s * 0.36])
      b.box(s * 1.12, 3.7, 0.5, 0.72, 0.42, 0.3, IRON.black, [0, s * 0.35, -s * 0.2])
      g.at(...beast).box(s * 1.14, 3.7, 0.66, 0.42, 0.15, 0.1, '#d9f6ff', [0, s * 0.35, -s * 0.25], 0)
      // Ears are its chimneys.
      b.box(s * 1.35, 5.3, -0.9, 0.95, 1.7, 0.6, IRON.worn, [-0.2, 0, -s * 0.2]).spike(s * 1.6, 6.6, -1.1, 1, 1.7, 0.7, IRON.edge, [-0.2, 0, -s * 0.2])
      // Teeth, above and below, all of them iron and ice.
      b.spike(s * 0.68, 2.35, 2.42, 0.4, 1.3, 0.4, FROST, [Math.PI, 0, 0]).spike(s * 0.98, 1.6, 2.1, 0.4, 1.1, 0.4, FROST)
      for (let i = 0; i < 4; i++) b.spike(s * 0.84, 2.72, 1.75 - i * 0.44, 0.3, 0.7, 0.3, IRON.edge, [Math.PI, 0, 0]).spike(s * 1.1, 1.42, 1.5 - i * 0.44, 0.3, 0.6, 0.3, IRON.edge)
      b.spike(s * 0.3, 2.68, 2.62, 0.24, 0.6, 0.24, FROST, [Math.PI, 0, 0])
    }
    b.box(0, 1.9, -0.95, 2.4, 2.6, 0.3, '#070b10')
    // What is left of the fire, far down its throat.
    g.at(...beast)
    for (let i = 0; i < 16; i++) g.box((random() - 0.5) * 1.7, 0.85 + random() * 0.5, -0.6 + random() * 1.6, 0.34, 0.2, 0.34, random() < 0.4 ? '#ffffff' : '#9fe2ff', [random(), random() * 3, 0])
    g.box(0, 0.74, 1.1, 0.34, 0.06, 2.6, '#ffffff', [0, 0, 0], 0).box(0, 0.4, 2.36, 0.3, 0.7, 0.1, '#ffffff', [0, 0, 0], 0).at()
    b.at()
    // ---- moulds the channels feed, a ladle on its chain, and drifts of frost
    for (const [x, z] of [[5.25, -4.9], [9, -4.9], [-4.9, 5.25], [-4.9, 9]]) for (const [a, c, w, d] of [[-0.75, 0, 0.3, 1.8], [0.75, 0, 0.3, 1.8], [0, -0.75, 1.8, 0.3]]) b.box(x + (x > 0 ? a : c), 0.22, z + (x > 0 ? c : a), x > 0 ? w : d, 0.5, x > 0 ? d : w, IRON.edge)
    b.at(3.2, 0, -5, 0.3, 0, 0.09)
    b.cyl(0, 2.2, 0, 1.7, 1.2, 1.7, IRON.worn).cyl(0, 2.8, 0, 1.95, 0.24, 1.95, IRON.edge).cyl(0, 1.5, 0, 1.2, 0.4, 1.2, IRON.wall)
    for (let y = 3; y < 9; y += 0.42) b.box(0, y, 0, 0.3, 0.34, 0.1, IRON.edge, [0, y * 3.7, 0])
    for (let i = 0; i < 7; i++) b.spike(-0.7 + i * 0.23, 1.1 - (i % 3) * 0.16, 0.75, 0.16, 0.8 + (i % 3) * 0.3, 0.16, '#c3dfe8', [Math.PI, 0, 0])
    b.at()
    const drift = (x, z, s) => { for (let i = 0; i < 7; i++) b.put('rock', x + (random() - 0.5) * s * 2, 0.06, z + (random() - 0.5) * s * 2, s * (0.6 + random()), s * 0.5, s * (0.6 + random()), FROST, [0, random() * 3, 0]) }
    for (const [x, z, s] of [[-6, 1.6, 0.7], [-6, 6.9, 0.8], [1.1, -6, 0.6], [7.2, -6, 0.8], [-2.6, 7.4, 0.35], [11, -5.6, 0.8]]) drift(x, z, s)
    // An anvil block the size of a cart.
    for (const [x, z] of [[-2.2, 7.3], [7.4, -1.7]]) b.box(x, 0.25, z, 1.7, 0.6, 1.7, IRON.dark).box(x, 0.75, z, 1, 0.5, 1, IRON.wall).box(x, 1.14, z, 2, 0.4, 1.1, IRON.edge, [0, 0.3, 0])
    b.into(scene, toon({ grime: 0.4, albedo: 'float fr=step(.6,vn(vW.xz*1.6+vW.y*.8)+(vn(vW.xz*9.+vW.y*9.)-.5)*.2); c=mix(c,vec3(.36,.45,.50),fr*.5);' }))
    g.into(scene, glowing(2.4), false)

    steam(scene, [[-1.9, 2.6, -1.9, 3.4, 5, -0.2], [-2.2, 3, -2.7, 2.8, 4.6, 0.25], [5.25, 0.3, -4.6, 2, 3.6, 0.1], [-4.6, 0.3, 5.25, 2, 3.6, 0.1], [9, 0.3, -4.4, 2, 3.4, 0], [2.4, 0, 2.2, 1.6, 2.2, 0.1], [-5.3, 6.4, -6.6, 3, 4, 0.2]], '#8fcdf0', 0.3)
    lamp(scene, '#a8e6ff', 46, -2.6, 1.5, -2.6, 12)
    lamp(scene, '#8fdcff', 15, 5.2, 0.8, -1.8, 8)
    lamp(scene, '#8fdcff', 15, -1.8, 0.8, 5.2, 8)
    return { unmirrored: [floor], tick() {} }
  },
}
