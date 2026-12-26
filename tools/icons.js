// Runs in the page. Draws every piece of armour, weapon and gun by itself, small, with hard edges and a dark line round it.
import * as THREE from 'three'
import { MATERIALS } from '../src/profile/economy'
import { idOf, isArm, ITEMS, placeOf, setOf } from '../src/profile/items'
import { classesOf, FIRST_ARMS } from '../src/render/arms'
import { outfit } from '../src/render/gear'
import { HeroView } from '../src/render/hero'
import { newLit } from '../src/render/temper'

const COLUMNS = 8
const ALL = [...ITEMS, ...MATERIALS]
/** Materials have no model of their own in the game, so these are only for their pictures. */
const STUFF = {
  ore: () => [[0, 0, 0, 1], [0.95, -0.35, 0.3, 0.62], [-0.8, -0.45, 0.5, 0.5], [0.15, 0.75, -0.1, 0.45]].flatMap(([x, y, z, r], i) => [
    solid(new THREE.DodecahedronGeometry(r, 0).rotateY(i * 1.3).rotateZ(i), '#8d7f78', x, y, z),
    solid(new THREE.OctahedronGeometry(r * 0.42, 0).rotateY(i), '#ffb03c', x - r * 0.35, y + r * 0.35, z + r * 0.72, 0.7),
  ]),
  // A broken circuit board with a few parts still on it, and its cut wires.
  scrap: () => [
    solid(new THREE.BoxGeometry(1.7, 1.15, 0.16).rotateZ(0.35), '#2f8f6b', 0, 0, 0),
    solid(new THREE.BoxGeometry(0.62, 0.62, 0.26).rotateZ(0.35), '#39364a', -0.12, 0.05, 0.16),
    ...[[-0.72, -0.05], [-0.5, 0.42], [0.42, 0.42], [0.62, 0]].map(([x, y]) => solid(new THREE.BoxGeometry(0.24, 0.3, 0.24).rotateZ(0.35), '#ffc75e', x, y, 0.15, 0.5)),
    ...[[0.95, -0.42, -1.1, '#d8dbe8'], [0.75, -0.72, -0.6, '#ffb03c'], [-0.92, -0.62, 0.7, '#d8dbe8']].map(([x, y, tilt, color]) => solid(new THREE.CylinderGeometry(0.075, 0.075, 0.7, 5).rotateZ(tilt), color, x, y, 0)),
  ],
  cores: () => [
    solid(new THREE.OctahedronGeometry(0.86, 0).scale(1, 1.3, 1), '#57d9ff', 0, 0, 0, 0.6),
    ...[-0.62, 0.62].map((y) => solid(new THREE.CylinderGeometry(0.72, 0.72, 0.2, 6, 1), '#4a4a5c', 0, y, 0)),
    ...[0, 1, 2].map((i) => solid(new THREE.BoxGeometry(0.17, 1.5, 0.17), '#6c6c82', Math.sin(i * 2.094 + 0.5) * 0.82, 0, Math.cos(i * 2.094 + 0.5) * 0.82)),
  ],
  // A machine's: a violet light in an iron cage with cut pipes, and nothing red, which is for warnings.
  hearts: () => [
    solid(new THREE.IcosahedronGeometry(0.8, 0).scale(1, 1.12, 0.9), '#c77bff', 0, -0.12, 0, 0.7),
    solid(new THREE.ConeGeometry(0.62, 0.7, 6).rotateX(Math.PI), '#54506a', 0, -0.98, 0),
    solid(new THREE.TorusGeometry(0.86, 0.13, 5, 8).rotateX(Math.PI / 2 - 0.35), '#8a86a4', 0, 0.05, 0),
    solid(new THREE.TorusGeometry(0.86, 0.11, 5, 8).rotateY(0.75), '#6f6b88', 0, -0.1, 0),
    ...[[-0.42, 0.95, 0.35], [0.2, 1.12, -0.1], [0.66, 0.8, -0.5]].map(([x, y, tilt], i) => solid(new THREE.CylinderGeometry(0.2, 0.2, 0.75, 6).rotateZ(tilt), i === 1 ? '#8a86a4' : '#6f6b88', x, y, 0)),
  ],
}
function solid(geometry, color, x, y, z, glow = 0) {
  const m = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color, flatShading: true, emissive: color, emissiveIntensity: glow }))
  m.position.set(x, y, z)
  return m
}
/** Drawn this many times larger, then shrunk. */
const OVER = 6
/** Which joints a piece covers, the side it is seen from, and how high the camera stands. */
const VIEWS = {
  helm: [['head'], 0.55, 0.8], chest: [['chest', 'upperL', 'upperR'], 0.35, 0.5], gloves: [['foreL'], 0.9, 0.5],
  legs: [['hips', 'thighL', 'thighR'], 0.35, 0.5], boots: [['shinL', 'shinR', 'footL', 'footR'], 0.75, 1.2], cloak: [[], Math.PI + 0.35, 0.5],
  weapon: [['hand'], 0, 0.6, 0.78], gun: [['gun'], 0, 0.6, 0.5],
}

/** Gives the sheet as a data URL, and the number of each item's square in it, counted along the rows. */
window.icons = (size) => {
  const sheet = Object.assign(document.createElement('canvas'), { width: size * COLUMNS, height: size * Math.ceil(ALL.length / COLUMNS) })
  const g = sheet.getContext('2d')
  g.imageSmoothingQuality = 'high'
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setClearColor(0, 0)
  renderer.setSize(size * OVER, size * OVER)
  const scene = new THREE.Scene()
  const key = new THREE.DirectionalLight(0xffffff, 3.4)
  key.position.set(-3, 4, 3)
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb3caff, 2.3), key)
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 16)
  const stand = new THREE.Group()
  scene.add(stand)
  const knight = new HeroView(stand, newLit())
  knight.outline.visible = false
  ITEMS.forEach((item, n) => {
    const place = placeOf(item)
    const { look } = outfit(setOf(item), 1)
    const arms = { ...FIRST_ARMS, ...(isArm(item) && { [place]: idOf(item) }) }
    knight.wear(look, arms)
    for (let i = 0; i < 240; i++) knight.pose({ x: 0, z: 0, vx: 0, vz: 0, facing: 0, loadout: classesOf(arms), safe: 0, action: { kind: 'free' } }, i / 120, 1 / 120, 2.7)
    const { figure, joints, root } = knight
    const [names, angle, rise, tilt] = VIEWS[place]
    if (tilt) {
      joints[names[0]].position.set(0, 0, 0)
      joints[names[0]].quaternion.setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), tilt))
    }
    const under = (b, j) => { for (let o = b; o; o = o.parent) if (o === j) return true; return false }
    const cape = new Set(knight.cape.bones)
    const mine = figure.skeleton.bones.map((b) => (place === 'cloak' ? cape.has(b) : !cape.has(b) && names.some((name) => under(b, joints[name]))))
    const { skinIndex, position } = figure.geometry.attributes
    const whole = figure.geometry.index
    const keep = []
    for (let i = 0; i < (whole ?? position).count; i += 3) {
      const corners = [0, 1, 2].map((k) => (whole ? whole.getX(i + k) : i + k))
      if (mine[skinIndex.getX(corners[0])]) keep.push(...corners)
    }
    figure.geometry.setIndex(keep)
    root.updateMatrixWorld(true)
    figure.updateMatrixWorld(true)
    figure.skeleton.update()
    // Fits it to the square, whatever its shape.
    camera.position.set(Math.sin(angle) * 6, rise, Math.cos(angle) * 6)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    const [box, p] = [new THREE.Box3(), new THREE.Vector3()]
    for (const i of keep) box.expandByPoint(figure.getVertexPosition(i, p).applyMatrix4(figure.matrixWorld).applyMatrix4(camera.matrixWorldInverse))
    const [c, s] = [box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3())]
    const half = Math.max(s.x, s.y) * 0.56
    Object.assign(camera, { left: c.x - half, right: c.x + half, top: c.y + half, bottom: c.y - half })
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
    // The next piece may be of the same outfit, which is then not put on again.
    figure.geometry.setIndex(whole)
    g.drawImage(renderer.domElement, (n % COLUMNS) * size, Math.floor(n / COLUMNS) * size, size, size)
  })
  stand.visible = false
  MATERIALS.forEach((name, i) => {
    const n = ITEMS.length + i
    const model = new THREE.Group().add(...STUFF[name]())
    scene.add(model)
    Object.assign(camera, { left: -1.55, right: 1.55, top: 1.55, bottom: -1.55 })
    camera.position.set(2.4, 2.6, 5)
    camera.lookAt(0.05, 0.05, 0)
    camera.updateMatrixWorld()
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
    scene.remove(model)
    g.drawImage(renderer.domElement, (n % COLUMNS) * size, Math.floor(n / COLUMNS) * size, size, size)
  })
  const im = g.getImageData(0, 0, sheet.width, sheet.height), d = im.data
  const on = new Uint8Array(sheet.width * sheet.height)
  for (let i = 0; i < on.length; i++) {
    on[i] = d[i * 4 + 3] > 110 ? 1 : 0
    d[i * 4 + 3] = on[i] * 255
    // Fewer shades, as the game's palette gives.
    if (on[i]) for (let k = 0; k < 3; k++) d[i * 4 + k] = Math.min(255, Math.round(d[i * 4 + k] / 20) * 20)
  }
  for (let i = 0; i < on.length; i++) if (!on[i] && (on[i - 1] || on[i + 1] || on[i - sheet.width] || on[i + sheet.width])) d.set([11, 8, 20, 255], i * 4)
  g.putImageData(im, 0, 0)
  return { png: sheet.toDataURL(), cells: Object.fromEntries(ALL.map((item, n) => [item, n])), columns: COLUMNS, rows: sheet.height / size }
}
