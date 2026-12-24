import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { AIR } from '../sim/finds'
import type { Vec } from '../sim/math'
import type { Run } from '../sim/run'
import { cellOf, SHEET } from './icons'
import { additive } from './materials'
import { F, R, U } from './view'

/** The one colour of anything to pick up. It is in every world's palette, and belongs to no enemy and no warning. */
export const FOUND = '#a6e22e'
const MOST = 24
const [SIZE, TALL, WIDE] = [1.15, 4.2, 0.7]
/** Turns a flat picture to face the camera, which never turns. */
const FACING = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(R, U, F.clone().negate()))
const [M, P, ONE, C] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3(1, 1, 1), new THREE.Color()]
/** How much larger a dungeon's prize is shown, and how much smaller ore, which every camp has. */
const [GRAND, SMALL] = [new THREE.Vector3(1.8, 1.8, 1.8), new THREE.Vector3(0.7, 0.7, 0.7)]
const map = new THREE.TextureLoader().load(SHEET.url)
map.colorSpace = THREE.SRGBColorSpace
map.magFilter = map.minFilter = THREE.NearestFilter
map.generateMipmaps = false

/**
 * What lies on the floor to be picked up: its picture over a ring, under a shaft of light. The light is
 * near white in the middle, because in the Wilds green alone is lost. Two pools, made with the stage, so that a
 * drop never makes a shader. The picture is marked as the hero is, for the same dark outline, lit edge and true colours.
 */
export class Finds {
  private pictures: THREE.InstancedMesh
  private light: THREE.InstancedMesh

  constructor(scene: THREE.Scene) {
    const picture = new THREE.ShaderMaterial({
      uniforms: { map: { value: map }, grid: { value: new THREE.Vector2(SHEET.columns, SHEET.rows) } },
      vertexShader: `uniform vec2 grid; varying vec2 vUv; void main(){
        vUv=vec2(instanceColor.x+uv.x, grid.y-1.-instanceColor.y+uv.y)/grid;
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }`,
      fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main(){ vec4 t=texture2D(map,vUv); if(t.a<.5) discard; gl_FragColor=vec4(t.rgb*1.9,2.); }',
    })
    // Standing up along the camera's own up, so it is a shaft and not a wall. Where `vP.y` is 0 it is the ring on the floor.
    const shaft = new THREE.PlaneGeometry(WIDE, TALL).translate(0, TALL / 2 + 0.01, 0).applyMatrix4(new THREE.Matrix4().makeBasis(R, new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 1).normalize()))
    const glow = additive(`void main(){ vec3 c=vec3(${new THREE.Color(FOUND).toArray().map((v) => v.toFixed(3)).join()});
      if(vP.y>.005){ float x=1.-abs(vUv.x*2.-1.), y=vP.y/${TALL.toFixed(1)}; gl_FragColor=vec4(mix(c*2.4,vec3(2.6,2.8,2.),smoothstep(.55,.9,x)), vI.x*x*(1.-y)*(1.-y)); return; }
      float r=length(vP.xz); float ring=step(abs(r-.74-.05*sin(uTime*4.)),.055); gl_FragColor=vec4(mix(c*2.6,vec3(2.6,2.8,2.),ring*.2), vI.x*(ring*.95+.3*smoothstep(.75,0.,r))); }`)
    const pool = (g: THREE.BufferGeometry, m: THREE.Material) => {
      const mesh = new THREE.InstancedMesh(g, m, MOST)
      mesh.setColorAt(0, C.setRGB(0, 0, 0))
      mesh.frustumCulled = false
      scene.add(mesh)
      return mesh
    }
    this.pictures = pool(new THREE.PlaneGeometry(SIZE, SIZE), picture)
    this.light = pool(mergeGeometries([new THREE.CircleGeometry(0.9, 24).rotateX(-Math.PI / 2), shaft]), glow)
  }

  draw(run: Run, time: number, shows: (p: Vec) => boolean) {
    let n = 0
    run.finds.forEach(({ now, item, prize }, i) => {
      if (now.kind !== 'lying' || n === MOST || !shows(now)) return
      const up = Math.max(0, Math.min(1, now.t / AIR))
      // Thrown up and over once, then it hangs there, turning a little from side to side so that it is not taken for scenery.
      const y = 0.95 + Math.sin(up * Math.PI) * 1.5 - (1 - up) * 0.4 + (up === 1 ? Math.sin(time * 3 + i) * 0.08 : 0)
      const [x, row] = cellOf(item)
      const ore = item === 'ore' && !prize
      this.pictures.setMatrixAt(n, M.compose(P.set(now.x, prize ? y + 0.5 : y, now.z), FACING, prize ? GRAND : ore ? SMALL : ONE))
      this.pictures.setColorAt(n, C.setRGB(x, row, 0))
      this.light.setMatrixAt(n, prize ? M.makeScale(2, 2.4, 2).setPosition(now.x, 0.14, now.z) : ore ? M.makeScale(0.6, 0.3, 0.6).setPosition(now.x, 0.14, now.z) : M.makeTranslation(now.x, 0.14, now.z))
      this.light.setColorAt(n++, C.setRGB(up ** 3, 0, 0))
    })
    for (const m of [this.pictures, this.light]) {
      m.count = n
      m.visible = n > 0
      m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = m.visible
    }
  }
}
