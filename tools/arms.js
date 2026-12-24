// Runs in the page. Draws weapons and guns on a plain backdrop and without pixels: alone, exactly as thick as in play, or held.
import * as THREE from 'three'
import { HeroView } from '../src/render/hero'
import { classesOf, FIRST_ARMS } from '../src/render/arms'
import { PLAIN } from '../src/render/gear'

const still = (arms) => ({ x: 0, z: 0, vx: 0, vz: 0, facing: 0, loadout: classesOf(arms), safe: 0, action: { kind: 'free' } })
const SIZE = { weapon: [0.86, 3.75], gun: [0.2, 2.2] }
const renderer = new THREE.WebGLRenderer({ antialias: true })
const scene = new THREE.Scene()
scene.background = new THREE.Color('#1c222c')
const key = new THREE.DirectionalLight(0xffffff, 2.3)
key.position.set(-3, 4, 2)
scene.add(new THREE.HemisphereLight(0xffffff, 0xb3caff, 1.6), key)
const knight = new HeroView(scene)
knight.outline.visible = false

/** Gives the canvas it draws on, `w` by `h`. */
window.studio = (hand, id, w, h) => {
  const arms = { ...FIRST_ARMS, [hand]: id }
  knight.wear(PLAIN, arms)
  knight.pose(still(arms), 0, 1 / 120, 2.7)
  const { figure, joints } = knight
  const joint = hand === 'weapon' ? joints.hand : joints.gun
  const index = figure.geometry.attributes.skinIndex
  const bone = figure.skeleton.bones.indexOf(joint)
  const own = Array.from({ length: index.count }, (_, k) => k).filter((k) => index.getX(k) === bone)
  figure.geometry.setDrawRange(own[0], own.length)
  joint.position.set(0, 0, 0)
  joint.rotation.set(0, Math.PI / 2, 0)
  const [middle, wide] = SIZE[hand]
  const camera = new THREE.OrthographicCamera(-wide / 2, wide / 2, (wide * h) / w / 2, (-wide * h) / w / 2, 0.1, 16)
  camera.position.set(middle * 1.16, 1.5, 6)
  camera.lookAt(middle * 1.16, hand === 'gun' ? 0.14 : 0, 0)
  renderer.setSize(w, h)
  renderer.render(scene, camera)
  return renderer.domElement
}

/** The hero at rest with both, a little from one side. */
window.held = (look, arms, w, h) => {
  knight.wear(look, arms)
  for (let i = 0; i < 240; i++) knight.pose(still(arms), i / 120, 1 / 120, 2.7)
  const camera = new THREE.OrthographicCamera(-1.75 * w / h, 1.75 * w / h, 1.75, -1.75, 0.1, 16)
  camera.position.set(-2.4, 2, 5.5)
  camera.lookAt(0, 1.6, 0)
  renderer.setSize(w, h)
  renderer.render(scene, camera)
  return renderer.domElement
}
