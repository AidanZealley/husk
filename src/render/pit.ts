import * as THREE from 'three'
import type { Grade } from '../sim/dungeon'
import type { Run } from '../sim/run'
import { HOLD } from '../sim/step'
import { additive, neon, toon } from './materials'

/** How each grade is told apart from afar: how many stones stand behind the slab, how tall, and how high its light reaches. The Crypt's lamps are lit from here too. */
const LOOKS: Record<Grade, { light: string; stones: number; tall: number; beam: number }> = {
  low: { light: '#4fc9ea', stones: 1, tall: 1.5, beam: 1.6 },
  middle: { light: '#a45cf0', stones: 2, tall: 2.3, beam: 3.4 },
  high: { light: '#ffe9a8', stones: 3, tall: 3.3, beam: 7 },
}
/** Half the width of the slab. */
const WIDE = 1.35
/** Where each stone stands, on blocks of wall that are part of the plan: behind the slab, then to its left and right on the screen. */
const SPOTS = [[-1.5, -1.5], [-1.5, 1.5], [1.5, -1.5]] as const
const [M, C] = [new THREE.Matrix4(), new THREE.Color()]

/** Where a lantern sits, counted from the middle of its block. */
type Lantern = { x: number; y: number; z: number; size: number }

/** What light an entrance gives, or null when there is none or it is spent. */
export const lightOf = ({ pit }: Run) => (pit?.now.kind === 'open' ? { color: LOOKS[pit.grade].light, stones: LOOKS[pit.grade].stones } : null)

/** The way down into a dungeon: a slab in the floor with light coming up round its edges. Spent, it is only stone. */
export class PitMark {
  /** The pipeline hides and shows this whole, for its mirrored picture. What it holds is shown or not by `draw`. */
  readonly group = new THREE.Group()
  private stones: THREE.InstancedMesh<THREE.BoxGeometry, THREE.Material>
  private tips: THREE.InstancedMesh<THREE.BoxGeometry, THREE.Material>
  private slab: THREE.Mesh<THREE.BoxGeometry, THREE.Material>
  private seams: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private beam: THREE.Mesh<THREE.BoxGeometry, THREE.ShaderMaterial>

  /** A world whose scenery already has the slab and its posts says where on them the lanterns go. Then only the light is drawn here. */
  constructor(scene: THREE.Scene, private built?: Lantern) {
    const box = () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
    const uniforms = { c: { value: new THREE.Color() }, rings: { value: 1 }, held: { value: 0 } }
    this.stones = new THREE.InstancedMesh(box(), toon({ color: '#6c6c78' }), SPOTS.length)
    this.tips = new THREE.InstancedMesh(box(), neon('#ffffff', 1), SPOTS.length)
    this.tips.setColorAt(0, C.set('#ffffff'))
    this.slab = new THREE.Mesh(box(), toon({ color: '#3c3c46' }))
    // One square of light for each grade, one inside the other. Holding to go down fills the slab from the edge.
    this.seams = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), additive(`uniform vec3 c; uniform float rings,held; void main(){
      float r=max(abs(vP.x),abs(vP.z)), a=0.;
      for(int i=0;i<3;i++) if(float(i)<rings) a=max(a,step(abs(r-.93+float(i)*.24),.045));
      a=max(a*(.8+.2*sin(uTime*2.2)), .22*smoothstep(.2,1.,r)); a=max(a,.85*step(1.-held,r));
      gl_FragColor=vec4(c*1.5,a); }`, uniforms))
    // Light that fades as it rises. Only its far side is drawn, so it stands behind whoever is on the slab.
    this.beam = new THREE.Mesh(box(), additive(`uniform vec3 c; uniform float held; void main(){ if(vP.y>.995||vP.y<.005) discard;
      float y=1.-vP.y; gl_FragColor=vec4(c*1.5, y*y*y*(.2+.04*sin(uTime*1.7+vP.y*9.)+.4*held)); }`, uniforms))
    this.beam.material.side = THREE.BackSide
    this.slab.receiveShadow = this.stones.castShadow = this.stones.receiveShadow = true
    this.group.add(this.stones, this.tips, this.slab, this.seams, this.beam)
    for (const p of this.group.children) p.frustumCulled = p.matrixAutoUpdate = false
    scene.add(this.group)
  }

  draw({ area, pit }: Run, seen: boolean) {
    const at = seen && pit ? area.pit : undefined
    for (const p of this.group.children) p.visible = !!at && !(this.built && (p === this.stones || p === this.slab))
    if (!at || !pit) return
    const { light, stones, tall, beam } = LOOKS[pit.grade]
    const { now } = pit
    const lit = now.kind === 'open'
    this.stones.count = this.tips.count = stones
    SPOTS.slice(0, stones).forEach(([x, z], i) => {
      const h = i ? tall * 0.8 : tall
      this.stones.setMatrixAt(i, M.makeScale(0.5, h, 0.5).setPosition(at.x + x, 0, at.z + z))
      const { built } = this
      this.tips.setMatrixAt(i, built ? M.makeScale(built.size, built.size, built.size).setPosition(at.x + x + built.x, built.y, at.z + z + built.z)
        : M.makeScale(0.54, 0.3, 0.54).setPosition(at.x + x, h * 0.72, at.z + z))
      this.tips.setColorAt(i, lit ? C.set(light).multiplyScalar(1.7) : C.set('#24242a'))
    })
    for (const m of [this.stones, this.tips]) m.instanceMatrix.needsUpdate = true
    this.tips.instanceColor!.needsUpdate = true
    this.slab.matrix.makeScale(WIDE * 2, 0.1, WIDE * 2).setPosition(at.x, 0, at.z)
    this.seams.matrix.makeScale(WIDE, 1, WIDE).setPosition(at.x, 0.13, at.z)
    this.beam.matrix.makeScale(WIDE * 1.08, beam, WIDE * 1.08).setPosition(at.x, 0.1, at.z)
    this.seams.visible = this.beam.visible = lit
    const { c, rings, held } = this.seams.material.uniforms
    c.value.set(light)
    rings.value = stones
    held.value = lit ? now.held / HOLD : 0
  }
}
