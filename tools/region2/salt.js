// B. The Salt Cathedral. The nave is the ribs of something enormous that was hunted down here, and salt has kept it.
import * as THREE from 'three'
import { rng } from '../../src/render/view'
import { additive, curve, glowing, lamp, Pile, shafts, sun, toon, v } from './shapes'
import { box, cyl, part } from '../../src/render/parts'

const PALETTE = `0a121c 13202e 1f3244 30495d 48667a 6a8898 91aab4 b6c8cc d3dedb e9eee6 fbfcf4 0b2c3d 0f4a62 157490 25a3bf 5cd2e0 a8f0f2 e2fdff
  2b2a2c 47443f 6b6559 918875 b5aa91 d0c6ac e4dcc4 f3eeda`.trim().split(/\s+/)
const SALT = { deep: '#6f8794', wall: '#a9b8ba', stone: '#c2cbc6', pale: '#dfe2d6', bone: '#d8cfb4', old: '#a89c80' }
const IRON = '#26303a'

/** What the salt has grown on them. */
const crystals = {
  stand(g, { pale, hot }) {
    for (const [x, z, h, r, t] of [[0, 0, 0.62, 0.1, 0.1], [0.12, 0.05, 0.36, 0.08, -0.45], [-0.12, 0.02, 0.42, 0.08, 0.5], [0.02, 0.12, 0.28, 0.07, 0.1]]) part(g, new THREE.ConeGeometry(r, h, 4).translate(0, h / 2, 0), h > 0.6 ? hot : pale, x, 0, z, [0, 0, t])
  },
  hang(g, { pale }) { for (const [x, l] of [[-0.12, 0.4], [0.02, 0.62], [0.13, 0.34]]) part(g, new THREE.ConeGeometry(0.07, l, 4).translate(0, l / 2, 0), pale, x, 0, 0, [Math.PI, 0, x]) },
}
void box, void cyl

export const salt = {
  look: { palette: PALETTE, sky: '#2b5468', exposure: 1.18, bloom: 0.6, dither: 0.028, vignette: 0.42, rays: { color: '#a8e6f0', strength: 0.16 }, rim: '#ffe9c4' },
  foe: { color: '#3d5470', glow: '#36e0f4', outfit: crystals },
  motes: { color: '#f4fbf4', rise: -0.12 },
  dust: '#c9cfc4',
  mirrorY: 0,
  build(scene) {
    const random = rng(52)
    scene.add(new THREE.HemisphereLight('#a4d4e4', '#5d6a70', 1.05))
    sun(scene, '#eefaf4', 1.75, [-0.62, 0.8, -0.34])

    // A crust of salt that has dried and cracked into plates, with brine in the lowest parts.
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2).translate(0, -0.05, 0), toon({
      fragmentHead: `vec3 cells(vec2 p){ vec2 n=floor(p),f=fract(p); float a=9.,b=9.; vec2 id=vec2(0.);
          for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j),q=n+g; vec2 o=vec2(h21(q),h21(q+31.7)); float d=length(g+o-f); if(d<a){b=a;a=d;id=q;} else if(d<b) b=d; }
          return vec3(b-a,h21(id+3.),0.); } float low(vec2 p){ return fbm(p*.2+vec2(3.1,9.4)); }`,
      albedo: `vec3 k=cells(vW.xz*.62); float l=low(vW.xz); c=mix(vec3(.40,.46,.46),vec3(.60,.61,.54),k.y*.7+.3*vn(vW.xz*.8)); if(k.x<.055) c=vec3(.74,.77,.70); else if(k.x<.09) c*=.72;
        if(l<.4) c=vec3(.13,.29,.34);`,
      after: `float l=low(vW.xz); if(l<.4){ vec2 wob=(vec2(vn(vW.xz*3.+uTime*.4),vn(vW.zx*3.-uTime*.3))-.5)*.012; o=o*.55+mirror(wob)*.6; } else if(l<.415) o+=vec3(.3,.33,.3);`,
    }))
    floor.receiveShadow = true
    scene.add(floor)

    const b = new Pile(7)
    const g = new Pile(8)
    const pipe = new Pile(10)
    // ---- two walls that meet behind the skull. A rib stands between every two windows.
    const walls = [(u, y, n) => v(u, y, -7.4 + n), (u, y, n) => v(-7.4 + n, y, u)]
    walls.forEach((to, side) => {
      const yaw = side ? Math.PI / 2 : 0
      const put = (pile, u, y, n, w, h, d, color, lean = 0) => { const p = to(u, y, n); pile.box(p.x, p.y, p.z, w, h, d, color, [0, yaw, side ? -lean : lean]) }
      for (let k = 0; k < 6; k++) {
        const u = -2.6 + k * 3.3
        const [w, h] = [1.5, 5.4 - (k % 2) * 0.5]
        // The window, light first and then its stone.
        for (let y = 0; y < 9; y++) for (const s of [-1, 0, 1]) {
          const high = 1.5 + y * 0.5
          if (high > h - 0.2 - Math.abs(s) * 0.7 || random() < 0.05) continue
          put(g, u + s * 0.46, high, 0.02, 0.4, 0.44, 0.08, ['#7fe9f4', '#4fd0e6', '#b9f8fb', '#3bbcd8'][Math.floor(random() * 4)])
        }
        for (const s of [-1, 1]) {
          put(b, u + s * (w / 2 + 0.16), (h - 0.6) / 2, 0.14, 0.32, h - 0.6, 0.5, SALT.pale)
          put(b, u + s * 0.5, h - 0.15, 0.14, 0.3, 1.5, 0.5, SALT.pale, s * 0.72)
        }
        put(b, u, 1.12, 0.2, 2.1, 0.26, 0.7, SALT.pale)
        put(b, u, 0.5, 0, 1.9, 1, 0.5, SALT.wall)
        for (let y = 0; y < 8; y++) for (const s of [-1, 1]) put(b, u + s * 1.4, 0.45 + y * 0.86, -0.1 + (random() - 0.5) * 0.16, 0.92, 0.84, 0.9, random() < 0.5 ? SALT.wall : SALT.stone)
        put(b, u, h + 1.1, -0.1, 2, 1.2, 0.9, SALT.wall)
        // The rib, out of the floor and over.
        const r = u + 1.65
        const long = k > 3 ? 0.62 : 1
        const pts = [to(r, -0.3, 0.55), to(r, 1.6, 0.35), to(r, 3.6, 0.6), to(r, 5.4 * long + (1 - long) * 3.8, 1.5 * long + 0.3), to(r, 6.7 * long + (1 - long) * 4, 3.1 * long + 0.2)]
        if (r > -3.4) b.tube(curve(pts, 9), 0.46, 0.2, SALT.bone, 'cyl', 1.15)
        const foot = to(r, 0.2, 0.62)
        for (let i = 0; i < 5; i++) b.put('rock', foot.x + (random() - 0.5) * 1.1, 0.12 + random() * 0.15, foot.z + (random() - 0.5) * 1.1, 0.5 + random() * 0.6, 0.4 + random() * 0.4, 0.5 + random() * 0.6, SALT.pale, [random(), random() * 3, 0])
      }
    })
    // ---- organ pipes stand in the corner like a crown
    pipe.at(-6.5, 0, -6.5, Math.PI / 4)
    for (let i = -7; i <= 7; i++) {
      const a = Math.abs(i)
      const h = 8.8 - a * 0.62
      const [x, z] = [i * 0.5, 0.55 - a * a * 0.018]
      pipe.cyl(x, h / 2, z, 0.44, h, 0.44, a % 2 ? '#9fb6bd' : '#c9d6d4').cyl(x, 0.9 + (a % 3) * 0.2, z, 0.52, 0.14, 0.52, '#6e8893')
      pipe.box(x, 2.6 + a * 0.1, z + 0.2, 0.26, 0.34, 0.1, '#16303d')
      g.at(-6.5, 0, -6.5, Math.PI / 4).box(x, 2.5 + a * 0.1, z + 0.24, 0.2, 0.1, 0.06, '#8ff2fa', [0, 0, 0], 0).at()
    }
    // ---- the skull, jaws down on the floor, looking down the nave
    const beast = [-4.35, 0, -4.35, Math.PI / 4, 0.04, 0, 1.06]
    b.at(...beast)
    b.box(0, 2.25, -1.1, 3.1, 1.7, 1.9, SALT.bone).box(0, 3.2, -1, 2.3, 0.5, 1.8, SALT.pale).box(0, 3.45, -1.4, 0.5, 0.5, 2, SALT.bone)
    for (let i = 0; i < 5; i++) b.box(0, 2 - i * 0.2, 0.15 + i * 0.62, 2.35 - i * 0.24, 1.1 - i * 0.07, 0.68, i % 2 ? SALT.bone : '#cbc19f', [0.2, 0, 0])
    b.box(0, 2.62, 0.7, 0.66, 0.26, 2, SALT.pale, [0.24, 0, 0]).box(0, 1.42, 3.05, 1.36, 0.72, 0.5, SALT.pale, [0.2, 0, 0])
    for (const s of [-1, 1]) {
      b.box(s * 0.32, 1.62, 3.2, 0.32, 0.36, 0.36, '#121a22', [0.2, 0, s * 0.3])
      // Eyes of nothing, under heavy brows.
      b.box(s * 1.02, 2.4, -0.05, 0.86, 0.72, 0.36, '#0e161e', [0, s * 0.42, s * 0.2]).box(s * 1.06, 2.92, 0.02, 1.15, 0.3, 0.66, SALT.pale, [0.1, s * 0.42, -s * 0.28])
      b.box(s * 1.6, 1.7, -0.5, 0.5, 0.36, 1.9, SALT.old, [0.1, s * 0.12, 0])
      // The fangs, and the teeth behind them.
      b.at(...beast)
      b.tube(curve([v(s * 0.62, 1.1, 3.05), v(s * 0.72, 0.5, 3.35), v(s * 0.62, -0.15, 3.3)], 4), 0.2, 0.07, '#efe8d2')
      for (let i = 0; i < 5; i++) b.spike(s * (0.82 + i * 0.09), 0.92 + i * 0.05, 2.45 - i * 0.48, 0.22, 0.6, 0.22, '#efe8d2', [Math.PI, 0, 0])
      b.box(s * 1.05, 0.26, 1.2, 0.36, 0.5, 3.5, SALT.old, [0.03, -s * 0.13, 0])
      for (let i = 0; i < 4; i++) b.spike(s * (0.9 + i * 0.07), 0.62, 2.5 - i * 0.6, 0.2, 0.46, 0.2, '#efe8d2')
      // Horns that sweep back along the walls.
      b.tube(curve([v(s * 1.2, 3, -1.2), v(s * 2.6, 3.7, -1.5), v(s * 3.7, 3.3, -0.7), v(s * 4.3, 2.4, 0.4)], 8), 0.42, 0.1, SALT.old, 'cyl', 1.2)
    }
    b.box(0, 0.2, 2.75, 1.6, 0.4, 0.5, SALT.old)
    // The spears that brought it down.
    for (const [x, y, z, rx, rz] of [[0.75, 3.3, -0.6, -0.55, -0.5], [-0.5, 3.1, 0.2, -0.75, 0.36], [1.5, 2.4, -1.2, -0.3, -0.95]]) {
      b.at(...beast)
      const dir = v(Math.sin(-rz) * 1, 1, -Math.sin(rx) * 0.9).normalize()
      const p = v(x, y, z)
      b.tube([p.clone().addScaledVector(dir, -0.4), p.clone().addScaledVector(dir, 3)], 0.075, 0.075, IRON)
      const top = p.clone().addScaledVector(dir, 2.2)
      b.box(top.x, top.y, top.z, 0.34, 0.12, 0.34, '#7e5a3a').box(top.x + 0.12, top.y - 0.5, top.z + 0.16, 0.2, 0.9, 0.05, '#8a6442', [0, 0.6, 0.15])
    }
    b.at()
    // ---- its spine, sunk in the salt down the middle, and drifts
    for (let i = 0; i < 6; i++) { const t = 2.6 + i * 1.5; const [x, z] = [t + 5.6 + Math.sin(i) * 0.3, t - 7.6]; if (z < 9 && i > 0) b.box(x, 0.1, z, 0.9, 0.4, 0.66, SALT.old, [0.1, Math.PI / 4 + i * 0.1, 0.1]).box(x, 0.32, z, 0.24, 0.5, 0.5, SALT.bone, [0.1, Math.PI / 4 + i * 0.1, 0.1]) }
    const crystal = (x, z, s) => { for (let i = 0; i < 6; i++) { const a = random() * 6.3; const h = s * (0.6 + random() * 1.1); b.spike(x + Math.sin(a) * s * 0.4, h * 0.42, z + Math.cos(a) * s * 0.4, s * 0.42, h, s * 0.42, i % 2 ? '#eef0e6' : '#bfe0e4', [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5]) } }
    for (const [x, z, s] of [[-5.9, 2.2, 0.9], [-6.1, 5.4, 1.2], [3.6, -6, 1], [7.6, -6, 1.2], [-5.8, 9, 0.9], [11, -5.6, 1]]) crystal(x, z, s)
    // Broken blocks, half drowned.
    for (const [x, z] of [[-3.6, 6.8], [7.8, -1.7]]) { b.box(x, 0.35, z, 1.9, 0.8, 1.9, SALT.stone, [0.04, 0.06, 0.05]); b.box(x, 0.85, z, 1.4, 0.4, 1.4, SALT.pale, [0.04, 0.3, 0.05]); crystal(x + 0.9, z + 0.9, 0.55) }
    const SALTED = 'c=mix(c,vec3(.80,.82,.76),step(.62,vn(vW.xz*2.2+vW.y*1.6))*.45); if(vW.y<.45&&vn(vW.xz*3.)>.4) c=mix(c,vec3(.82,.83,.76),.6);'
    b.into(scene, toon({ grime: 0.3, albedo: SALTED }))
    pipe.into(scene, toon({ grime: 0.25 }))
    g.into(scene, glowing(1.5), false)

    // ---- light through the windows, lying in long panes on the floor
    const pane = additive('uniform vec3 c; void main(){ float bar=step(.06,abs(fract(vUv.x*3.)-.5)*2.-0.)*step(.05,fract(vUv.y*7.)); bar=(fract(vUv.x*3.)>.1?1.:0.)*(fract(vUv.y*6.)>.12?1.:0.); gl_FragColor=vec4(c*bar,(1.-vUv.y)*.8+.12); }', { c: { value: new THREE.Color('#79e4ee').multiplyScalar(0.34) } })
    for (let k = 1; k < 6; k++) {
      const u = -2.6 + k * 3.3
      const m = new THREE.BufferGeometry()
      // Slanted the way the sun comes.
      const quad = [[u - 0.7, -5.9], [u + 0.7, -5.9], [u + 3.9, 0.2], [u + 2.5, 0.2]]
      m.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((i) => [quad[i][0], 0.09, quad[i][1]]), 3))
      m.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2))
      m.computeVertexNormals()
      if (k < 5) scene.add(new THREE.Mesh(m, pane))
    }
    shafts(scene, [[2.8, -2.8, 1.5, 11, -0.42, 0.8], [6, -2.8, 1.5, 11, -0.42, 0.8], [-0.8, -2.4, 1.3, 11, -0.42, 0.6], [-3.6, 3.4, 1.4, 10, -0.42, 0.4]], '#c8f6f8', 0.11)
    lamp(scene, '#7fe8f4', 16, -4.9, 2.6, 3, 9)
    lamp(scene, '#7fe8f4', 16, 4, 2.6, -4.9, 9)
    return { unmirrored: [floor], tick() {} }
  },
}
