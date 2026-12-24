// Runs in the page. Sets side by side from the front and from three-quarters, without pixels.
import * as THREE from 'three'
import { HeroView } from '../src/render/hero'
import { outfit } from '../src/render/gear'
window.detail = (line, heads) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: 500 * line.length, height: 2032 })
  const g = canvas.getContext('2d')
  g.fillStyle = '#141820'
  g.fillRect(0, 0, canvas.width, canvas.height)
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setSize(992, 1440)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#1c222c')
  const key = new THREE.DirectionalLight(0xffffff, 2.3)
  key.position.set(-3, 4, 2)
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb3caff, 1.6), key)
  const tall = 2.75, wide = (tall * 496) / 720
  const camera = new THREE.OrthographicCamera(-wide / 2, wide / 2, tall / 2, -tall / 2, 0.1, 16)
  line.forEach(([id, name], i) => {
    // All carry Leather's sword and sidearm, so only the armour differs and nothing hides a helm.
    const plain = outfit('leather'), loadout = plain.loadout
    const look = { ...outfit(id).look, arms: plain.look.arms }
    const knight = new HeroView(scene)
    knight.wear(look, loadout, heads)
    for (let n = 0; n < 240; n++) knight.pose({ x: 0, z: 0, vx: 0, vz: 0, facing: 0, loadout, safe: 0, action: { kind: 'free' } }, n / 120, 1 / 120, 2.7)
    for (const [row, a] of [[0, 0], [1, 0.75]]) {
      camera.position.set(Math.sin(a) * 6, 1.45, Math.cos(a) * 6)
      camera.lookAt(0, 1.2, 0)
      renderer.render(scene, camera)
      g.drawImage(renderer.domElement, i * 500 + 2, 44 + row * 728, 496, 720)
    }
    g.fillStyle = '#e4c588'
    g.font = '26px monospace'
    g.fillText(name, i * 500 + 16, 32)
    scene.remove(knight.figure, knight.root, knight.outline)
    for (const { mesh } of knight.ghosts) scene.remove(mesh)
  })
  renderer.dispose()
  window.sheet = canvas
}
