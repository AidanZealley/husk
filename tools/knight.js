// Studio turnaround. Use the game's mesh and material, with a plain backdrop and no pixel reduction.
import * as THREE from 'three'
import { HeroView } from '../src/render/hero'
import { outfit, modelOf, mixPaint } from '../src/render/gear'
import { body, coif } from '../src/render/gear/body'

import { STANCES } from '../src/render/swings'
import { Pipeline } from '../src/render/pipeline'
import { Stage } from '../src/render/stage'
import { newRun } from '../src/sim/run'
import { defaultTune } from '../src/sim/tune'

window.studio = (stances) => {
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
  const { look, loadout } = outfit('wyrm')
  const hero = { x: 0, z: 0, vx: 0, vz: 0, facing: 0, loadout, safe: 0, action: { kind: 'free' } }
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
  if (stances) {
    const { blade } = STANCES
    const base = blade.idle
    const original = { ...model }
    const dye = mixPaint({ ...model.colors, body: '#818993' })
    const game = document.createElement('canvas')
    document.body.append(game)
    const pipe = new Pipeline(game)
    pipe.setRows(540)
    const stage = new Stage(pipe, 'crypt', () => {})
    const run = newRun(0, defaultTune())
    Object.assign(run.hero, { x: 4.2, z: 5.2, facing: 1.38, loadout })
    const view = { at: new THREE.Vector3(4.2,1,5.2), height: 13 }
    stage.focus.copy(view.at)
    canvas.width = 2440
    canvas.height = 4 * 736
    g.fillStyle = '#141820'
    g.fillRect(0, 0, canvas.width, canvas.height)
    for (const [row, [name, pose, shifts]] of [
      ['ARMING SUIT', { px: -.143, py: -.606, pz: .035, offX: .265 }, [0, 0, 0]],
      ['A    POMMEL', { both: 1, px: .037, py: -.126, pz: .38, hold: -.22, right: -.22, left: -.329, az: 0, el: -.714, edge: 1.57 }, [0, .65, .94]],
      ['B    SHOULDER', { px: -.065, py: -.202, pz: .387, az: .018, el: 2.38, edge: 1.25 }, [0, -.43, -.4]],
      ['C    LOW', {}, [-.12, .48, .71]],
    ].entries()) {
      blade.idle = { ...base, ...pose }
      Object.assign(model, original, { arms: { ...original.arms, sidearm() {} } })
      if (!row) Object.assign(model, { arms: { blade() {}, sidearm() {} }, chest: j => body(j, dye, 'open'), helm: j => coif(j, dye), cloak: { ...model.cloak, ribs: [], weave: () => null } })
      const knight = new HeroView(scene)
      knight.wear(look, loadout)
      for (let i=0; i<240; i++) knight.pose(hero, i/120, 1/120, 2.7)
      const y = row * 736 + 46
      label(name, 24, y-13)
      label('540 ROWS    /    CRYPT', 2020, y-13)
      let x = 0
      for (const [i, a] of [0, -.78, -Math.PI/2].entries()) {
        const w = [465,710,835][i]
        size(w, 684, 3.32)
        camera.position.set(Math.sin(a)*6, 1.52, Math.cos(a)*6)
        camera.lookAt(0, 1.52, 0)
        camera.translateX(shifts[i])
        renderer.render(scene,camera)
        g.drawImage(renderer.domElement, x, y, w, 684)
        x += w
      }
      stage.hero.worn = ''
      for (let i=0;i<14;i++) stage.draw(run,.05,{x:0,y:0},{look,warning:1,shake:0,reach:2.7,view})
      g.imageSmoothingEnabled = false
      g.drawImage(game,game.width/2-106,game.height/2-171,212,342,x+4,y,424,684)
      g.imageSmoothingEnabled = true
      scene.remove(knight.figure, knight.root)
      knight.outline.visible = false
    }
    return canvas.toDataURL()
  }
  // Isolate the sword in the same skinned mesh. Its grip is the origin and local Z points at the tip.
  const armed = new HeroView(scene)
  armed.wear(look, loadout)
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
      Object.assign(model, { arms: { blade() {}, sidearm() {} }, chest: j => body(j, dye, 'open'), helm: j => coif(j, dye), cloak: { ...model.cloak, ribs: [], weave: () => null } })
    }

    const knight = new HeroView(scene)
    knight.wear(look, loadout)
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
  // Check the grip and floor clearance over a few idle breaths. The hammer sample is its centre.
  for (const weapon of ['blade', 'hammer', 'polearm']) {
    const sample = new HeroView(new THREE.Scene())
    let low = Infinity, high = -Infinity, feet = 0, slip = 0
    for (let i = 0; i < 1200; i++) {
      sample.pose({ ...hero, loadout: { ...loadout, weapon } }, i / 120, 1 / 120, 2.7)
      if (i < 120) continue
      const { hand, footL, footR } = sample.joints
      const point = new THREE.Vector3(0, 0, weapon === 'hammer' ? 1.25 : weapon === 'polearm' ? -1.14 : 1.9)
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
