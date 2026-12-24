// Runs in the page. The same sets on each frame, for choosing the hero's proportions. Remove both files once Aidan has chosen.
import * as THREE from 'three'
import { HeroView } from '../src/render/hero'
import { FRAMES, measure, worn } from '../src/render/frame'
import { outfit } from '../src/render/gear'

window.proportions = (sets) => {
  const W = 470, H = 760, ids = Object.keys(FRAMES)
  const canvas = Object.assign(document.createElement('canvas'), { width: W * 6, height: 50 + sets.length * (H + 50) + 2 * 340 })
  const g = canvas.getContext('2d')
  g.fillStyle = '#141820'
  g.fillRect(0, 0, canvas.width, canvas.height)
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setSize(W * 2, H * 2)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#1c222c')
  const key = new THREE.DirectionalLight(0xffffff, 2.3)
  key.position.set(-3, 4, 2)
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb3caff, 1.6), key)
  const tall = 3.12, camera = new THREE.OrthographicCamera((-tall * W) / H / 2, (tall * W) / H / 2, tall / 2, -tall / 2, 0.1, 16)
  const triangles = {}
  sets.forEach((id, row) => ids.forEach((frame, col) => {
    worn.frame = frame
    const { look, loadout } = outfit(id)
    const knight = new HeroView(scene)
    knight.wear(look, loadout)
    for (let i = 0; i < 240; i++) knight.pose({ x: 0, z: 0, vx: 0, vz: 0, facing: 0, loadout, safe: 0, action: { kind: 'free' } }, i / 120, 1 / 120, 2.7)
    triangles[`${id} ${frame}`] = knight.figure.geometry.attributes.position.count / 3
    const y = 50 + row * (H + 50)
    ;[0, -0.77].forEach((a, i) => {
      camera.position.set(Math.sin(a) * 6, 1.55, Math.cos(a) * 6)
      camera.lookAt(0, 1.3, 0)
      camera.translateX(i ? 0.1 : 0)
      renderer.render(scene, camera)
      g.drawImage(renderer.domElement, (col * 2 + i) * W + 1, y, W - 2, H)
    })
    g.fillStyle = '#e4c588'
    g.font = 'bold 24px monospace'
    g.fillText(`${col + 1}   ${id.toUpperCase()}   ${measure(FRAMES[frame]).heads.toFixed(2)} heads`, col * 2 * W + 14, y - 14)
    scene.remove(knight.figure, knight.root, knight.outline)
    for (const { mesh } of knight.ghosts) scene.remove(mesh)
  }))
  renderer.dispose()
  window.sheet = canvas
  return triangles
}
