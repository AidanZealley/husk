// Studio turnaround. Use the game's mesh and material, with a plain backdrop and no pixel reduction.
import * as THREE from 'three'
import { HeroView } from '../src/render/hero'
import { ARSENAL, classesOf } from '../src/render/arms'
import { outfit, modelOf, mixPaint } from '../src/render/gear'
import { body, coif } from '../src/render/gear/body'

window.studio = (rough) => {
  const canvas = document.createElement('canvas')
  canvas.width = 3200
  canvas.height = 3276
  const g = canvas.getContext('2d')
  g.fillStyle = '#141820'
  g.fillRect(0, 0, canvas.width, canvas.height)
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#1c222c')
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb3caff, 1.6))
  const key = new THREE.DirectionalLight(0xffffff, 2.3)
  key.position.set(-3, 4, 2)
  scene.add(key)
  const camera = new THREE.OrthographicCamera(-.95, .95, 1.5, -1.5, .1, 16)
  const model = modelOf('wyrm')
  const { look, arms } = outfit('wyrm')
  const hero = { x: 0, z: 0, vx: 0, vz: 0, facing: 0, loadout: classesOf(arms), safe: 0, action: { kind: 'free' } }
  const counts = {}
  const label = (text, x, y) => {
    g.fillStyle = '#e4c588'
    g.font = '22px monospace'
    g.fillText(text, x, y)
  }
  const size = (w, h, zoom = 3) => {
    renderer.setSize(w * 2, h * 2)
    camera.top = zoom / 2
    camera.bottom = -zoom / 2
    camera.right = w / h * camera.top
    camera.left = -camera.right
    camera.updateProjectionMatrix()
  }
  if (rough) {
    const ids = ['leather', 'drake', 'wyrm']
    canvas.width = 2700
    canvas.height = 3180
    g.fillStyle = '#141820'
    g.fillRect(0, 0, canvas.width, canvas.height)
    for (const [i, id] of ids.entries()) {
      const { look, arms } = outfit(id)
      const knight = new HeroView(scene)
      knight.wear(look, arms)
      for (let step = 0; step < 240; step++) knight.pose({ ...hero, loadout: classesOf(arms) }, step/120, 1/120, 2.7)
      const x = 900*i + 3
      label(['01    LEATHER', '03    DRAKE', '07    WYRM'][i], x+30, 46)
      for (const [row, a] of [0, id === 'drake' ? .77 : -.77].entries()) {
        size(894, 1000, 3.98)
        camera.position.set(Math.sin(a)*6, 2, Math.cos(a)*6)
        camera.lookAt(0, 1.815, 0)
        camera.translateX(i === 1 ? -.12 : row ? .38 : -.16)
        renderer.render(scene, camera)
        g.drawImage(renderer.domElement, x, 65 + row*1008, 894, 1000)
      }
      const geo = knight.figure.geometry
      counts[id] = geo.attributes.position.count/3
      knight.outline.visible = false
      const names = [ARSENAL.weapon[arms.weapon], ARSENAL.gun[arms.gun]]
      for (const [k, joint] of [knight.joints.hand, knight.joints.gun].entries()) {
        const index = geo.attributes.skinIndex
        const bone = knight.figure.skeleton.bones.indexOf(joint)
        let start = 0
        while (start < index.count && index.getX(start) !== bone) start++
        let end = start
        while (end < index.count && index.getX(end) === bone) end++
        geo.setDrawRange(start, end-start)
        joint.position.set(0,0,0)
        joint.rotation.set(0,Math.PI/2,0)
        const center = (k ? [.135, .17, .15] : [.815,.37,.74])[i]*1.16
        const y = 2480 + k*360
        label(names[k].name.toUpperCase(), x+30, y-11)
        size(894, 298, 1.29)
        camera.position.set(center, k ? .55 : .68,6)
        camera.lookAt(center,k ? .04 : 0,0)
        renderer.render(scene,camera)
        g.drawImage(renderer.domElement, x, y, 894,298)
      }
      scene.remove(knight.figure, knight.root)
      knight.ghosts.forEach(({mesh}) => scene.remove(mesh))
    }
    renderer.dispose()
    window.sheet = canvas
    return counts
  }
  // Isolate the sword in the same skinned mesh. Its grip is the origin and local Z points at the tip.
  const armed = new HeroView(scene)
  armed.wear(look, arms)
  armed.pose(hero, 0, 1 / 120, 2.7)
  const geometry = armed.figure.geometry
  counts.equipped = geometry.attributes.position.count / 3
  const blade = armed.joints.hand
  const index = geometry.attributes.skinIndex
  const bone = armed.figure.skeleton.bones.indexOf(blade)
  let begin = 0
  while (begin < index.count && index.getX(begin) !== bone) begin++
  let end = begin
  while (end < index.count && index.getX(end) === bone) end++
  geometry.setDrawRange(begin, end - begin)
  armed.outline.visible = false
  blade.position.set(0, 0, 0)
  blade.rotation.set(0, Math.PI / 2, 0)
  size(1940, 481, .814)
  camera.position.set(.86, .65, 6)
  camera.lookAt(.86, 0, 0)
  renderer.render(scene, camera)
  g.drawImage(renderer.domElement, 630, 2030, 1940, 481)
  label('03   OATHBREAKER', 235, 2250)
  label('     GREATSWORD', 235, 2285)
  scene.remove(armed.figure, armed.root)
  armed.ghosts.forEach(({ mesh }) => scene.remove(mesh))

  for (const bare of [false, true]) {
    if (bare) {
      // This bundle runs in isolation. Strip the plates and weapons for the fitting view.
      const dye = mixPaint({ ...model.colors, body: '#818993' })
      Object.assign(model, { chest: j => body(j, dye, 'open'), helm: j => coif(j, dye), cloak: { ...model.cloak, ribs: [], weave: () => null } })
    }

    const knight = new HeroView(scene)
    knight.wear(look, arms)
    if (bare) counts.bare = knight.figure.geometry.attributes.position.count / 3
    // Settle the actual idle animation, cloak included.
    for (let step = 0; step <= 600; step++) knight.pose(hero, step / 120, 1 / 120, 2.7)
    const y = bare ? 1040 : 60
    label(bare ? '02    ARMING SUIT' : '01    WYRM     /     UNTEMPERED', 28, y - 21)
    let offset = 0
    for (const [i, a] of [0, -.83, -Math.PI / 2, Math.PI].entries()) {
      const width = bare ? 800 : [650, 922, 1014, 614][i]
      const shift = bare ? 0 : [-.15, .5, .71, .15][i]
      size(width, 950)
      camera.position.set(Math.sin(a) * 6, 1.73, Math.cos(a) * 6)
      camera.lookAt(0, 1.32, 0)
      camera.translateX(shift)
      renderer.render(scene, camera)
      g.drawImage(renderer.domElement, offset, y, width, 950)
      offset += width
    }
    scene.remove(knight.figure, knight.root)
    knight.outline.visible = false
  }
  // Check the grip and floor clearance over a few idle breaths. Each is sampled at its point, or a staff at its butt.
  for (const weapon of ['sword', 'heavy', 'staff']) {
    const sample = new HeroView(new THREE.Scene())
    let low = Infinity, high = -Infinity, feet = 0, slip = 0
    for (let i = 0; i < 1200; i++) {
      sample.pose({ ...hero, loadout: { ...hero.loadout, weapon } }, i / 120, 1 / 120, 2.7)
      if (i < 120) continue
      const { hand, footL, footR } = sample.joints
      const point = new THREE.Vector3(0, 0, { sword: 1.9, heavy: 2.15, staff: -1.14 }[weapon])
      const y = point.applyQuaternion(hand.quaternion).y + hand.position.y
      low = Math.min(low, y)
      high = Math.max(high, y)
      feet = Math.max(feet, footL.position.y, footR.position.y)
      slip = Math.max(slip, sample.slip)
    }
    counts[weapon] = { low: Math.round(low * 1000), high: Math.round(high * 1000), feet: Math.round(feet * 1000), slip: Math.round(slip * 1000) }
  }
  renderer.dispose()
  window.sheet = canvas
  return counts
}
