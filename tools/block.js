// Runs in the page. Draws a set with the game's own mesh and material, on a plain backdrop and without pixels.
import * as THREE from 'three'
import { HeroView } from '../src/render/hero'
import { worn } from '../src/render/frame'
import { entry, outfit } from '../src/render/gear'

/** How each class of arms fits its frame: the middle of it, along its length, in metres. */
const MIDDLE = { blade: 0.8, hammer: 0.5, polearm: 0.95, sidearm: 0.15, rifle: 0.33, launcher: 0.18, catalyst: 0 }

window.block = (id, neighbours, frame) => {
  worn.frame = frame
  const canvas = Object.assign(document.createElement('canvas'), { width: 2400, height: 2560 })
  const g = canvas.getContext('2d')
  g.fillStyle = '#141820'
  g.fillRect(0, 0, canvas.width, canvas.height)
  const label = (text, x, y) => { g.fillStyle = '#e4c588'; g.font = '22px monospace'; g.fillText(text.toUpperCase(), x, y) }
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#1c222c')
  const key = new THREE.DirectionalLight(0xffffff, 2.3)
  key.position.set(-3, 4, 2)
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb3caff, 1.6), key)
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 16)
  /** Draws `tall` metres of the scene, as seen from an angle round `at`. */
  const shoot = (x, y, w, h, tall, angle, at, rise = 0) => {
    renderer.setSize(w * 2, h * 2)
    Object.assign(camera, { top: tall / 2, bottom: -tall / 2, left: (-tall * w) / h / 2, right: (tall * w) / h / 2 })
    camera.updateProjectionMatrix()
    camera.position.set(at.x + Math.sin(angle) * 6, at.y + rise, at.z + Math.cos(angle) * 6)
    camera.lookAt(at)
    renderer.render(scene, camera)
    g.drawImage(renderer.domElement, x, y, w, h)
  }
  const stand = (id, then) => {
    const { look, loadout } = outfit(id)
    const knight = new HeroView(scene)
    knight.wear(look, loadout)
    for (let i = 0; i < 240; i++) knight.pose({ x: 0, z: 0, vx: 0, vz: 0, facing: 0, loadout, safe: 0, action: { kind: 'free' } }, i / 120, 1 / 120, 2.7)
    then(knight, loadout)
    scene.remove(knight.figure, knight.root, knight.outline)
    for (const { mesh } of knight.ghosts) scene.remove(mesh)
  }
  const middle = new THREE.Vector3(0, 1.2, 0)
  stand(id, (knight, loadout) => {
    const views = [['Front', 0], ['Three-quarter', 0.7], ['Side', Math.PI / 2], ['Back', Math.PI]]
    views.forEach(([name, a], i) => { shoot(i * 600 + 2, 40, 596, 900, 2.75, a, middle, 0.25); label(name, i * 600 + 14, 28) })
    const { figure, joints } = knight
    const index = figure.geometry.attributes.skinIndex
    knight.outline.visible = false
    ;[[joints.hand, loadout.weapon, entry(id).weaponName], [joints.gun, loadout.offhand, entry(id).offhandName]].forEach(([joint, arm, name], i) => {
      const bone = figure.skeleton.bones.indexOf(joint)
      const own = Array.from({ length: index.count }, (_, k) => k).filter((k) => index.getX(k) === bone)
      figure.geometry.setDrawRange(own[0], own.length)
      joint.position.set(0, 0, 0)
      joint.rotation.set(0, Math.PI / 2, 0)
      shoot(i * 1200 + 2, 990, 1196, 440, i ? 0.72 : 0.96, 0, new THREE.Vector3(MIDDLE[arm] * 1.16, 0, 0), 0.9)
      label(`${name ?? ''}   /   ${arm}`, i * 1200 + 14, 976)
    })
  })
  const line = [neighbours[0], id, neighbours[1]].filter(Boolean)
  line.forEach((one, i) => {
    stand(one, () => shoot(i * 800 + 2, 1830, 796, 720, 2.9, 0.5, middle, 0.25))
    label(`${entry(one).rung?.tier ?? ''}   ${entry(one).name}`, i * 800 + 14, 1816)
  })
  renderer.dispose()
  window.sheet = canvas
}
